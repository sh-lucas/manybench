mod batcher;
mod config;
mod db;
mod features;
mod models;

use poem::{EndpointExt, Route, Server, delete, get, listener::TcpListener, post};

use crate::{
    config::Config,
    db::{AppState, DbPool, build_http_client},
    features::{exports, health, orders, products, reports, uploads},
};

pub fn build_app(state: AppState) -> impl poem::Endpoint {
    Route::new()
        .at("/health", get(health::health))
        .at("/api/products/search", get(products::search_products))
        .at(
            "/api/products/:id",
            get(products::get_product)
                .put(products::update_product)
                .delete(products::delete_product),
        )
        .at(
            "/api/products",
            get(products::list_products).post(products::create_product),
        )
        .at("/api/orders", post(orders::create_order))
        .at("/api/orders/with-io", post(orders::create_order_with_io))
        .at("/api/reports/orders", get(reports::orders_report))
        .at("/api/reports/analytics", get(reports::analytics_report))
        .at("/api/reports/top-products", get(reports::top_products))
        .at("/api/exports/orders.csv", get(exports::export_orders_csv))
        .at("/api/uploads", post(uploads::upload_file))
        .at("/api/uploads/:id", delete(uploads::delete_upload))
        .data(state)
}

async fn shutdown_signal() {
    let ctrl_c = async {
        let _ = tokio::signal::ctrl_c().await;
    };

    #[cfg(unix)]
    let terminate = async {
        if let Ok(mut sig) =
            tokio::signal::unix::signal(tokio::signal::unix::SignalKind::terminate())
        {
            sig.recv().await;
        }
    };

    #[cfg(not(unix))]
    let terminate = std::future::pending::<()>();

    tokio::select! {
        _ = ctrl_c => {},
        _ = terminate => {},
    }
}

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let config = Config::from_env()?;
    let db = DbPool::connect(&config).await?;
    db.migrate().await?;
    tokio::fs::create_dir_all(&config.upload_dir).await?;
    let http = build_http_client()?;

    let addr = format!("0.0.0.0:{}", config.port);
    eprintln!(
        "rust-poem listening on {addr} (driver={}, max_conns={})",
        db.driver_name(),
        config.db_max_conns
    );

    let state = AppState { db, config, http };
    let app = build_app(state);

    Server::new(TcpListener::bind(&addr))
        .run_with_graceful_shutdown(app, shutdown_signal(), None)
        .await?;

    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::config::DbDriver;
    use poem::{handler, http::StatusCode, web::Query};
    use serde::Deserialize;
    use sha2::{Digest, Sha256};
    use std::time::{Duration, Instant};

    #[derive(Deserialize)]
    struct DelayQuery {
        delay_ms: Option<u64>,
    }

    #[handler]
    async fn mock_authorize(Query(q): Query<DelayQuery>) -> poem::web::Json<serde_json::Value> {
        let delay = q.delay_ms.unwrap_or(0);
        if delay > 0 {
            tokio::time::sleep(Duration::from_millis(delay)).await;
        }
        poem::web::Json(serde_json::json!({ "auth_code": "AUTH-TEST-123" }))
    }

    async fn spawn_http(app: impl poem::Endpoint + 'static) -> String {
        let std_listener = std::net::TcpListener::bind("127.0.0.1:0").unwrap();
        std_listener.set_nonblocking(true).unwrap();
        let addr = std_listener.local_addr().unwrap();
        let tokio_listener = tokio::net::TcpListener::from_std(std_listener).unwrap();
        let acceptor = poem::listener::TcpAcceptor::from_tokio(tokio_listener).unwrap();
        tokio::spawn(async move {
            let _ = Server::new_with_acceptor(acceptor).run(app).await;
        });
        format!("http://{addr}")
    }

    async fn setup_test_env() -> (String, std::path::PathBuf) {
        let tmp_dir = std::env::temp_dir().join(format!("rust-poem-test-{}", uuid::Uuid::new_v4()));
        std::fs::create_dir_all(&tmp_dir).unwrap();
        let db_path = tmp_dir.join("test.db");
        let upload_dir = tmp_dir.join("uploads");
        std::fs::create_dir_all(&upload_dir).unwrap();

        // Start in-process mock-io server
        let mock_base = spawn_http(Route::new().at("/authorize", get(mock_authorize))).await;
        let mock_io_url = format!("{mock_base}/authorize");

        let config = Config {
            port: 0,
            db_driver: DbDriver::Sqlite,
            database_url: format!("sqlite://{}", db_path.display()),
            upload_dir: upload_dir.to_string_lossy().to_string(),
            mock_io_url,
            db_max_conns: 8,
            db_tls: false,
            sqlite_sync_mode: "NORMAL".to_string(),
            sqlite_cache_kb: 16000,
            sqlite_checkpoint_interval_ms: 5000,
            sqlite_read_conns: 8,
            sqlite_batch_tx: false,
            sqlite_batch_max_size: 32,
            sqlite_batch_max_wait_us: 1000,
        };

        let db = DbPool::connect(&config).await.unwrap();
        db.migrate().await.unwrap();

        if let DbPool::Sqlite { ref write, .. } = db {
            sqlx::query("INSERT INTO categories (id, slug, name, description, created_at) VALUES (1, 'electronics', 'Electronics', 'Electronic devices', '2026-01-01T00:00:00Z')")
                .execute(write)
                .await
                .unwrap();
            sqlx::query("INSERT INTO users (id, email, name, region, tier, created_at) VALUES (1, 'alice@example.com', 'Alice', 'us-east', 'pro', '2026-01-01T00:00:00Z')")
                .execute(write)
                .await
                .unwrap();
            sqlx::query("INSERT INTO products (id, category_id, sku, name, description, price_cents, stock, status, created_at) VALUES (1, 1, 'SKU-00001', 'Quantum Keyboard', 'Mechanical quantum keyboard, RGB', 15000, 100, 'active', '2026-01-01T00:00:00Z')")
                .execute(write)
                .await
                .unwrap();
            sqlx::query("INSERT INTO products (id, category_id, sku, name, description, price_cents, stock, status, created_at) VALUES (2, 1, 'SKU-00002', 'Photon Mouse', 'Wireless photon mouse', 5000, 10, 'active', '2026-01-01T00:00:00Z')")
                .execute(write)
                .await
                .unwrap();
            sqlx::query("INSERT INTO orders (id, user_id, product_id, quantity, total_cents, status, notes, created_at) VALUES (1, 1, 2, 1, 5000, 'confirmed', 'seed-low', '2026-01-01T00:00:00Z')")
                .execute(write)
                .await
                .unwrap();
            sqlx::query("INSERT INTO orders (id, user_id, product_id, quantity, total_cents, status, notes, created_at) VALUES (2, 1, 1, 2, 30000, 'confirmed', 'seed-high', '2026-01-02T00:00:00Z')")
                .execute(write)
                .await
                .unwrap();
        }

        let http = build_http_client().unwrap();
        let base_url = spawn_http(build_app(AppState { db, config, http })).await;
        (base_url, tmp_dir)
    }

    #[tokio::test]
    async fn full_contract_sqlite() {
        let (base, tmp_dir) = setup_test_env().await;
        let cli = reqwest::Client::new();

        // 1. Health
        let resp = cli.get(format!("{base}/health")).send().await.unwrap();
        assert_eq!(resp.status(), StatusCode::OK);
        let body: serde_json::Value = resp.json().await.unwrap();
        assert_eq!(body["status"], "ok");
        assert_eq!(body["stack"], "rust-poem");
        assert_eq!(body["db"], "sqlite");

        // 2. CRUD
        let resp = cli
            .get(format!("{base}/api/products/1"))
            .send()
            .await
            .unwrap();
        assert_eq!(resp.status(), StatusCode::OK);
        let p: serde_json::Value = resp.json().await.unwrap();
        assert_eq!(p["sku"], "SKU-00001");

        let resp = cli
            .get(format!("{base}/api/products?limit=10&offset=0"))
            .send()
            .await
            .unwrap();
        assert_eq!(resp.status(), StatusCode::OK);
        let list: serde_json::Value = resp.json().await.unwrap();
        assert_eq!(list["items"].as_array().unwrap().len(), 2);

        let resp = cli
            .post(format!("{base}/api/products"))
            .json(&serde_json::json!({
                "category_id": 1,
                "sku": "SKU-NEW-1",
                "name": "Nebula Headset",
                "description": "Studio wireless headset",
                "price_cents": 9900,
                "stock": 25,
                "status": "active"
            }))
            .send()
            .await
            .unwrap();
        assert_eq!(resp.status(), StatusCode::CREATED);
        let created: serde_json::Value = resp.json().await.unwrap();
        let new_id = created["id"].as_i64().unwrap();

        let resp = cli
            .put(format!("{base}/api/products/{new_id}"))
            .json(&serde_json::json!({
                "name": "Nebula Headset v2",
                "description": "Updated studio headset",
                "price_cents": 10900,
                "stock": 20,
                "status": "active"
            }))
            .send()
            .await
            .unwrap();
        assert_eq!(resp.status(), StatusCode::OK);
        let updated: serde_json::Value = resp.json().await.unwrap();
        assert_eq!(updated["price_cents"], 10900);

        let resp = cli
            .delete(format!("{base}/api/products/{new_id}"))
            .send()
            .await
            .unwrap();
        assert_eq!(resp.status(), StatusCode::NO_CONTENT);

        let resp = cli
            .get(format!("{base}/api/products/{new_id}"))
            .send()
            .await
            .unwrap();
        assert_eq!(resp.status(), StatusCode::NOT_FOUND);

        // 3. FTS search + empty query 400 + punctuation safety
        let resp = cli
            .get(format!("{base}/api/products/search?q="))
            .send()
            .await
            .unwrap();
        assert_eq!(resp.status(), StatusCode::BAD_REQUEST);

        let resp = cli
            .get(format!("{base}/api/products/search"))
            .query(&[("q", "quantum keyboard"), ("limit", "10")])
            .send()
            .await
            .unwrap();
        assert_eq!(resp.status(), StatusCode::OK);
        let fts: serde_json::Value = resp.json().await.unwrap();
        assert_eq!(fts["count"], 1);
        assert_eq!(fts["items"][0]["id"], 1);

        let resp = cli
            .get(format!("{base}/api/products/search"))
            .query(&[("q", "quantum: \"keyboard\"*")])
            .send()
            .await
            .unwrap();
        assert_eq!(resp.status(), StatusCode::OK);

        // 4. Transactional order + insufficient stock 409 + missing product 404
        let resp = cli
            .post(format!("{base}/api/orders"))
            .json(&serde_json::json!({
                "user_id": 1,
                "product_id": 2,
                "quantity": 3,
                "notes": "verify-tx"
            }))
            .send()
            .await
            .unwrap();
        assert_eq!(resp.status(), StatusCode::CREATED);
        let order: serde_json::Value = resp.json().await.unwrap();
        assert_eq!(order["total_cents"], 15000);
        assert_eq!(order["status"], "confirmed");

        let resp = cli
            .get(format!("{base}/api/products/2"))
            .send()
            .await
            .unwrap();
        let p2: serde_json::Value = resp.json().await.unwrap();
        assert_eq!(p2["stock"], 7);

        let resp = cli
            .post(format!("{base}/api/orders"))
            .json(&serde_json::json!({
                "user_id": 1,
                "product_id": 2,
                "quantity": 999,
                "notes": "too-much"
            }))
            .send()
            .await
            .unwrap();
        assert_eq!(resp.status(), StatusCode::CONFLICT);

        let resp = cli
            .post(format!("{base}/api/orders"))
            .json(&serde_json::json!({
                "user_id": 1,
                "product_id": 99999,
                "quantity": 1,
                "notes": "missing"
            }))
            .send()
            .await
            .unwrap();
        assert_eq!(resp.status(), StatusCode::NOT_FOUND);

        // 5. 4-table join report sorted DESC by product_price_cents
        let resp = cli
            .get(format!("{base}/api/reports/orders"))
            .query(&[
                ("region", "us-east"),
                ("category_slug", "electronics"),
                ("status", "confirmed"),
                ("limit", "20"),
                ("offset", "0"),
            ])
            .send()
            .await
            .unwrap();
        assert_eq!(resp.status(), StatusCode::OK);
        let report: serde_json::Value = resp.json().await.unwrap();
        let items = report["items"].as_array().unwrap();
        assert!(items.len() >= 2);
        assert!(
            items[0]["product_price_cents"].as_i64().unwrap()
                >= items[1]["product_price_cents"].as_i64().unwrap()
        );

        // 5b. Analytics report
        let resp = cli
            .get(format!("{base}/api/reports/analytics"))
            .query(&[("region", "us-east"), ("status", "confirmed")])
            .send()
            .await
            .unwrap();
        assert_eq!(resp.status(), StatusCode::OK);
        let analytics: serde_json::Value = resp.json().await.unwrap();
        assert_eq!(analytics["region"], "us-east");
        assert_eq!(analytics["status"], "confirmed");
        let cats = analytics["categories"].as_array().unwrap();
        assert_eq!(cats.len(), 1);
        assert_eq!(analytics["count"], 1);
        assert_eq!(cats[0]["category_slug"], "electronics");
        assert_eq!(cats[0]["order_count"], 3);
        assert_eq!(cats[0]["total_units"], 6);
        assert_eq!(cats[0]["total_revenue_cents"], 50000);
        assert_eq!(cats[0]["avg_order_cents"], 16667);
        assert_eq!(cats[0]["unique_buyers"], 1);

        // 5c. Top products report (CTE + window functions)
        let resp = cli
            .get(format!("{base}/api/reports/top-products"))
            .query(&[("tier", "pro"), ("limit", "20")])
            .send()
            .await
            .unwrap();
        assert_eq!(resp.status(), StatusCode::OK);
        let top: serde_json::Value = resp.json().await.unwrap();
        assert_eq!(top["tier"], "pro");
        assert_eq!(top["limit"], 20);
        let top_items = top["items"].as_array().unwrap();
        assert_eq!(top_items.len(), 2);
        assert_eq!(top["count"], 2);
        assert_eq!(top_items[0]["product_id"], 1);
        assert_eq!(top_items[0]["total_revenue_cents"], 30000);
        assert_eq!(top_items[0]["category_rank"], 1);
        assert_eq!(top_items[0]["category_share_pct"], 60.0);
        assert_eq!(top_items[1]["product_id"], 2);
        assert_eq!(top_items[1]["total_revenue_cents"], 20000);
        assert_eq!(top_items[1]["category_rank"], 2);
        assert_eq!(top_items[1]["category_share_pct"], 40.0);

        // 6. Streaming CSV export
        let resp = cli
            .get(format!("{base}/api/exports/orders.csv?limit=100"))
            .send()
            .await
            .unwrap();
        assert_eq!(resp.status(), StatusCode::OK);
        let ct = resp
            .headers()
            .get(reqwest::header::CONTENT_TYPE)
            .unwrap()
            .to_str()
            .unwrap()
            .to_string();
        assert!(ct.contains("text/csv"));
        let csv_text = resp.text().await.unwrap();
        let lines: Vec<&str> = csv_text.lines().collect();
        assert_eq!(
            lines[0],
            "order_id,user_email,user_region,category_slug,product_sku,product_name,quantity,total_cents,status,created_at"
        );
        assert_eq!(lines.len(), 4); // header + 3 orders
        assert!(csv_text.contains("Quantum Keyboard"));

        // 7. Binary upload & delete
        let payload = vec![0x89u8, b'P', b'N', b'G', 1, 2, 3, 4].repeat(1024);
        let want_hash = hex::encode(Sha256::digest(&payload));
        let resp = cli
            .post(format!("{base}/api/uploads"))
            .header("Content-Type", "image/png")
            .header("X-Filename", "verify.png")
            .body(payload.clone())
            .send()
            .await
            .unwrap();
        assert_eq!(resp.status(), StatusCode::CREATED);
        let up: serde_json::Value = resp.json().await.unwrap();
        let up_id = up["id"].as_i64().unwrap();
        assert_eq!(up["sha256"], want_hash);
        assert_eq!(up["size_bytes"], payload.len() as i64);
        assert_eq!(up["filename"], "verify.png");

        let resp = cli
            .delete(format!("{base}/api/uploads/{up_id}"))
            .send()
            .await
            .unwrap();
        assert_eq!(resp.status(), StatusCode::NO_CONTENT);
        let resp = cli
            .delete(format!("{base}/api/uploads/{up_id}"))
            .send()
            .await
            .unwrap();
        assert_eq!(resp.status(), StatusCode::NOT_FOUND);

        // 8. IO inside transaction
        let t0 = Instant::now();
        let resp = cli
            .post(format!("{base}/api/orders/with-io"))
            .json(&serde_json::json!({
                "user_id": 1,
                "product_id": 1,
                "quantity": 1,
                "delay_ms": 30
            }))
            .send()
            .await
            .unwrap();
        let dt = t0.elapsed();
        assert_eq!(resp.status(), StatusCode::CREATED);
        assert!(
            dt >= Duration::from_millis(25),
            "expected delay >= 25ms, got {dt:?}"
        );
        let io_order: serde_json::Value = resp.json().await.unwrap();
        assert_eq!(io_order["notes"], "auth:AUTH-TEST-123");

        let _ = std::fs::remove_dir_all(tmp_dir);
    }

    #[tokio::test]
    async fn sqlite_batch_tx_per_request_isolation() {
        let tmp_dir =
            std::env::temp_dir().join(format!("rust-poem-batch-{}", uuid::Uuid::new_v4()));
        std::fs::create_dir_all(&tmp_dir).unwrap();
        let db_path = tmp_dir.join("batch.db");

        let config = Config {
            port: 0,
            db_driver: DbDriver::Sqlite,
            database_url: format!("sqlite://{}", db_path.display()),
            upload_dir: tmp_dir.join("uploads").to_string_lossy().to_string(),
            mock_io_url: "http://127.0.0.1:1/unused".to_string(),
            db_max_conns: 8,
            db_tls: false,
            sqlite_sync_mode: "NORMAL".to_string(),
            sqlite_cache_kb: 16000,
            sqlite_checkpoint_interval_ms: 0,
            sqlite_read_conns: 8,
            sqlite_batch_tx: true,
            sqlite_batch_max_size: 16,
            sqlite_batch_max_wait_us: 10_000,
        };

        let db = DbPool::connect(&config).await.unwrap();
        db.migrate().await.unwrap();

        if let DbPool::Sqlite { ref write, .. } = db {
            sqlx::query("INSERT INTO categories (id, slug, name, description, created_at) VALUES (1, 'electronics', 'Electronics', 'desc', '2026-01-01T00:00:00Z')")
                .execute(write)
                .await
                .unwrap();
            sqlx::query("INSERT INTO users (id, email, name, region, tier, created_at) VALUES (1, 'u@example.com', 'User', 'us-east', 'pro', '2026-01-01T00:00:00Z')")
                .execute(write)
                .await
                .unwrap();
            sqlx::query("INSERT INTO products (id, category_id, sku, name, description, price_cents, stock, status, created_at) VALUES (1, 1, 'SKU-1', 'Item 1', 'desc', 1000, 3, 'active', '2026-01-01T00:00:00Z')")
                .execute(write)
                .await
                .unwrap();
            sqlx::query("INSERT INTO products (id, category_id, sku, name, description, price_cents, stock, status, created_at) VALUES (2, 1, 'SKU-2', 'Item 2', 'desc', 2000, 100, 'active', '2026-01-01T00:00:00Z')")
                .execute(write)
                .await
                .unwrap();
        }

        let http = build_http_client().unwrap();
        let base = spawn_http(build_app(AppState {
            db: db.clone(),
            config,
            http,
        }))
        .await;
        let cli = reqwest::Client::new();

        let specs = [1, 1, 999, 1, 2, 1, 999, 2, 1, 2];
        let mut handles = Vec::new();
        for pid in specs {
            let cli = cli.clone();
            let base = base.clone();
            handles.push(tokio::spawn(async move {
                let resp = cli
                    .post(format!("{base}/api/orders"))
                    .json(&serde_json::json!({
                        "user_id": 1,
                        "product_id": pid,
                        "quantity": 1,
                        "notes": "batch"
                    }))
                    .send()
                    .await
                    .unwrap();
                resp.status()
            }));
        }

        let mut ok = 0;
        let mut conflict = 0;
        let mut not_found = 0;
        for h in handles {
            match h.await.unwrap() {
                StatusCode::CREATED => ok += 1,
                StatusCode::CONFLICT => conflict += 1,
                StatusCode::NOT_FOUND => not_found += 1,
                other => panic!("unexpected status {other}"),
            }
        }
        assert_eq!((ok, conflict, not_found), (6, 2, 2));

        let resp = cli.get(format!("{base}/api/products/1")).send().await.unwrap();
        let p1: serde_json::Value = resp.json().await.unwrap();
        assert_eq!(p1["stock"], 0);

        let resp = cli.get(format!("{base}/api/products/2")).send().await.unwrap();
        let p2: serde_json::Value = resp.json().await.unwrap();
        assert_eq!(p2["stock"], 97);

        let _ = std::fs::remove_dir_all(tmp_dir);
    }
}
