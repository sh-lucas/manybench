use std::env;

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum DbDriver {
    Sqlite,
    Postgres,
    MySql,
}

impl DbDriver {
    pub fn as_str(&self) -> &'static str {
        match self {
            DbDriver::Sqlite => "sqlite",
            DbDriver::Postgres => "postgres",
            DbDriver::MySql => "mysql",
        }
    }

    pub fn from_env(value: &str) -> Result<Self, String> {
        match value.trim().to_ascii_lowercase().as_str() {
            "sqlite" | "sqlite3" => Ok(DbDriver::Sqlite),
            "postgres" | "postgresql" | "pg" => Ok(DbDriver::Postgres),
            "mysql" | "mariadb" => Ok(DbDriver::MySql),
            other => Err(format!(
                "unsupported DB_DRIVER '{other}': expected sqlite, postgres, or mysql"
            )),
        }
    }
}

#[derive(Debug, Clone)]
pub struct Config {
    pub port: u16,
    pub db_driver: DbDriver,
    pub database_url: String,
    pub upload_dir: String,
    pub mock_io_url: String,
    pub db_max_conns: u32,
    pub db_tls: bool,
    pub sqlite_sync_mode: String,
    pub sqlite_cache_kb: i64,
    pub sqlite_checkpoint_interval_ms: u64,
    pub sqlite_read_conns: u32,
    pub sqlite_batch_tx: bool,
    pub sqlite_batch_max_size: usize,
    pub sqlite_batch_max_wait_us: u64,
}

impl Config {
    pub fn from_env() -> Result<Self, String> {
        let port = env::var("PORT")
            .unwrap_or_else(|_| "8080".to_string())
            .parse::<u16>()
            .map_err(|e| format!("invalid PORT: {e}"))?;

        let db_driver_raw = env::var("DB_DRIVER").unwrap_or_else(|_| "sqlite".to_string());
        let db_driver = DbDriver::from_env(&db_driver_raw)?;

        let database_url =
            env::var("DATABASE_URL").unwrap_or_else(|_| "sqlite:///data/manybench.db".to_string());
        let upload_dir = env::var("UPLOAD_DIR").unwrap_or_else(|_| "/data/uploads".to_string());
        let mock_io_url = env::var("MOCK_IO_URL")
            .unwrap_or_else(|_| "http://mock-io:8081/authorize".to_string());

        let db_max_conns = env::var("DB_MAX_CONNS")
            .unwrap_or_else(|_| "50".to_string())
            .parse::<u32>()
            .map_err(|e| format!("invalid DB_MAX_CONNS: {e}"))?
            .max(1);

        let db_tls = env::var("DB_TLS")
            .map(|v| v.eq_ignore_ascii_case("true") || v == "1")
            .unwrap_or(false);

        let sqlite_sync_mode = match env::var("SQLITE_SYNC_MODE")
            .unwrap_or_else(|_| "NORMAL".to_string())
            .trim()
            .to_ascii_uppercase()
            .as_str()
        {
            "NORMAL" => "NORMAL".to_string(),
            "FULL" => "FULL".to_string(),
            other => {
                return Err(format!(
                    "invalid SQLITE_SYNC_MODE '{other}': expected NORMAL or FULL"
                ));
            }
        };

        let sqlite_cache_kb = env::var("SQLITE_CACHE_KB")
            .unwrap_or_else(|_| "16000".to_string())
            .parse::<i64>()
            .map_err(|e| format!("invalid SQLITE_CACHE_KB: {e}"))?
            .max(1);

        let sqlite_checkpoint_interval_ms = env::var("SQLITE_CHECKPOINT_INTERVAL_MS")
            .unwrap_or_else(|_| "5000".to_string())
            .parse::<u64>()
            .map_err(|e| format!("invalid SQLITE_CHECKPOINT_INTERVAL_MS: {e}"))?;

        let sqlite_read_conns = env::var("SQLITE_READ_CONNS")
            .unwrap_or_else(|_| "4".to_string())
            .parse::<u32>()
            .map_err(|e| format!("invalid SQLITE_READ_CONNS: {e}"))?
            .max(1);

        let sqlite_batch_tx = env::var("SQLITE_BATCH_TX")
            .map(|v| {
                let v = v.trim();
                v.eq_ignore_ascii_case("true") || v == "1"
            })
            .unwrap_or(false);
        let sqlite_batch_max_size = env::var("SQLITE_BATCH_MAX_SIZE")
            .ok()
            .and_then(|v| v.parse::<usize>().ok())
            .filter(|&v| v > 0)
            .unwrap_or(32);
        let sqlite_batch_max_wait_us = env::var("SQLITE_BATCH_MAX_WAIT_US")
            .ok()
            .and_then(|v| v.parse::<u64>().ok())
            .filter(|&v| v > 0)
            .unwrap_or(1000);

        Ok(Self {
            port,
            db_driver,
            database_url,
            upload_dir,
            mock_io_url,
            db_max_conns,
            db_tls,
            sqlite_sync_mode,
            sqlite_cache_kb,
            sqlite_checkpoint_interval_ms,
            sqlite_read_conns,
            sqlite_batch_tx,
            sqlite_batch_max_size,
            sqlite_batch_max_wait_us,
        })
    }
}
