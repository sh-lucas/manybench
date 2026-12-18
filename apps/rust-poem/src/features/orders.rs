use chrono::{DateTime, NaiveDateTime, Utc};
use poem::{
    handler,
    http::StatusCode,
    web::{Data, Json},
};
use sqlx::{Connection, Row};

use crate::{
    db::{AppState, DbPool},
    models::{AppError, CreateOrderRequest, CreateOrderWithIoRequest, Order, format_utc, now_rfc3339},
};

fn build_mock_io_url(base: &str, delay_ms: u64) -> String {
    if base.contains('?') {
        format!("{base}&delay_ms={delay_ms}")
    } else {
        format!("{base}?delay_ms={delay_ms}")
    }
}

async fn authorize_mock_io(client: &reqwest::Client, base_url: &str, delay_ms: u64) -> Result<String, AppError> {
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

fn compute_total_cents(price_cents: i32, quantity: i32) -> Result<i32, AppError> {
    price_cents
        .checked_mul(quantity)
        .ok_or_else(|| AppError::BadRequest("order total overflow".to_string()))
}

#[handler]
pub async fn create_order(
    Data(state): Data<&AppState>,
    Json(req): Json<CreateOrderRequest>,
) -> Result<(StatusCode, Json<Order>), AppError> {
    if req.quantity < 1 {
        return Err(AppError::BadRequest("quantity must be >= 1".to_string()));
    }

    let order = execute_order_tx(&state.db, &state.http, &state.config.mock_io_url, req.user_id, req.product_id, req.quantity, Some(req.notes), None).await?;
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
    let order = execute_order_tx(&state.db, &state.http, &state.config.mock_io_url, req.user_id, req.product_id, req.quantity, None, Some(delay_ms)).await?;
    Ok((StatusCode::CREATED, Json(order)))
}

#[allow(clippy::too_many_arguments)]
async fn execute_order_tx(
    db: &DbPool,
    http: &reqwest::Client,
    mock_io_url: &str,
    user_id: i64,
    product_id: i64,
    quantity: i32,
    static_notes: Option<String>,
    io_delay_ms: Option<u64>,
) -> Result<Order, AppError> {
    match db {
        DbPool::Sqlite { write, .. } => {
            let mut conn = write.acquire().await?;
            let mut tx = conn.begin_with("BEGIN IMMEDIATE").await?;

            let row = sqlx::query("SELECT price_cents, stock FROM products WHERE id = ?")
                .bind(product_id)
                .fetch_optional(&mut *tx)
                .await?;

            let row = match row {
                Some(r) => r,
                None => {
                    let _ = tx.rollback().await;
                    return Err(AppError::NotFound("product not found".to_string()));
                }
            };

            let price_cents: i32 = row.get("price_cents");
            let stock: i32 = row.get("stock");
            if stock < quantity {
                let _ = tx.rollback().await;
                return Err(AppError::Conflict("insufficient stock".to_string()));
            }

            let total_cents = match compute_total_cents(price_cents, quantity) {
                Ok(t) => t,
                Err(e) => {
                    let _ = tx.rollback().await;
                    return Err(e);
                }
            };

            sqlx::query("UPDATE products SET stock = stock - ? WHERE id = ?")
                .bind(quantity)
                .bind(product_id)
                .execute(&mut *tx)
                .await?;

            let notes = match io_delay_ms {
                Some(delay_ms) => match authorize_mock_io(http, mock_io_url, delay_ms).await {
                    Ok(code) => format!("auth:{code}"),
                    Err(e) => {
                        let _ = tx.rollback().await;
                        return Err(e);
                    }
                },
                None => static_notes.unwrap_or_default(),
            };

            let created_at = now_rfc3339();
            let res = sqlx::query(
                "INSERT INTO orders (user_id, product_id, quantity, total_cents, status, notes, created_at) \
                 VALUES (?, ?, ?, ?, 'confirmed', ?, ?)",
            )
            .bind(user_id)
            .bind(product_id)
            .bind(quantity)
            .bind(total_cents)
            .bind(&notes)
            .bind(&created_at)
            .execute(&mut *tx)
            .await?;

            let id = res.last_insert_rowid();
            tx.commit().await?;

            Ok(Order {
                id,
                user_id,
                product_id,
                quantity,
                total_cents,
                status: "confirmed".to_string(),
                notes,
                created_at,
            })
        }
        DbPool::Postgres(pool) => {
            let mut tx = pool.begin().await?;

            let row = sqlx::query("SELECT price_cents, stock FROM products WHERE id = $1 FOR UPDATE")
                .bind(product_id)
                .fetch_optional(&mut *tx)
                .await?;

            let row = match row {
                Some(r) => r,
                None => {
                    let _ = tx.rollback().await;
                    return Err(AppError::NotFound("product not found".to_string()));
                }
            };

            let price_cents: i32 = row.get("price_cents");
            let stock: i32 = row.get("stock");
            if stock < quantity {
                let _ = tx.rollback().await;
                return Err(AppError::Conflict("insufficient stock".to_string()));
            }

            let total_cents = match compute_total_cents(price_cents, quantity) {
                Ok(t) => t,
                Err(e) => {
                    let _ = tx.rollback().await;
                    return Err(e);
                }
            };

            sqlx::query("UPDATE products SET stock = stock - $1 WHERE id = $2")
                .bind(quantity)
                .bind(product_id)
                .execute(&mut *tx)
                .await?;

            let notes = match io_delay_ms {
                Some(delay_ms) => match authorize_mock_io(http, mock_io_url, delay_ms).await {
                    Ok(code) => format!("auth:{code}"),
                    Err(e) => {
                        let _ = tx.rollback().await;
                        return Err(e);
                    }
                },
                None => static_notes.unwrap_or_default(),
            };

            let row = sqlx::query(
                "INSERT INTO orders (user_id, product_id, quantity, total_cents, status, notes, created_at) \
                 VALUES ($1, $2, $3, $4, 'confirmed', $5, NOW()) \
                 RETURNING id, user_id, product_id, quantity, total_cents, status, notes, created_at",
            )
            .bind(user_id)
            .bind(product_id)
            .bind(quantity)
            .bind(total_cents)
            .bind(&notes)
            .fetch_one(&mut *tx)
            .await?;

            let created_at: DateTime<Utc> = row.get("created_at");
            let order = Order {
                id: row.get("id"),
                user_id: row.get("user_id"),
                product_id: row.get("product_id"),
                quantity: row.get("quantity"),
                total_cents: row.get("total_cents"),
                status: row.get("status"),
                notes: row.get("notes"),
                created_at: format_utc(created_at),
            };

            tx.commit().await?;
            Ok(order)
        }
        DbPool::MySql(pool) => {
            let mut tx = pool.begin().await?;

            let row = sqlx::query("SELECT price_cents, stock FROM products WHERE id = ? FOR UPDATE")
                .bind(product_id)
                .fetch_optional(&mut *tx)
                .await?;

            let row = match row {
                Some(r) => r,
                None => {
                    let _ = tx.rollback().await;
                    return Err(AppError::NotFound("product not found".to_string()));
                }
            };

            let price_cents: i32 = row.get("price_cents");
            let stock: i32 = row.get("stock");
            if stock < quantity {
                let _ = tx.rollback().await;
                return Err(AppError::Conflict("insufficient stock".to_string()));
            }

            let total_cents = match compute_total_cents(price_cents, quantity) {
                Ok(t) => t,
                Err(e) => {
                    let _ = tx.rollback().await;
                    return Err(e);
                }
            };

            sqlx::query("UPDATE products SET stock = stock - ? WHERE id = ?")
                .bind(quantity)
                .bind(product_id)
                .execute(&mut *tx)
                .await?;

            let notes = match io_delay_ms {
                Some(delay_ms) => match authorize_mock_io(http, mock_io_url, delay_ms).await {
                    Ok(code) => format!("auth:{code}"),
                    Err(e) => {
                        let _ = tx.rollback().await;
                        return Err(e);
                    }
                },
                None => static_notes.unwrap_or_default(),
            };

            let res = sqlx::query(
                "INSERT INTO orders (user_id, product_id, quantity, total_cents, status, notes) \
                 VALUES (?, ?, ?, ?, 'confirmed', ?)",
            )
            .bind(user_id)
            .bind(product_id)
            .bind(quantity)
            .bind(total_cents)
            .bind(&notes)
            .execute(&mut *tx)
            .await?;

            let id = res.last_insert_id() as i64;
            let row = sqlx::query(
                "SELECT id, user_id, product_id, quantity, total_cents, status, notes, created_at \
                 FROM orders WHERE id = ?",
            )
            .bind(id)
            .fetch_one(&mut *tx)
            .await?;

            let created_at: NaiveDateTime = row.get("created_at");
            let order = Order {
                id: row.get("id"),
                user_id: row.get("user_id"),
                product_id: row.get("product_id"),
                quantity: row.get("quantity"),
                total_cents: row.get("total_cents"),
                status: row.get("status"),
                notes: row.get("notes"),
                created_at: format_utc(created_at.and_utc()),
            };

            tx.commit().await?;
            Ok(order)
        }
    }
}
