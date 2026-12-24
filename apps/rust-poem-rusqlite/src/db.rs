use std::path::Path;
use std::sync::{Arc, Mutex as StdMutex};
use std::time::Duration;

use rusqlite::{Connection, OpenFlags};
use tokio::sync::{Mutex as AsyncMutex, OwnedMutexGuard, OwnedSemaphorePermit, Semaphore};

use crate::batcher::SqliteWriteBatcher;
use crate::config::Config;
use crate::models::AppError;

const SQLITE_SCHEMA: &str = include_str!("../schemas/sqlite.sql");

struct ReadPoolInner {
    conns: StdMutex<Vec<Connection>>,
    sem: Arc<Semaphore>,
}

#[derive(Clone)]
pub struct ReadPool {
    inner: Arc<ReadPoolInner>,
}

pub struct PooledReadConn {
    inner: Arc<ReadPoolInner>,
    conn: Option<Connection>,
    _permit: OwnedSemaphorePermit,
}

impl PooledReadConn {
    pub fn conn_mut(&mut self) -> &mut Connection {
        self.conn.as_mut().expect("read connection present")
    }
}

impl Drop for PooledReadConn {
    fn drop(&mut self) {
        if let Some(conn) = self.conn.take() {
            if let Ok(mut guard) = self.inner.conns.lock() {
                guard.push(conn);
            }
        }
    }
}

impl ReadPool {
    pub fn new(conns: Vec<Connection>) -> Self {
        let count = conns.len();
        Self {
            inner: Arc::new(ReadPoolInner {
                conns: StdMutex::new(conns),
                sem: Arc::new(Semaphore::new(count)),
            }),
        }
    }

    pub async fn acquire(&self) -> Result<PooledReadConn, AppError> {
        let permit = self
            .inner
            .sem
            .clone()
            .acquire_owned()
            .await
            .map_err(|_| AppError::Internal("read pool closed".to_string()))?;
        let conn = {
            let mut guard = self
                .inner
                .conns
                .lock()
                .map_err(|_| AppError::Internal("read pool poisoned".to_string()))?;
            guard
                .pop()
                .ok_or_else(|| AppError::Internal("read pool exhausted".to_string()))?
        };
        Ok(PooledReadConn {
            inner: self.inner.clone(),
            conn: Some(conn),
            _permit: permit,
        })
    }

    pub async fn with_conn<F, T>(&self, f: F) -> Result<T, AppError>
    where
        F: FnOnce(&mut Connection) -> Result<T, AppError> + Send + 'static,
        T: Send + 'static,
    {
        let mut leased = self.acquire().await?;
        tokio::task::spawn_blocking(move || f(leased.conn_mut()))
            .await
            .map_err(|e| AppError::Internal(format!("blocking read task failed: {e}")))?
    }
}

struct WriterSlot {
    conn: Connection,
    dirty_tx: bool,
}

struct DirtyGuard<'a> {
    slot: &'a mut WriterSlot,
    active: bool,
}

impl Drop for DirtyGuard<'_> {
    fn drop(&mut self) {
        if self.active {
            self.slot.dirty_tx = true;
        }
    }
}

#[derive(Clone)]
pub struct WriteLock {
    gate: Arc<AsyncMutex<()>>,
    slot: Arc<StdMutex<WriterSlot>>,
}

pub struct WriteSession {
    slot: Arc<StdMutex<WriterSlot>>,
    permit: Option<OwnedMutexGuard<()>>,
}

impl WriteLock {
    pub fn new(conn: Connection) -> Self {
        Self {
            gate: Arc::new(AsyncMutex::new(())),
            slot: Arc::new(StdMutex::new(WriterSlot {
                conn,
                dirty_tx: false,
            })),
        }
    }

