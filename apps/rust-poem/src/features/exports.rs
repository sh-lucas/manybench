use std::fmt::Write as _;

use bytes::Bytes;
use chrono::{DateTime, NaiveDateTime, Utc};
use futures::{StreamExt, stream};
use poem::{
    Body, Response, handler,
    http::{StatusCode, header},
    web::{Data, Query},
};
use serde::Deserialize;
use sqlx::Row;
use tokio::sync::mpsc;

use crate::{
    db::{AppState, DbPool},
    models::format_utc,
};

const CSV_HEADER: &str = "order_id,user_email,user_region,category_slug,product_sku,product_name,quantity,total_cents,status,created_at\n";
const FLUSH_THRESHOLD: usize = 64 * 1024;

#[derive(Debug, Deserialize)]
pub struct ExportQuery {
    pub limit: Option<i64>,
}

fn push_csv_field(buf: &mut String, field: &str) {
    if field.contains([',', '"', '\n', '\r']) {
        buf.push('"');
        for ch in field.chars() {
            if ch == '"' {
                buf.push('"');
            }
            buf.push(ch);
        }
        buf.push('"');
    } else {
        buf.push_str(field);
    }
}

#[allow(clippy::too_many_arguments)]
fn write_csv_row(
    buf: &mut String,
    order_id: i64,
    user_email: &str,
    user_region: &str,
    category_slug: &str,
    product_sku: &str,
    product_name: &str,
    quantity: i32,
    total_cents: i32,
    status: &str,
    created_at: &str,
) {
    let _ = write!(buf, "{order_id},");
    push_csv_field(buf, user_email);
    buf.push(',');
    push_csv_field(buf, user_region);
    buf.push(',');
    push_csv_field(buf, category_slug);
    buf.push(',');
    push_csv_field(buf, product_sku);
    buf.push(',');
    push_csv_field(buf, product_name);
    let _ = write!(buf, ",{quantity},{total_cents},");
    push_csv_field(buf, status);
    buf.push(',');
    push_csv_field(buf, created_at);
    buf.push('\n');
}

async fn flush_chunk(
    tx: &mpsc::Sender<Result<Bytes, std::io::Error>>,
    buf: &mut String,
) -> bool {
    if buf.is_empty() {
        return true;
    }
    let chunk = Bytes::copy_from_slice(buf.as_bytes());
    buf.clear();
    tx.send(Ok(chunk)).await.is_ok()
}

