use poem::{
    handler,
    web::{Data, Json, Query},
};
use rusqlite::params;
use serde::Deserialize;

use crate::{
    db::AppState,
    models::{
        AnalyticsCategoryItem, AnalyticsReportResponse, AppError, OrderReportItem,
        OrderReportResponse, TopProductItem, TopProductsResponse,
    },
};

#[derive(Debug, Deserialize)]
pub struct ReportQuery {
    pub region: Option<String>,
    pub category_slug: Option<String>,
    pub status: Option<String>,
    pub limit: Option<i64>,
    pub offset: Option<i64>,
}

#[derive(Debug, Deserialize)]
pub struct AnalyticsQuery {
    pub region: Option<String>,
    pub status: Option<String>,
}

#[derive(Debug, Deserialize)]
pub struct TopProductsQuery {
    pub tier: Option<String>,
    pub limit: Option<i64>,
}

#[handler]
pub async fn orders_report(
    Data(state): Data<&AppState>,
    Query(query): Query<ReportQuery>,
) -> Result<Json<OrderReportResponse>, AppError> {
    let region = query.region.unwrap_or_else(|| "us-east".to_string());
    let category_slug = query
        .category_slug
        .unwrap_or_else(|| "electronics".to_string());
    let status = query.status.unwrap_or_else(|| "confirmed".to_string());
    let limit = query.limit.unwrap_or(50).clamp(1, 200);
    let offset = query.offset.unwrap_or(0).max(0);

    let items = state
        .db
        .read
        .with_conn(move |conn| {
            let mut stmt = conn.prepare_cached(
                "SELECT \
                    o.id AS order_id, \
                    o.quantity, \
                    o.total_cents, \
                    o.status, \
                    o.created_at AS order_created_at, \
                    u.id AS user_id, \
                    u.name AS user_name, \
                    u.region AS user_region, \
                    p.id AS product_id, \
                    p.sku AS product_sku, \
                    p.name AS product_name, \
                    p.price_cents AS product_price_cents, \
                    c.id AS category_id, \
                    c.slug AS category_slug, \
                    c.name AS category_name \
                 FROM orders o \
                 INNER JOIN users u ON o.user_id = u.id \
                 INNER JOIN products p ON o.product_id = p.id \
                 INNER JOIN categories c ON p.category_id = c.id \
                 WHERE u.region = ?1 \
                   AND c.slug = ?2 \
                   AND o.status = ?3 \
                 ORDER BY p.price_cents DESC, o.created_at DESC \
                 LIMIT ?4 OFFSET ?5",
            )?;
            let rows = stmt.query_map(
                params![&region, &category_slug, &status, limit, offset],
                |row| {
                    Ok(OrderReportItem {
                        order_id: row.get(0)?,
                        quantity: row.get(1)?,
                        total_cents: row.get(2)?,
                        status: row.get(3)?,
                        order_created_at: row.get(4)?,
                        user_id: row.get(5)?,
                        user_name: row.get(6)?,
                        user_region: row.get(7)?,
                        product_id: row.get(8)?,
                        product_sku: row.get(9)?,
                        product_name: row.get(10)?,
                        product_price_cents: row.get(11)?,
                        category_id: row.get(12)?,
                        category_slug: row.get(13)?,
                        category_name: row.get(14)?,
                    })
                },
            )?;
            let mut out = Vec::with_capacity(limit as usize);
            for r in rows {
                out.push(r?);
            }
            Ok(out)
        })
        .await?;

    let count = items.len();
    Ok(Json(OrderReportResponse {
        items,
        count,
        limit,
        offset,
    }))
}