    pub async fn with_conn<F, T>(&self, f: F) -> Result<T, AppError>
    where
        F: FnOnce(&mut Connection) -> Result<T, AppError> + Send + 'static,
        T: Send + 'static,
    {
        let permit = self.gate.clone().lock_owned().await;
        let slot_arc = self.slot.clone();
        tokio::task::spawn_blocking(move || {
            let _permit = permit;
            let mut slot = slot_arc
                .lock()
                .unwrap_or_else(|poisoned| poisoned.into_inner());
            if slot.dirty_tx {
                let _ = slot.conn.execute_batch("ROLLBACK");
                slot.dirty_tx = false;
            }
            let mut guard = DirtyGuard {
                slot: &mut *slot,
                active: true,
            };
            let out = f(&mut guard.slot.conn);
            guard.active = false;
            out
        })
        .await
        .map_err(|e| AppError::Internal(format!("blocking write task failed: {e}")))?
    }

    pub async fn begin_session(&self) -> WriteSession {
        let permit = self.gate.clone().lock_owned().await;
        WriteSession {
            slot: self.slot.clone(),
            permit: Some(permit),
        }
    }
}

impl WriteSession {
    pub async fn run_step<F, T>(
        &mut self,
        expect_clean: bool,
        leave_dirty_on_ok: bool,
        f: F,
    ) -> Result<T, AppError>
    where
        F: FnOnce(&mut Connection) -> Result<T, AppError> + Send + 'static,
        T: Send + 'static,
    {
        let permit = self
            .permit
            .take()
            .ok_or_else(|| AppError::Internal("write session closed".to_string()))?;
        let slot_arc = self.slot.clone();

        let (permit, out) = tokio::task::spawn_blocking(move || {
            let res = {
                let mut slot = slot_arc
                    .lock()
                    .unwrap_or_else(|poisoned| poisoned.into_inner());
                if expect_clean && slot.dirty_tx {
                    let _ = slot.conn.execute_batch("ROLLBACK");
                    slot.dirty_tx = false;
                }
                // Assume dirty until this step completes cleanly without leaving a TX open.
                slot.dirty_tx = true;
                let out = f(&mut slot.conn);
                match &out {
                    Ok(_) if leave_dirty_on_ok => {
                        slot.dirty_tx = true;
                    }
                    Ok(_) => {
                        slot.dirty_tx = false;
                    }
                    Err(_) => {
                        let _ = slot.conn.execute_batch("ROLLBACK");
                        slot.dirty_tx = false;
                    }
                }
                out
            };
            (permit, res)
        })
        .await
        .map_err(|e| AppError::Internal(format!("blocking write step failed: {e}")))?;

        self.permit = Some(permit);
        out
    }

    pub async fn rollback(&mut self) {
        let Some(permit) = self.permit.take() else {
            return;
        };
        let slot_arc = self.slot.clone();
        if let Ok(permit) = tokio::task::spawn_blocking(move || {
            {
                let mut slot = slot_arc
                    .lock()
                    .unwrap_or_else(|poisoned| poisoned.into_inner());
                let _ = slot.conn.execute_batch("ROLLBACK");
                slot.dirty_tx = false;
            }
            permit
        })
        .await
        {
            self.permit = Some(permit);
        }
    }
}

#[derive(Clone)]
pub struct DbPool {
    pub read: ReadPool,
    pub write: WriteLock,
    pub batcher: Option<SqliteWriteBatcher>,
}

#[derive(Clone)]
pub struct AppState {
    pub db: DbPool,
    pub config: Config,
    pub http: reqwest::Client,
}

pub fn parse_sqlite_path(raw: &str) -> String {
    let before_query = raw.split('?').next().unwrap_or(raw).trim();
    let stripped = before_query
        .strip_prefix("sqlite://")
        .or_else(|| before_query.strip_prefix("sqlite:"))
        .or_else(|| before_query.strip_prefix("file:"))
        .unwrap_or(before_query);
    if stripped.is_empty() {
        "/data/manybench.db".to_string()
    } else {
        stripped.to_string()
    }
}

