use std::fmt::Write as _;

use bytes::Bytes;
use futures::stream;
use poem::{
    Body, Response, handler,
    http::{StatusCode, header},
    web::{Data, Query},
};
use rusqlite::params;
use serde::Deserialize;
use tokio::sync::mpsc;

use crate::db::AppState;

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

#[handler]
pub async fn export_orders_csv(
    Data(state): Data<&AppState>,
    Query(query): Query<ExportQuery>,
) -> Response {
    let limit = query.limit.unwrap_or(50_000).clamp(1, 100_000);
    let read_pool = state.db.read.clone();

    let (tx, rx) = mpsc::channel::<Result<Bytes, std::io::Error>>(16);

    tokio::spawn(async move {
        let mut leased = match read_pool.acquire().await {
            Ok(c) => c,
            Err(e) => {
                let _ = tx.send(Err(std::io::Error::other(e.to_string()))).await;
                return;
            }
        };

        let _ = tokio::task::spawn_blocking(move || {
            let conn = leased.conn_mut();
            let mut buf = String::with_capacity(FLUSH_THRESHOLD + 2048);
            buf.push_str(CSV_HEADER);

            let run = (|| -> Result<(), rusqlite::Error> {
                let mut stmt = conn.prepare_cached(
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
                     LIMIT ?1",
                )?;
                let mut rows = stmt.query(params![limit])?;
                while let Some(row) = rows.next()? {
                    let order_id: i64 = row.get(0)?;
                    let user_email = row.get_ref(1)?.as_str()?;
                    let user_region = row.get_ref(2)?.as_str()?;
                    let category_slug = row.get_ref(3)?.as_str()?;
                    let product_sku = row.get_ref(4)?.as_str()?;
                    let product_name = row.get_ref(5)?.as_str()?;
                    let quantity: i32 = row.get(6)?;
                    let total_cents: i32 = row.get(7)?;
                    let status = row.get_ref(8)?.as_str()?;
                    let created_at = row.get_ref(9)?.as_str()?;

                    let _ = write!(buf, "{order_id},");
                    push_csv_field(&mut buf, user_email);
                    buf.push(',');
                    push_csv_field(&mut buf, user_region);
                    buf.push(',');
                    push_csv_field(&mut buf, category_slug);
                    buf.push(',');
                    push_csv_field(&mut buf, product_sku);
                    buf.push(',');
                    push_csv_field(&mut buf, product_name);
                    let _ = write!(buf, ",{quantity},{total_cents},");
                    push_csv_field(&mut buf, status);
                    buf.push(',');
                    push_csv_field(&mut buf, created_at);
                    buf.push('\n');

                    if buf.len() >= FLUSH_THRESHOLD {
                        let chunk = Bytes::copy_from_slice(buf.as_bytes());
                        buf.clear();
                        if tx.blocking_send(Ok(chunk)).is_err() {
                            return Ok(());
                        }
                    }
                }
                Ok(())
            })();

            match run {
                Ok(()) => {
                    if !buf.is_empty() {
                        let chunk = Bytes::copy_from_slice(buf.as_bytes());
                        let _ = tx.blocking_send(Ok(chunk));
                    }
                }
                Err(e) => {
                    let _ = tx.blocking_send(Err(std::io::Error::other(e.to_string())));
                }
            }
        })
        .await;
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