#[handler]
pub async fn analytics_report(
    Data(state): Data<&AppState>,
    Query(query): Query<AnalyticsQuery>,
) -> Result<Json<AnalyticsReportResponse>, AppError> {
    let region = query.region.unwrap_or_else(|| "us-east".to_string());
    let status = query.status.unwrap_or_else(|| "confirmed".to_string());
    let reg_q = region.clone();
    let st_q = status.clone();

    let categories = state
        .db
        .read
        .with_conn(move |conn| {
            let mut stmt = conn.prepare_cached(
                "SELECT \
                    c.id AS category_id, \
                    c.slug AS category_slug, \
                    c.name AS category_name, \
                    COUNT(*) AS order_count, \
                    SUM(o.quantity) AS total_units, \
                    SUM(o.total_cents) AS total_revenue_cents, \
                    CAST(ROUND(AVG(o.total_cents)) AS INTEGER) AS avg_order_cents, \
                    COUNT(DISTINCT o.user_id) AS unique_buyers \
                 FROM orders o \
                 INNER JOIN users u ON o.user_id = u.id \
                 INNER JOIN products p ON o.product_id = p.id \
                 INNER JOIN categories c ON p.category_id = c.id \
                 WHERE u.region = ?1 \
                   AND o.status = ?2 \
                 GROUP BY c.id, c.slug, c.name \
                 ORDER BY total_revenue_cents DESC, c.id ASC \
                 LIMIT 10",
            )?;
            let rows = stmt.query_map(params![&reg_q, &st_q], |row| {
                Ok(AnalyticsCategoryItem {
                    category_id: row.get(0)?,
                    category_slug: row.get(1)?,
                    category_name: row.get(2)?,
                    order_count: row.get(3)?,
                    total_units: row.get(4)?,
                    total_revenue_cents: row.get(5)?,
                    avg_order_cents: row.get(6)?,
                    unique_buyers: row.get(7)?,
                })
            })?;
            let mut out = Vec::with_capacity(10);
            for r in rows {
                out.push(r?);
            }
            Ok(out)
        })
        .await?;

    let count = categories.len();
    Ok(Json(AnalyticsReportResponse {
        region,
        status,
        categories,
        count,
    }))
}

#[handler]
pub async fn top_products(
    Data(state): Data<&AppState>,
    Query(query): Query<TopProductsQuery>,
) -> Result<Json<TopProductsResponse>, AppError> {
    let tier = query.tier.unwrap_or_else(|| "enterprise".to_string());
    let limit = query.limit.unwrap_or(20).clamp(1, 100);
    let tier_q = tier.clone();

    let items = state
        .db
        .read
        .with_conn(move |conn| {
            let mut stmt = conn.prepare_cached(
                "WITH product_sales AS ( \
                    SELECT \
                        p.id AS product_id, \
                        p.sku AS product_sku, \
                        p.name AS product_name, \
                        c.id AS category_id, \
                        c.slug AS category_slug, \
                        COUNT(*) AS order_count, \
                        SUM(o.quantity) AS total_units, \
                        SUM(o.total_cents) AS total_revenue_cents \
                    FROM orders o \
                    INNER JOIN users u ON o.user_id = u.id \
                    INNER JOIN products p ON o.product_id = p.id \
                    INNER JOIN categories c ON p.category_id = c.id \
                    WHERE u.tier = ?1 \
                      AND o.status IN ('confirmed', 'shipped') \
                    GROUP BY p.id, p.sku, p.name, c.id, c.slug \
                 ), \
                 ranked AS ( \
                    SELECT \
                        product_id, product_sku, product_name, category_id, category_slug, \
                        order_count, total_units, total_revenue_cents, \
                        RANK() OVER (PARTITION BY category_id ORDER BY total_revenue_cents DESC, product_id ASC) AS category_rank, \
                        ROUND(total_revenue_cents * 100.0 / SUM(total_revenue_cents) OVER (PARTITION BY category_id), 2) AS category_share_pct \
                    FROM product_sales \
                 ) \
                 SELECT * FROM ranked \
                 ORDER BY total_revenue_cents DESC, product_id ASC \
                 LIMIT ?2",
            )?;
            let rows = stmt.query_map(params![&tier_q, limit], |row| {
                Ok(TopProductItem {
                    product_id: row.get(0)?,
                    product_sku: row.get(1)?,
                    product_name: row.get(2)?,
                    category_id: row.get(3)?,
                    category_slug: row.get(4)?,
                    order_count: row.get(5)?,
                    total_units: row.get(6)?,
                    total_revenue_cents: row.get(7)?,
                    category_rank: row.get(8)?,
                    category_share_pct: row.get(9)?,
                })
            })?;
            let mut out = Vec::with_capacity(limit as usize);
            for r in rows {
                out.push(r?);
            }
            Ok(out)
        })
        .await?;

    let count = items.len();
    Ok(Json(TopProductsResponse {
        tier,
        limit,
        items,
        count,
    }))
}