#[handler]
pub async fn export_orders_csv(
    Data(state): Data<&AppState>,
    Query(query): Query<ExportQuery>,
) -> Response {
    let limit = query.limit.unwrap_or(50_000).clamp(1, 100_000);
    let db = state.db.clone();

    let (tx, rx) = mpsc::channel::<Result<Bytes, std::io::Error>>(16);

    tokio::spawn(async move {
        let mut buf = String::with_capacity(FLUSH_THRESHOLD + 1024);
        buf.push_str(CSV_HEADER);

        let stream_err: Option<sqlx::Error> = match db {
            DbPool::Sqlite { read, .. } => {
                let mut rows = sqlx::query(
                    "SELECT \
                        o.id AS order_id, \
                        u.email AS user_email, \
                        u.region AS user_region, \
                        c.slug AS category_slug, \
                        p.sku AS product_sku, \
                        p.name AS product_name, \
                        o.quantity, \
                        o.total_cents, \
                        o.status, \
                        o.created_at \
                     FROM orders o \
                     INNER JOIN users u ON o.user_id = u.id \
                     INNER JOIN products p ON o.product_id = p.id \
                     INNER JOIN categories c ON p.category_id = c.id \
                     ORDER BY o.id ASC \
                     LIMIT ?",
                )
                .bind(limit)
                .fetch(&read);

                let mut err = None;
                while let Some(res) = rows.next().await {
                    match res {
                        Ok(row) => {
                            let parse_res: Result<(), sqlx::Error> = (|| {
                                let order_id: i64 = row.try_get(0)?;
                                let user_email: &str = row.try_get(1)?;
                                let user_region: &str = row.try_get(2)?;
                                let category_slug: &str = row.try_get(3)?;
                                let product_sku: &str = row.try_get(4)?;
                                let product_name: &str = row.try_get(5)?;
                                let quantity: i32 = row.try_get(6)?;
                                let total_cents: i32 = row.try_get(7)?;
                                let status: &str = row.try_get(8)?;
                                let created_at: &str = row.try_get(9)?;
                                write_csv_row(
                                    &mut buf,
                                    order_id,
                                    user_email,
                                    user_region,
                                    category_slug,
                                    product_sku,
                                    product_name,
                                    quantity,
                                    total_cents,
                                    status,
                                    created_at,
                                );
                                Ok(())
                            })();
                            if let Err(e) = parse_res {
                                err = Some(e);
                                break;
                            }
                            if buf.len() >= FLUSH_THRESHOLD && !flush_chunk(&tx, &mut buf).await {
                                return;
                            }
                        }
                        Err(e) => {
                            err = Some(e);
                            break;
                        }
                    }
                }
                err
            }
            DbPool::Postgres(pool) => {
                let mut rows = sqlx::query(
                    "SELECT \
                        o.id AS order_id, \
                        u.email AS user_email, \
                        u.region AS user_region, \
                        c.slug AS category_slug, \
                        p.sku AS product_sku, \
                        p.name AS product_name, \
                        o.quantity, \
                        o.total_cents, \
                        o.status, \
                        o.created_at \
                     FROM orders o \
                     INNER JOIN users u ON o.user_id = u.id \
                     INNER JOIN products p ON o.product_id = p.id \
                     INNER JOIN categories c ON p.category_id = c.id \
                     ORDER BY o.id ASC \
                     LIMIT $1",
                )
                .bind(limit)
                .fetch(&pool);

                let mut err = None;
                while let Some(res) = rows.next().await {
                    match res {
                        Ok(row) => {
                            let parse_res: Result<(), sqlx::Error> = (|| {
                                let order_id: i64 = row.try_get(0)?;
                                let user_email: &str = row.try_get(1)?;
                                let user_region: &str = row.try_get(2)?;
                                let category_slug: &str = row.try_get(3)?;
                                let product_sku: &str = row.try_get(4)?;
                                let product_name: &str = row.try_get(5)?;
                                let quantity: i32 = row.try_get(6)?;
                                let total_cents: i32 = row.try_get(7)?;
                                let status: &str = row.try_get(8)?;
                                let created_at: DateTime<Utc> = row.try_get(9)?;
                                let created_at_str = format_utc(created_at);
                                write_csv_row(
                                    &mut buf,
                                    order_id,
                                    user_email,
                                    user_region,
                                    category_slug,
                                    product_sku,
                                    product_name,
                                    quantity,
                                    total_cents,
                                    status,
                                    &created_at_str,
                                );
                                Ok(())
                            })();
                            if let Err(e) = parse_res {
                                err = Some(e);
                                break;
                            }
                            if buf.len() >= FLUSH_THRESHOLD && !flush_chunk(&tx, &mut buf).await {
                                return;
                            }
                        }
                        Err(e) => {
                            err = Some(e);
                            break;
                        }
                    }
                }
                err
            }
            DbPool::MySql(pool) => {
                let mut rows = sqlx::query(
                    "SELECT \
                        o.id AS order_id, \
                        u.email AS user_email, \
                        u.region AS user_region, \
                        c.slug AS category_slug, \
                        p.sku AS product_sku, \
                        p.name AS product_name, \
                        o.quantity, \
                        o.total_cents, \
                        o.status, \
                        o.created_at \
                     FROM orders o \
                     INNER JOIN users u ON o.user_id = u.id \
                     INNER JOIN products p ON o.product_id = p.id \
                     INNER JOIN categories c ON p.category_id = c.id \
                     ORDER BY o.id ASC \
                     LIMIT ?",
                )
                .bind(limit)
                .fetch(&pool);

                let mut err = None;
                while let Some(res) = rows.next().await {
                    match res {
                        Ok(row) => {
                            let parse_res: Result<(), sqlx::Error> = (|| {
                                let order_id: i64 = row.try_get(0)?;
                                let user_email: &str = row.try_get(1)?;
                                let user_region: &str = row.try_get(2)?;
                                let category_slug: &str = row.try_get(3)?;
                                let product_sku: &str = row.try_get(4)?;
                                let product_name: &str = row.try_get(5)?;
                                let quantity: i32 = row.try_get(6)?;
                                let total_cents: i32 = row.try_get(7)?;
                                let status: &str = row.try_get(8)?;
                                let created_at: NaiveDateTime = row.try_get(9)?;
                                let created_at_str = format_utc(created_at.and_utc());
                                write_csv_row(
                                    &mut buf,
                                    order_id,
                                    user_email,
                                    user_region,
                                    category_slug,
                                    product_sku,
                                    product_name,
                                    quantity,
                                    total_cents,
                                    status,
                                    &created_at_str,
                                );
                                Ok(())
                            })();
                            if let Err(e) = parse_res {
                                err = Some(e);
                                break;
                            }
                            if buf.len() >= FLUSH_THRESHOLD && !flush_chunk(&tx, &mut buf).await {
                                return;
                            }
                        }
                        Err(e) => {
                            err = Some(e);
                            break;
                        }
                    }
                }
                err
            }
        };

        if let Some(e) = stream_err {
            let _ = tx.send(Err(std::io::Error::other(e.to_string()))).await;
            return;
        }

        let _ = flush_chunk(&tx, &mut buf).await;
    });

    let body_stream = stream::unfold(rx, |mut rx| async move {
        rx.recv().await.map(|item| (item, rx))
    });

    Response::builder()
        .status(StatusCode::OK)
        .header(header::CONTENT_TYPE, "text/csv; charset=utf-8")
        .header(
            header::CONTENT_DISPOSITION,
            "attachment; filename=\"orders.csv\"",
        )
        .header(header::CACHE_CONTROL, "private, no-store")
        .body(Body::from_bytes_stream(body_stream))
}
