use poem::{
    handler,
    http::StatusCode,
    web::{Data, Json},
};
use rusqlite::{OptionalExtension, params};

use crate::{
    batcher::run_create_order,
    db::AppState,
    models::{AppError, CreateOrderRequest, CreateOrderWithIoRequest, Order, now_rfc3339},
};

fn build_mock_io_url(base: &str, delay_ms: u64) -> String {
    if base.contains('?') {
        format!("{base}&delay_ms={delay_ms}")
    } else {
        format!("{base}?delay_ms={delay_ms}")
    }
}

async fn authorize_mock_io(
    client: &reqwest::Client,
    base_url: &str,
    delay_ms: u64,
) -> Result<String, AppError> {
    let url = build_mock_io_url(base_url, delay_ms);
    let resp = client
        .get(&url)
        .send()
        .await
        .map_err(|e| AppError::BadGateway(format!("mock-io request failed: {e}")))?;

    if resp.status() != reqwest::StatusCode::OK {
        return Err(AppError::BadGateway(format!(
            "mock-io returned status {}",
            resp.status()
        )));
    }

    let body = resp
        .text()
        .await
        .map_err(|e| AppError::BadGateway(format!("mock-io read body failed: {e}")))?;

    if let Ok(json) = serde_json::from_str::<serde_json::Value>(&body) {
        if let Some(code) = json.get("auth_code").and_then(|v| v.as_str()) {
            return Ok(code.to_string());
        }
    }

    let trimmed = body.trim();
    if trimmed.is_empty() {
        Ok("ok".to_string())
    } else {
        Ok(trimmed.to_string())
    }
}

#[handler]
pub async fn create_order(
    Data(state): Data<&AppState>,
    Json(req): Json<CreateOrderRequest>,
) -> Result<(StatusCode, Json<Order>), AppError> {
    if req.quantity < 1 {
        return Err(AppError::BadRequest("quantity must be >= 1".to_string()));
    }

    let order = if let Some(batcher) = &state.db.batcher {
        batcher.create_order(req).await?
    } else {
        state
            .db
            .write
            .with_conn(move |conn| {
                conn.execute_batch("BEGIN IMMEDIATE")?;
                match run_create_order(conn, req) {
                    Ok(order) => {
                        if let Err(e) = conn.execute_batch("COMMIT") {
                            let _ = conn.execute_batch("ROLLBACK");
                            return Err(AppError::db(e));
                        }
                        Ok(order)
                    }
                    Err(e) => {
                        let _ = conn.execute_batch("ROLLBACK");
                        Err(e)
                    }
                }
            })
            .await?
    };

    Ok((StatusCode::CREATED, Json(order)))
}

#[handler]
pub async fn create_order_with_io(
    Data(state): Data<&AppState>,
    Json(req): Json<CreateOrderWithIoRequest>,
) -> Result<(StatusCode, Json<Order>), AppError> {
    if req.quantity < 1 {
        return Err(AppError::BadRequest("quantity must be >= 1".to_string()));
    }
    let delay_ms = req.delay_ms.min(5000);

    // Hold the writer mutex across the open SQLite BEGIN IMMEDIATE transaction
    // and the external HTTP call, matching SPEC.md io_in_tx semantics.
    let mut guard = state.db.write.lock_guard().await;
    let conn = guard
        .take()
        .ok_or_else(|| AppError::Internal("writer connection missing".to_string()))?;

    let product_id = req.product_id;
    let quantity = req.quantity;

    let step1 = tokio::task::spawn_blocking(move || {
        let mut conn = conn;
        if let Err(e) = conn.execute_batch("BEGIN IMMEDIATE") {
            return (conn, Err(AppError::db(e)));
        }
        let locked: Result<Option<(i32, i32)>, rusqlite::Error> = (|| {
            let mut stmt = conn.prepare_cached("SELECT price_cents, stock FROM products WHERE id = ?1")?;
            stmt.query_row(params![product_id], |row| Ok((row.get(0)?, row.get(1)?)))
                .optional()
        })();
        let (price_cents, stock) = match locked {
            Ok(Some(v)) => v,
            Ok(None) => {
                let _ = conn.execute_batch("ROLLBACK");
                return (conn, Err(AppError::NotFound("product not found".to_string())));
            }
            Err(e) => {
                let _ = conn.execute_batch("ROLLBACK");
                return (conn, Err(AppError::db(e)));
            }
        };
        if stock < quantity {
            let _ = conn.execute_batch("ROLLBACK");
            return (conn, Err(AppError::Conflict("insufficient stock".to_string())));
        }
        let Some(total_cents) = price_cents.checked_mul(quantity) else {
            let _ = conn.execute_batch("ROLLBACK");
            return (conn, Err(AppError::BadRequest("order total overflow".to_string())));
        };
        let dec_res = (|| {
            let mut stmt = conn.prepare_cached("UPDATE products SET stock = stock - ?1 WHERE id = ?2")?;
            stmt.execute(params![quantity, product_id])
        })();
        if let Err(e) = dec_res {
            let _ = conn.execute_batch("ROLLBACK");
            return (conn, Err(AppError::db(e)));
        }
        (conn, Ok(total_cents))
    })
    .await
    .map_err(|e| AppError::Internal(format!("blocking io_in_tx step1 failed: {e}")))?;

    let (conn, total_cents) = match step1 {
        (conn, Ok(tc)) => (conn, tc),
        (conn, Err(e)) => {
            *guard = Some(conn);
            return Err(e);
        }
    };

    // Perform external HTTP call while BEGIN IMMEDIATE transaction stays open.
    let auth_res = authorize_mock_io(&state.http, &state.config.mock_io_url, delay_ms).await;
    let auth_code = match auth_res {
        Ok(code) => code,
        Err(e) => {
            let conn = tokio::task::spawn_blocking(move || {
                let _ = conn.execute_batch("ROLLBACK");
                conn
            })
            .await
            .map_err(|je| AppError::Internal(format!("rollback join failed: {je}")))?;
            *guard = Some(conn);
            return Err(e);
        }
    };

    let notes = format!("auth:{auth_code}");
    let user_id = req.user_id;
    let step2 = tokio::task::spawn_blocking(move || {
        let created_at = now_rfc3339();
        let ins_res = (|| {
            let mut stmt = conn.prepare_cached(
                "INSERT INTO orders (user_id, product_id, quantity, total_cents, status, notes, created_at) \
                 VALUES (?1, ?2, ?3, ?4, 'confirmed', ?5, ?6)",
            )?;
            stmt.execute(params![user_id, product_id, quantity, total_cents, &notes, &created_at])?;
            let id = conn.last_insert_rowid();
            conn.execute_batch("COMMIT")?;
            Ok::<Order, rusqlite::Error>(Order {
                id,
                user_id,
                product_id,
                quantity,
                total_cents,
                status: "confirmed".to_string(),
                notes,
                created_at,
            })
        })();
        match ins_res {
            Ok(order) => (conn, Ok(order)),
            Err(e) => {
                let _ = conn.execute_batch("ROLLBACK");
                (conn, Err(AppError::db(e)))
            }
        }
    })
    .await
    .map_err(|e| AppError::Internal(format!("blocking io_in_tx step2 failed: {e}")))?;

    let (conn, order_res) = step2;
    *guard = Some(conn);
    let order = order_res?;
    Ok((StatusCode::CREATED, Json(order)))
}
