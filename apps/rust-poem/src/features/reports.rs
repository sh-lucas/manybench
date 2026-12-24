use chrono::{DateTime, NaiveDateTime, Utc};
use poem::{
    handler,
    web::{Data, Json, Query},
};
use serde::Deserialize;
use sqlx::{Row, mysql::MySqlRow, postgres::PgRow, sqlite::SqliteRow};

use crate::{
    db::{AppState, DbPool},
    models::{
        AnalyticsCategoryItem, AnalyticsReportResponse, AppError, OrderReportItem,
        OrderReportResponse, TopProductItem, TopProductsResponse, format_utc,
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

fn item_from_sqlite(row: &SqliteRow) -> Result<OrderReportItem, sqlx::Error> {
    Ok(OrderReportItem {
        order_id: row.try_get("order_id")?,
        quantity: row.try_get("quantity")?,
        total_cents: row.try_get("total_cents")?,
        status: row.try_get("status")?,
        order_created_at: row.try_get("order_created_at")?,
        user_id: row.try_get("user_id")?,
        user_name: row.try_get("user_name")?,
        user_region: row.try_get("user_region")?,
        product_id: row.try_get("product_id")?,
        product_sku: row.try_get("product_sku")?,
        product_name: row.try_get("product_name")?,
        product_price_cents: row.try_get("product_price_cents")?,
        category_id: row.try_get("category_id")?,
        category_slug: row.try_get("category_slug")?,
        category_name: row.try_get("category_name")?,
    })
}

fn item_from_pg(row: &PgRow) -> Result<OrderReportItem, sqlx::Error> {
    let created_at: DateTime<Utc> = row.try_get("order_created_at")?;
    Ok(OrderReportItem {
        order_id: row.try_get("order_id")?,
        quantity: row.try_get("quantity")?,
        total_cents: row.try_get("total_cents")?,
        status: row.try_get("status")?,
        order_created_at: format_utc(created_at),
        user_id: row.try_get("user_id")?,
        user_name: row.try_get("user_name")?,
        user_region: row.try_get("user_region")?,
        product_id: row.try_get("product_id")?,
        product_sku: row.try_get("product_sku")?,
        product_name: row.try_get("product_name")?,
        product_price_cents: row.try_get("product_price_cents")?,
        category_id: row.try_get("category_id")?,
        category_slug: row.try_get("category_slug")?,
        category_name: row.try_get("category_name")?,
    })
}

fn item_from_mysql(row: &MySqlRow) -> Result<OrderReportItem, sqlx::Error> {
    let created_at: NaiveDateTime = row.try_get("order_created_at")?;
    Ok(OrderReportItem {
        order_id: row.try_get("order_id")?,
        quantity: row.try_get("quantity")?,
        total_cents: row.try_get("total_cents")?,
        status: row.try_get("status")?,
        order_created_at: format_utc(created_at.and_utc()),
        user_id: row.try_get("user_id")?,
        user_name: row.try_get("user_name")?,
        user_region: row.try_get("user_region")?,
        product_id: row.try_get("product_id")?,
        product_sku: row.try_get("product_sku")?,
        product_name: row.try_get("product_name")?,
        product_price_cents: row.try_get("product_price_cents")?,
        category_id: row.try_get("category_id")?,
        category_slug: row.try_get("category_slug")?,
        category_name: row.try_get("category_name")?,
    })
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

    let items: Vec<OrderReportItem> = match &state.db {
        DbPool::Sqlite { read, .. } => {
            let rows = sqlx::query(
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
                 WHERE u.region = ? \
                   AND c.slug = ? \
                   AND o.status = ? \
                 ORDER BY p.price_cents DESC, o.created_at DESC \
                 LIMIT ? OFFSET ?",
            )
            .bind(&region)
            .bind(&category_slug)
            .bind(&status)
            .bind(limit)
            .bind(offset)
            .fetch_all(read)
            .await?;
            rows.iter()
                .map(item_from_sqlite)
                .collect::<Result<Vec<_>, _>>()?
        }
        DbPool::Postgres(pool) => {
            let rows = sqlx::query(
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
                 WHERE u.region = $1 \
                   AND c.slug = $2 \
                   AND o.status = $3 \
                 ORDER BY p.price_cents DESC, o.created_at DESC \
                 LIMIT $4 OFFSET $5",
            )
            .bind(&region)
            .bind(&category_slug)
            .bind(&status)
            .bind(limit)
            .bind(offset)
            .fetch_all(pool)
            .await?;
            rows.iter()
                .map(item_from_pg)
                .collect::<Result<Vec<_>, _>>()?
        }
        DbPool::MySql(pool) => {
            let rows = sqlx::query(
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
                 WHERE u.region = ? \
                   AND c.slug = ? \
                   AND o.status = ? \
                 ORDER BY p.price_cents DESC, o.created_at DESC \
                 LIMIT ? OFFSET ?",
            )
            .bind(&region)
            .bind(&category_slug)
            .bind(&status)
            .bind(limit)
            .bind(offset)
            .fetch_all(pool)
            .await?;
            rows.iter()
                .map(item_from_mysql)
                .collect::<Result<Vec<_>, _>>()?
        }
    };

    let count = items.len();
    Ok(Json(OrderReportResponse {
        items,
        count,
        limit,
        offset,
    }))
}

fn analytics_from_row<R>(row: &R) -> Result<AnalyticsCategoryItem, sqlx::Error>
where
    R: Row,
    for<'a> &'a str: sqlx::ColumnIndex<R>,
    for<'a> i64: sqlx::Decode<'a, R::Database> + sqlx::Type<R::Database>,
    for<'a> String: sqlx::Decode<'a, R::Database> + sqlx::Type<R::Database>,
{
    Ok(AnalyticsCategoryItem {
        category_id: row.try_get("category_id")?,
        category_slug: row.try_get("category_slug")?,
        category_name: row.try_get("category_name")?,
        order_count: row.try_get("order_count")?,
        total_units: row.try_get("total_units")?,
        total_revenue_cents: row.try_get("total_revenue_cents")?,
        avg_order_cents: row.try_get("avg_order_cents")?,
        unique_buyers: row.try_get("unique_buyers")?,
    })
}

fn top_product_from_row<R>(row: &R) -> Result<TopProductItem, sqlx::Error>
where
    R: Row,
    for<'a> &'a str: sqlx::ColumnIndex<R>,
    for<'a> i64: sqlx::Decode<'a, R::Database> + sqlx::Type<R::Database>,
    for<'a> f64: sqlx::Decode<'a, R::Database> + sqlx::Type<R::Database>,
    for<'a> String: sqlx::Decode<'a, R::Database> + sqlx::Type<R::Database>,
{
    Ok(TopProductItem {
        product_id: row.try_get("product_id")?,
        product_sku: row.try_get("product_sku")?,
        product_name: row.try_get("product_name")?,
        category_id: row.try_get("category_id")?,
        category_slug: row.try_get("category_slug")?,
        order_count: row.try_get("order_count")?,
        total_units: row.try_get("total_units")?,
        total_revenue_cents: row.try_get("total_revenue_cents")?,
        category_rank: row.try_get("category_rank")?,
        category_share_pct: row.try_get("category_share_pct")?,
    })
}

#[handler]
pub async fn analytics_report(
    Data(state): Data<&AppState>,
    Query(query): Query<AnalyticsQuery>,
) -> Result<Json<AnalyticsReportResponse>, AppError> {
    let region = query.region.unwrap_or_else(|| "us-east".to_string());
    let status = query.status.unwrap_or_else(|| "confirmed".to_string());

    let categories: Vec<AnalyticsCategoryItem> = match &state.db {
        DbPool::Sqlite { read, .. } => {
            let rows = sqlx::query(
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
                 WHERE u.region = ? \
                   AND o.status = ? \
                 GROUP BY c.id, c.slug, c.name \
                 ORDER BY total_revenue_cents DESC, c.id ASC \
                 LIMIT 10",
            )
            .bind(&region)
            .bind(&status)
            .fetch_all(read)
            .await?;
            rows.iter()
                .map(analytics_from_row)
                .collect::<Result<Vec<_>, _>>()?
        }
        DbPool::Postgres(pool) => {
            let rows = sqlx::query(
                "SELECT \
                    c.id AS category_id, \
                    c.slug AS category_slug, \
                    c.name AS category_name, \
                    COUNT(*) AS order_count, \
                    SUM(o.quantity) AS total_units, \
                    SUM(o.total_cents) AS total_revenue_cents, \
                    CAST(ROUND(AVG(o.total_cents)) AS BIGINT) AS avg_order_cents, \
                    COUNT(DISTINCT o.user_id) AS unique_buyers \
                 FROM orders o \
                 INNER JOIN users u ON o.user_id = u.id \
                 INNER JOIN products p ON o.product_id = p.id \
                 INNER JOIN categories c ON p.category_id = c.id \
                 WHERE u.region = $1 \
                   AND o.status = $2 \
                 GROUP BY c.id, c.slug, c.name \
                 ORDER BY total_revenue_cents DESC, c.id ASC \
                 LIMIT 10",
            )
            .bind(&region)
            .bind(&status)
            .fetch_all(pool)
            .await?;
            rows.iter()
                .map(analytics_from_row)
                .collect::<Result<Vec<_>, _>>()?
        }
        DbPool::MySql(pool) => {
            let rows = sqlx::query(
                "SELECT \
                    c.id AS category_id, \
                    c.slug AS category_slug, \
                    c.name AS category_name, \
                    CAST(COUNT(*) AS SIGNED) AS order_count, \
                    CAST(SUM(o.quantity) AS SIGNED) AS total_units, \
                    CAST(SUM(o.total_cents) AS SIGNED) AS total_revenue_cents, \
                    CAST(ROUND(AVG(o.total_cents)) AS SIGNED) AS avg_order_cents, \
                    CAST(COUNT(DISTINCT o.user_id) AS SIGNED) AS unique_buyers \
                 FROM orders o \
                 INNER JOIN users u ON o.user_id = u.id \
                 INNER JOIN products p ON o.product_id = p.id \
                 INNER JOIN categories c ON p.category_id = c.id \
                 WHERE u.region = ? \
                   AND o.status = ? \
                 GROUP BY c.id, c.slug, c.name \
                 ORDER BY total_revenue_cents DESC, c.id ASC \
                 LIMIT 10",
            )
            .bind(&region)
            .bind(&status)
            .fetch_all(pool)
            .await?;
            rows.iter()
                .map(analytics_from_row)
                .collect::<Result<Vec<_>, _>>()?
        }
    };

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

    let items: Vec<TopProductItem> = match &state.db {
        DbPool::Sqlite { read, .. } => {
            let rows = sqlx::query(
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
                    WHERE u.tier = ? \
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
                 LIMIT ?",
            )
            .bind(&tier)
            .bind(limit)
            .fetch_all(read)
            .await?;
            rows.iter()
                .map(top_product_from_row)
                .collect::<Result<Vec<_>, _>>()?
        }
        DbPool::Postgres(pool) => {
            let rows = sqlx::query(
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
                    WHERE u.tier = $1 \
                      AND o.status IN ('confirmed', 'shipped') \
                    GROUP BY p.id, p.sku, p.name, c.id, c.slug \
                 ), \
                 ranked AS ( \
                    SELECT \
                        product_id, product_sku, product_name, category_id, category_slug, \
                        order_count, total_units, total_revenue_cents, \
                        RANK() OVER (PARTITION BY category_id ORDER BY total_revenue_cents DESC, product_id ASC) AS category_rank, \
                        ROUND((total_revenue_cents * 100.0 / SUM(total_revenue_cents) OVER (PARTITION BY category_id))::numeric, 2)::float8 AS category_share_pct \
                    FROM product_sales \
                 ) \
                 SELECT * FROM ranked \
                 ORDER BY total_revenue_cents DESC, product_id ASC \
                 LIMIT $2",
            )
            .bind(&tier)
            .bind(limit)
            .fetch_all(pool)
            .await?;
            rows.iter()
                .map(top_product_from_row)
                .collect::<Result<Vec<_>, _>>()?
        }
        DbPool::MySql(pool) => {
            let rows = sqlx::query(
                "WITH product_sales AS ( \
                    SELECT \
                        p.id AS product_id, \
                        p.sku AS product_sku, \
                        p.name AS product_name, \
                        c.id AS category_id, \
                        c.slug AS category_slug, \
                        CAST(COUNT(*) AS SIGNED) AS order_count, \
                        CAST(SUM(o.quantity) AS SIGNED) AS total_units, \
                        CAST(SUM(o.total_cents) AS SIGNED) AS total_revenue_cents \
                    FROM orders o \
                    INNER JOIN users u ON o.user_id = u.id \
                    INNER JOIN products p ON o.product_id = p.id \
                    INNER JOIN categories c ON p.category_id = c.id \
                    WHERE u.tier = ? \
                      AND o.status IN ('confirmed', 'shipped') \
                    GROUP BY p.id, p.sku, p.name, c.id, c.slug \
                 ), \
                 ranked AS ( \
                    SELECT \
                        product_id, product_sku, product_name, category_id, category_slug, \
                        order_count, total_units, total_revenue_cents, \
                        CAST(RANK() OVER (PARTITION BY category_id ORDER BY total_revenue_cents DESC, product_id ASC) AS SIGNED) AS category_rank, \
                        CAST(ROUND(total_revenue_cents * 100.0 / SUM(total_revenue_cents) OVER (PARTITION BY category_id), 2) AS DOUBLE) AS category_share_pct \
                    FROM product_sales \
                 ) \
                 SELECT * FROM ranked \
                 ORDER BY total_revenue_cents DESC, product_id ASC \
                 LIMIT ?",
            )
            .bind(&tier)
            .bind(limit)
            .fetch_all(pool)
            .await?;
            rows.iter()
                .map(top_product_from_row)
                .collect::<Result<Vec<_>, _>>()?
        }
    };

    let count = items.len();
    Ok(Json(TopProductsResponse {
        tier,
        limit,
        items,
        count,
    }))
}
