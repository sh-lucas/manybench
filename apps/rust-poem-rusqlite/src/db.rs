use std::path::Path;
use std::sync::{Arc, Mutex as StdMutex};
use std::time::Duration;

use rusqlite::{Connection, OpenFlags};
use tokio::sync::{Mutex as AsyncMutex, OwnedSemaphorePermit, Semaphore};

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

#[derive(Clone)]
pub struct WriteLock {
    conn: Arc<AsyncMutex<Option<Connection>>>,
}

impl WriteLock {
    pub fn new(conn: Connection) -> Self {
        Self {
            conn: Arc::new(AsyncMutex::new(Some(conn))),
        }
    }

    pub async fn with_conn<F, T>(&self, f: F) -> Result<T, AppError>
    where
        F: FnOnce(&mut Connection) -> Result<T, AppError> + Send + 'static,
        T: Send + 'static,
    {
        let mut guard = self.conn.lock().await;
        let mut conn = guard
            .take()
            .ok_or_else(|| AppError::Internal("writer connection missing".to_string()))?;
        let res = tokio::task::spawn_blocking(move || {
            let out = f(&mut conn);
            (conn, out)
        })
        .await;
        match res {
            Ok((conn, out)) => {
                *guard = Some(conn);
                out
            }
            Err(e) => Err(AppError::Internal(format!("blocking write task failed: {e}"))),
        }
    }

    pub async fn lock_guard(&self) -> tokio::sync::MutexGuard<'_, Option<Connection>> {
        self.conn.lock().await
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
            let interval = Duration::from_millis(config.sqlite_checkpoint_interval_ms);
            std::thread::Builder::new()
                .name("sqlite-checkpointer".to_string())
                .spawn(move || {
                    let flags = OpenFlags::SQLITE_OPEN_READ_WRITE | OpenFlags::SQLITE_OPEN_NO_MUTEX;
                    let Ok(ckpt_conn) = Connection::open_with_flags(&ckpt_path, flags) else {
                        return;
                    };
                    let _ = ckpt_conn.execute_batch("PRAGMA busy_timeout = 5000;");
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
