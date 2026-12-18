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
            .unwrap_or_else(|_| "25".to_string())
            .parse::<u32>()
            .map_err(|e| format!("invalid DB_MAX_CONNS: {e}"))?
            .max(1);

        Ok(Self {
            port,
            db_driver,
            database_url,
            upload_dir,
            mock_io_url,
            db_max_conns,
        })
    }
}
