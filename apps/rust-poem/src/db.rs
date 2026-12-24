use std::path::Path;
use std::str::FromStr;
use std::time::Duration;

use sqlx::mysql::{MySqlConnectOptions, MySqlPool, MySqlPoolOptions, MySqlSslMode};
use sqlx::postgres::{PgConnectOptions, PgPool, PgPoolOptions, PgSslMode};
use sqlx::sqlite::{
    SqliteConnectOptions, SqliteJournalMode, SqlitePool, SqlitePoolOptions, SqliteSynchronous,
};

use crate::batcher::SqliteWriteBatcher;
use crate::config::{Config, DbDriver};

const SQLITE_SCHEMA: &str = include_str!("../schemas/sqlite.sql");
const POSTGRES_SCHEMA: &str = include_str!("../schemas/postgres.sql");
const MYSQL_SCHEMA: &str = include_str!("../schemas/mysql.sql");

#[derive(Clone)]
pub enum DbPool {
    Sqlite {
        read: SqlitePool,
        write: SqlitePool,
        batcher: Option<SqliteWriteBatcher>,
    },
    Postgres(PgPool),
    MySql(MySqlPool),
}

#[derive(Clone)]
pub struct AppState {
    pub db: DbPool,
    pub config: Config,
    pub http: reqwest::Client,
}

impl DbPool {
    pub async fn connect(config: &Config) -> Result<Self, sqlx::Error> {
        match config.db_driver {
            DbDriver::Sqlite => {
                ensure_sqlite_parent_dir(&config.database_url);

                let sync_mode = if config.sqlite_sync_mode == "FULL" {
                    SqliteSynchronous::Full
                } else {
                    SqliteSynchronous::Normal
                };
                let cache_size = format!("-{}", config.sqlite_cache_kb);

                let write_opts = SqliteConnectOptions::from_str(&config.database_url)?
                    .create_if_missing(true)
                    .journal_mode(SqliteJournalMode::Wal)
                    .synchronous(sync_mode)
                    .busy_timeout(Duration::from_secs(5))
                    .foreign_keys(true)
                    .pragma("cache_size", cache_size.clone())
                    .pragma("temp_store", "MEMORY")
                    .pragma("mmap_size", "1073741824")
                    .pragma("wal_autocheckpoint", "0")
                    .pragma("journal_size_limit", "67108864");

                let write = SqlitePoolOptions::new()
                    .max_connections(1)
                    .acquire_timeout(Duration::from_secs(30))
                    .test_before_acquire(false)
                    .connect_with(write_opts)
                    .await?;

                let read_opts = SqliteConnectOptions::from_str(&config.database_url)?
                    .read_only(true)
                    .busy_timeout(Duration::from_secs(5))
                    .foreign_keys(true)
                    .pragma("cache_size", cache_size.clone())
                    .pragma("temp_store", "MEMORY")
                    .pragma("mmap_size", "1073741824");

                let read = SqlitePoolOptions::new()
                    .max_connections(config.sqlite_read_conns)
                    .acquire_timeout(Duration::from_secs(30))
                    .test_before_acquire(false)
                    .connect_with(read_opts)
                    .await?;

                if !config.database_url.contains(":memory:")
                    && config.sqlite_checkpoint_interval_ms > 0
                {
                    let ckpt_opts = SqliteConnectOptions::from_str(&config.database_url)?
                        .synchronous(sync_mode)
                        .busy_timeout(Duration::from_secs(5))
                        .pragma("journal_size_limit", "67108864");
                    let ckpt_pool = SqlitePoolOptions::new()
                        .max_connections(1)
                        .acquire_timeout(Duration::from_secs(30))
                        .test_before_acquire(false)
                        .connect_with(ckpt_opts)
                        .await?;
                    let interval_ms = config.sqlite_checkpoint_interval_ms;
                    tokio::spawn(async move {
                        let mut interval =
                            tokio::time::interval(Duration::from_millis(interval_ms));
                        interval.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Delay);
                        // Skip the immediate initial tick so startup/migration completes first.
                        interval.tick().await;
                        loop {
                            interval.tick().await;
                            let _ = sqlx::query("PRAGMA wal_checkpoint(PASSIVE)")
                                .execute(&ckpt_pool)
                                .await;
                        }
                    });
                }

                let batcher = if config.sqlite_batch_tx {
                    Some(SqliteWriteBatcher::spawn(
                        write.clone(),
                        config.sqlite_batch_max_size,
                        Duration::from_micros(config.sqlite_batch_max_wait_us),
                    ))
                } else {
                    None
                };

                Ok(DbPool::Sqlite {
                    read,
                    write,
                    batcher,
                })
            }
            DbDriver::Postgres => {
                let ssl_mode = if config.db_tls {
                    PgSslMode::Require
                } else {
                    PgSslMode::Disable
                };
                let opts = PgConnectOptions::from_str(&config.database_url)?.ssl_mode(ssl_mode);
                let pool = PgPoolOptions::new()
                    .max_connections(config.db_max_conns)
                    .acquire_timeout(Duration::from_secs(30))
                    .test_before_acquire(false)
                    .connect_with(opts)
                    .await?;
                Ok(DbPool::Postgres(pool))
            }
            DbDriver::MySql => {
                let ssl_mode = if config.db_tls {
                    MySqlSslMode::Required
                } else {
                    MySqlSslMode::Disabled
                };
                let opts = MySqlConnectOptions::from_str(&config.database_url)?
                    .ssl_mode(ssl_mode);
                let pool = MySqlPoolOptions::new()
                    .max_connections(config.db_max_conns)
                    .acquire_timeout(Duration::from_secs(30))
                    .test_before_acquire(false)
                    .connect_with(opts)
                    .await?;
                Ok(DbPool::MySql(pool))
            }
        }
    }

    pub async fn migrate(&self) -> Result<(), sqlx::Error> {
        match self {
            DbPool::Sqlite { write, .. } => {
                sqlx::raw_sql(SQLITE_SCHEMA).execute(write).await?;
            }
            DbPool::Postgres(pool) => {
                sqlx::raw_sql(POSTGRES_SCHEMA).execute(pool).await?;
            }
            DbPool::MySql(pool) => {
                sqlx::raw_sql(MYSQL_SCHEMA).execute(pool).await?;
            }
        }
        Ok(())
    }

    pub fn driver_name(&self) -> &'static str {
        match self {
            DbPool::Sqlite { .. } => "sqlite",
            DbPool::Postgres(_) => "postgres",
            DbPool::MySql(_) => "mysql",
        }
    }
}

fn ensure_sqlite_parent_dir(database_url: &str) {
    if database_url.contains(":memory:") {
        return;
    }
    let path_part = database_url
        .split('?')
        .next()
        .unwrap_or(database_url)
        .strip_prefix("sqlite://")
        .or_else(|| database_url.split('?').next().unwrap_or(database_url).strip_prefix("sqlite:"));

    if let Some(p) = path_part {
        if let Some(parent) = Path::new(p).parent() {
            if !parent.as_os_str().is_empty() {
                let _ = std::fs::create_dir_all(parent);
            }
        }
    }
}

pub fn build_http_client() -> Result<reqwest::Client, reqwest::Error> {
    reqwest::Client::builder()
        .pool_max_idle_per_host(64)
        .tcp_nodelay(true)
        .timeout(Duration::from_secs(15))
        .build()
}
