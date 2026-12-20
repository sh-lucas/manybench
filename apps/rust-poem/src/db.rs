use std::path::Path;
use std::str::FromStr;
use std::time::Duration;

use sqlx::mysql::{MySqlPool, MySqlPoolOptions};
use sqlx::postgres::{PgPool, PgPoolOptions};
use sqlx::sqlite::{SqliteConnectOptions, SqliteJournalMode, SqlitePool, SqlitePoolOptions, SqliteSynchronous};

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

                let opts = SqliteConnectOptions::from_str(&config.database_url)?
                    .create_if_missing(true)
                    .journal_mode(SqliteJournalMode::Wal)
                    .synchronous(SqliteSynchronous::Normal)
                    .busy_timeout(Duration::from_secs(5))
                    .foreign_keys(true)
                    .pragma("cache_size", "-32000")
                    .pragma("temp_store", "MEMORY")
                    .pragma("mmap_size", "1073741824");

                let write = SqlitePoolOptions::new()
                    .max_connections(1)
                    .acquire_timeout(Duration::from_secs(30))
                    .connect_with(opts.clone())
                    .await?;

                let read = SqlitePoolOptions::new()
                    .max_connections(8)
                    .acquire_timeout(Duration::from_secs(30))
                    .connect_with(opts)
                    .await?;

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
                let pool = PgPoolOptions::new()
                    .max_connections(config.db_max_conns)
                    .acquire_timeout(Duration::from_secs(30))
                    .connect(&config.database_url)
                    .await?;
                Ok(DbPool::Postgres(pool))
            }
            DbDriver::MySql => {
                let pool = MySqlPoolOptions::new()
                    .max_connections(config.db_max_conns)
                    .acquire_timeout(Duration::from_secs(30))
                    .connect(&config.database_url)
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