fn configure_writer(conn: &Connection, config: &Config) -> Result<(), rusqlite::Error> {
    conn.set_prepared_statement_cache_capacity(64);
    conn.execute_batch(&format!(
        "PRAGMA busy_timeout = 5000;
         PRAGMA journal_mode = WAL;
         PRAGMA synchronous = {};
         PRAGMA foreign_keys = ON;
         PRAGMA cache_size = -{};
         PRAGMA temp_store = MEMORY;
         PRAGMA mmap_size = 1073741824;
         PRAGMA wal_autocheckpoint = 0;
         PRAGMA journal_size_limit = 67108864;",
        config.sqlite_sync_mode, config.sqlite_cache_kb
    ))?;
    Ok(())
}

fn configure_reader(conn: &Connection, config: &Config) -> Result<(), rusqlite::Error> {
    conn.set_prepared_statement_cache_capacity(64);
    conn.execute_batch(&format!(
        "PRAGMA busy_timeout = 5000;
         PRAGMA foreign_keys = ON;
         PRAGMA cache_size = -{};
         PRAGMA temp_store = MEMORY;
         PRAGMA mmap_size = 1073741824;
         PRAGMA query_only = ON;",
        config.sqlite_cache_kb
    ))?;
    Ok(())
}

impl DbPool {
    pub fn connect(config: &Config) -> Result<Self, rusqlite::Error> {
        let db_path = parse_sqlite_path(&config.database_url);
        if db_path != ":memory:" {
            if let Some(parent) = Path::new(&db_path).parent() {
                if !parent.as_os_str().is_empty() {
                    let _ = std::fs::create_dir_all(parent);
                }
            }
        }

        let write_flags = OpenFlags::SQLITE_OPEN_READ_WRITE
            | OpenFlags::SQLITE_OPEN_CREATE
            | OpenFlags::SQLITE_OPEN_NO_MUTEX;
        let writer = Connection::open_with_flags(&db_path, write_flags)?;
        configure_writer(&writer, config)?;
        writer.execute_batch(SQLITE_SCHEMA)?;

        let read_flags = OpenFlags::SQLITE_OPEN_READ_ONLY | OpenFlags::SQLITE_OPEN_NO_MUTEX;
        let mut readers = Vec::with_capacity(config.sqlite_read_conns);
        for _ in 0..config.sqlite_read_conns {
            let r = Connection::open_with_flags(&db_path, read_flags)?;
            configure_reader(&r, config)?;
            readers.push(r);
        }

        if db_path != ":memory:" && config.sqlite_checkpoint_interval_ms > 0 {
            let ckpt_path = db_path.clone();
            let sync_mode = config.sqlite_sync_mode.clone();
            let interval = Duration::from_millis(config.sqlite_checkpoint_interval_ms);
            std::thread::Builder::new()
                .name("sqlite-checkpointer".to_string())
                .spawn(move || {
                    let flags = OpenFlags::SQLITE_OPEN_READ_WRITE | OpenFlags::SQLITE_OPEN_NO_MUTEX;
                    let Ok(ckpt_conn) = Connection::open_with_flags(&ckpt_path, flags) else {
                        return;
                    };
                    let _ = ckpt_conn.execute_batch(&format!(
                        "PRAGMA busy_timeout = 5000;
                         PRAGMA synchronous = {};
                         PRAGMA journal_size_limit = 67108864;",
                        sync_mode
                    ));
                    loop {
                        std::thread::sleep(interval);
                        let _ = ckpt_conn.execute_batch("PRAGMA wal_checkpoint(PASSIVE);");
                    }
                })
                .ok();
        }

        let write_lock = WriteLock::new(writer);
        let batcher = if config.sqlite_batch_tx {
            Some(SqliteWriteBatcher::spawn(
                write_lock.clone(),
                config.sqlite_batch_max_size,
                Duration::from_micros(config.sqlite_batch_max_wait_us),
            ))
        } else {
            None
        };

        Ok(Self {
            read: ReadPool::new(readers),
            write: write_lock,
            batcher,
        })
    }

    pub fn driver_name(&self) -> &'static str {
        "sqlite"
    }
}

pub fn build_http_client() -> Result<reqwest::Client, reqwest::Error> {
    reqwest::Client::builder()
        .pool_max_idle_per_host(64)
        .tcp_nodelay(true)
        .timeout(Duration::from_secs(15))
        .build()
}
