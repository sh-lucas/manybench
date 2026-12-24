use chrono::{DateTime, NaiveDateTime, Utc};
use poem::{
    Response, handler,
    http::StatusCode,
    web::{Data, Json, Path, Query},
};
use serde::Deserialize;
use sqlx::{Row, mysql::MySqlRow, postgres::PgRow, sqlite::SqliteRow};

use crate::{
    db::{AppState, DbPool},
    models::{
        AppError, CreateProductRequest, Product, ProductListResponse, ProductSearchResponse,
        UpdateProductRequest, format_utc, now_rfc3339,
    },
};

#[derive(Debug, Deserialize)]
pub struct ListQuery {
    pub limit: Option<i64>,
    pub offset: Option<i64>,
}

#[derive(Debug, Deserialize)]
pub struct SearchQuery {
    pub q: Option<String>,
    pub limit: Option<i64>,
}

fn product_from_sqlite(row: &SqliteRow) -> Result<Product, sqlx::Error> {
    Ok(Product {
        id: row.try_get("id")?,
        category_id: row.try_get("category_id")?,
        sku: row.try_get("sku")?,
        name: row.try_get("name")?,
        description: row.try_get("description")?,
        price_cents: row.try_get("price_cents")?,
        stock: row.try_get("stock")?,
        status: row.try_get("status")?,
        created_at: row.try_get("created_at")?,
    })
}

fn product_from_pg(row: &PgRow) -> Result<Product, sqlx::Error> {
    let created_at: DateTime<Utc> = row.try_get("created_at")?;
    Ok(Product {
        id: row.try_get("id")?,
        category_id: row.try_get("category_id")?,
        sku: row.try_get("sku")?,
        name: row.try_get("name")?,
        description: row.try_get("description")?,
        price_cents: row.try_get("price_cents")?,
        stock: row.try_get("stock")?,
        status: row.try_get("status")?,
        created_at: format_utc(created_at),
    })
}

fn product_from_mysql(row: &MySqlRow) -> Result<Product, sqlx::Error> {
    let created_at: NaiveDateTime = row.try_get("created_at")?;
    Ok(Product {
        id: row.try_get("id")?,
        category_id: row.try_get("category_id")?,
        sku: row.try_get("sku")?,
        name: row.try_get("name")?,
        description: row.try_get("description")?,
        price_cents: row.try_get("price_cents")?,
        stock: row.try_get("stock")?,
        status: row.try_get("status")?,
        created_at: format_utc(created_at.and_utc()),
    })
}

fn sanitize_fts5_query(raw: &str) -> String {
    raw.split(|c: char| !c.is_alphanumeric())
        .filter(|tok| !tok.is_empty())
        .map(|tok| format!("\"{tok}\""))
        .collect::<Vec<_>>()
        .join(" ")
}

#[handler]
pub async fn get_product(
    Data(state): Data<&AppState>,
    Path(id): Path<i64>,
) -> Result<Json<Product>, AppError> {
    let product = match &state.db {
        DbPool::Sqlite { read, .. } => {
            let row = sqlx::query(
                "SELECT id, category_id, sku, name, description, price_cents, stock, status, created_at \
                 FROM products WHERE id = ?",
            )
            .bind(id)
            .fetch_optional(read)
            .await?
            .ok_or_else(|| AppError::NotFound("product not found".to_string()))?;
            product_from_sqlite(&row)?
        }
        DbPool::Postgres(pool) => {
            let row = sqlx::query(
                "SELECT id, category_id, sku, name, description, price_cents, stock, status, created_at \
                 FROM products WHERE id = $1",
            )
            .bind(id)
            .fetch_optional(pool)
            .await?
            .ok_or_else(|| AppError::NotFound("product not found".to_string()))?;
            product_from_pg(&row)?
        }
        DbPool::MySql(pool) => {
            let row = sqlx::query(
                "SELECT id, category_id, sku, name, description, price_cents, stock, status, created_at \
                 FROM products WHERE id = ?",
            )
            .bind(id)
            .fetch_optional(pool)
            .await?
            .ok_or_else(|| AppError::NotFound("product not found".to_string()))?;
            product_from_mysql(&row)?
        }
    };

    Ok(Json(product))
}

#[handler]
pub async fn list_products(
    Data(state): Data<&AppState>,
    Query(query): Query<ListQuery>,
) -> Result<Json<ProductListResponse>, AppError> {
    let limit = query.limit.unwrap_or(20).clamp(1, 100);
    let offset = query.offset.unwrap_or(0).max(0);

    let items: Vec<Product> = match &state.db {
        DbPool::Sqlite { read, .. } => {
            let rows = sqlx::query(
                "SELECT id, category_id, sku, name, description, price_cents, stock, status, created_at \
                 FROM products ORDER BY id ASC LIMIT ? OFFSET ?",
            )
            .bind(limit)
            .bind(offset)
            .fetch_all(read)
            .await?;
            rows.iter()
                .map(product_from_sqlite)
                .collect::<Result<Vec<_>, _>>()?
        }
        DbPool::Postgres(pool) => {
            let rows = sqlx::query(
                "SELECT id, category_id, sku, name, description, price_cents, stock, status, created_at \
                 FROM products ORDER BY id ASC LIMIT $1 OFFSET $2",
            )
            .bind(limit)
            .bind(offset)
            .fetch_all(pool)
            .await?;
            rows.iter()
                .map(product_from_pg)
                .collect::<Result<Vec<_>, _>>()?
        }
        DbPool::MySql(pool) => {
            let rows = sqlx::query(
                "SELECT id, category_id, sku, name, description, price_cents, stock, status, created_at \
                 FROM products ORDER BY id ASC LIMIT ? OFFSET ?",
            )
            .bind(limit)
            .bind(offset)
            .fetch_all(pool)
            .await?;
            rows.iter()
                .map(product_from_mysql)
                .collect::<Result<Vec<_>, _>>()?
        }
    };

    Ok(Json(ProductListResponse {
        items,
        limit,
        offset,
    }))
}

#[handler]
pub async fn search_products(
    Data(state): Data<&AppState>,
    Query(query): Query<SearchQuery>,
) -> Result<Json<ProductSearchResponse>, AppError> {
    let raw_q = query.q.unwrap_or_default();
    let trimmed = raw_q.trim().to_string();
    if trimmed.is_empty() {
        return Err(AppError::BadRequest("query parameter 'q' is required".to_string()));
    }
    let limit = query.limit.unwrap_or(20).clamp(1, 100);

    let items: Vec<Product> = match &state.db {
        DbPool::Sqlite { read, .. } => {
            let fts_query = sanitize_fts5_query(&trimmed);
            if fts_query.is_empty() {
                return Ok(Json(ProductSearchResponse {
                    items: Vec::new(),
                    query: trimmed,
                    count: 0,
                }));
            }
            let rows = sqlx::query(
                "SELECT p.id, p.category_id, p.sku, p.name, p.description, p.price_cents, p.stock, p.status, p.created_at \
                 FROM products_fts f \
                 JOIN products p ON p.id = f.rowid \
                 WHERE products_fts MATCH ? \
                 ORDER BY bm25(products_fts) \
                 LIMIT ?",
            )
            .bind(&fts_query)
            .bind(limit)
            .fetch_all(read)
            .await?;
            rows.iter()
                .map(product_from_sqlite)
                .collect::<Result<Vec<_>, _>>()?
        }
        DbPool::Postgres(pool) => {
            let rows = sqlx::query(
                "SELECT id, category_id, sku, name, description, price_cents, stock, status, created_at \
                 FROM products, plainto_tsquery('english', $1) AS q \
                 WHERE search_tsv @@ q \
                 ORDER BY ts_rank(search_tsv, q) DESC \
                 LIMIT $2",
            )
            .bind(&trimmed)
            .bind(limit)
            .fetch_all(pool)
            .await?;
            rows.iter()
                .map(product_from_pg)
                .collect::<Result<Vec<_>, _>>()?
        }
        DbPool::MySql(pool) => {
            let rows = sqlx::query(
                "SELECT id, category_id, sku, name, description, price_cents, stock, status, created_at \
                 FROM products \
                 WHERE MATCH(name, description) AGAINST(? IN NATURAL LANGUAGE MODE) \
                 LIMIT ?",
            )
            .bind(&trimmed)
            .bind(limit)
            .fetch_all(pool)
            .await?;
            rows.iter()
                .map(product_from_mysql)
                .collect::<Result<Vec<_>, _>>()?
        }
    };

    let count = items.len();
    Ok(Json(ProductSearchResponse {
        items,
        query: trimmed,
        count,
    }))
}

#[handler]
pub async fn create_product(
    Data(state): Data<&AppState>,
    Json(req): Json<CreateProductRequest>,
) -> Result<(StatusCode, Json<Product>), AppError> {
    let product = match &state.db {
        DbPool::Sqlite {
            batcher: Some(batcher),
            ..
        } => batcher.create_product(req).await?,
        DbPool::Sqlite { write, .. } => {
            let created_at = now_rfc3339();
            let res = sqlx::query(
                "INSERT INTO products (category_id, sku, name, description, price_cents, stock, status, created_at) \
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
            )
            .bind(req.category_id)
            .bind(&req.sku)
            .bind(&req.name)
            .bind(&req.description)
            .bind(req.price_cents)
            .bind(req.stock)
            .bind(&req.status)
            .bind(&created_at)
            .execute(write)
            .await?;

            Product {
                id: res.last_insert_rowid(),
                category_id: req.category_id,
                sku: req.sku,
                name: req.name,
                description: req.description,
                price_cents: req.price_cents,
                stock: req.stock,
                status: req.status,
                created_at,
            }
        }
        DbPool::Postgres(pool) => {
            let row = sqlx::query(
                "INSERT INTO products (category_id, sku, name, description, price_cents, stock, status, created_at) \
                 VALUES ($1, $2, $3, $4, $5, $6, $7, NOW()) \
                 RETURNING id, category_id, sku, name, description, price_cents, stock, status, created_at",
            )
            .bind(req.category_id)
            .bind(&req.sku)
            .bind(&req.name)
            .bind(&req.description)
            .bind(req.price_cents)
            .bind(req.stock)
            .bind(&req.status)
            .fetch_one(pool)
            .await?;
            product_from_pg(&row)?
        }
        DbPool::MySql(pool) => {
            let now = Utc::now();
            let res = sqlx::query(
                "INSERT INTO products (category_id, sku, name, description, price_cents, stock, status, created_at) \
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
            )
            .bind(req.category_id)
            .bind(&req.sku)
            .bind(&req.name)
            .bind(&req.description)
            .bind(req.price_cents)
            .bind(req.stock)
            .bind(&req.status)
            .bind(now.naive_utc())
            .execute(pool)
            .await?;

            Product {
                id: res.last_insert_id() as i64,
                category_id: req.category_id,
                sku: req.sku,
                name: req.name,
                description: req.description,
                price_cents: req.price_cents,
                stock: req.stock,
                status: req.status,
                created_at: format_utc(now),
            }
        }
    };

    Ok((StatusCode::CREATED, Json(product)))
}

#[handler]
pub async fn update_product(
    Data(state): Data<&AppState>,
    Path(id): Path<i64>,
    Json(req): Json<UpdateProductRequest>,
) -> Result<Json<Product>, AppError> {
    let product = match &state.db {
        DbPool::Sqlite {
            batcher: Some(batcher),
            ..
        } => batcher.update_product(id, req).await?,
        DbPool::Sqlite { write, .. } => {
            let row = sqlx::query(
                "UPDATE products SET name = ?, description = ?, price_cents = ?, stock = ?, status = ? \
                 WHERE id = ? \
                 RETURNING id, category_id, sku, name, description, price_cents, stock, status, created_at",
            )
            .bind(&req.name)
            .bind(&req.description)
            .bind(req.price_cents)
            .bind(req.stock)
            .bind(&req.status)
            .bind(id)
            .fetch_optional(write)
            .await?
            .ok_or_else(|| AppError::NotFound("product not found".to_string()))?;
            product_from_sqlite(&row)?
        }
        DbPool::Postgres(pool) => {
            let row = sqlx::query(
                "UPDATE products SET name = $1, description = $2, price_cents = $3, stock = $4, status = $5 \
                 WHERE id = $6 \
                 RETURNING id, category_id, sku, name, description, price_cents, stock, status, created_at",
            )
            .bind(&req.name)
            .bind(&req.description)
            .bind(req.price_cents)
            .bind(req.stock)
            .bind(&req.status)
            .bind(id)
            .fetch_optional(pool)
            .await?
            .ok_or_else(|| AppError::NotFound("product not found".to_string()))?;
            product_from_pg(&row)?
        }
        DbPool::MySql(pool) => {
            let mut conn = pool.acquire().await?;
            sqlx::query(
                "UPDATE products SET name = ?, description = ?, price_cents = ?, stock = ?, status = ? \
                 WHERE id = ?",
            )
            .bind(&req.name)
            .bind(&req.description)
            .bind(req.price_cents)
            .bind(req.stock)
            .bind(&req.status)
            .bind(id)
            .execute(&mut *conn)
            .await?;

            let row = sqlx::query(
                "SELECT id, category_id, sku, name, description, price_cents, stock, status, created_at \
                 FROM products WHERE id = ?",
            )
            .bind(id)
            .fetch_optional(&mut *conn)
            .await?
            .ok_or_else(|| AppError::NotFound("product not found".to_string()))?;
            product_from_mysql(&row)?
        }
    };

    Ok(Json(product))
}

#[handler]
pub async fn delete_product(
    Data(state): Data<&AppState>,
    Path(id): Path<i64>,
) -> Result<Response, AppError> {
    if let DbPool::Sqlite {
        batcher: Some(batcher),
        ..
    } = &state.db
    {
        batcher.delete_product(id).await?;
        return Ok(Response::builder().status(StatusCode::NO_CONTENT).finish());
    }
    let affected = match &state.db {
        DbPool::Sqlite { write, .. } => {
            sqlx::query("DELETE FROM products WHERE id = ?")
                .bind(id)
                .execute(write)
                .await?
                .rows_affected()
        }
        DbPool::Postgres(pool) => {
            sqlx::query("DELETE FROM products WHERE id = $1")
                .bind(id)
                .execute(pool)
                .await?
                .rows_affected()
        }
        DbPool::MySql(pool) => {
            sqlx::query("DELETE FROM products WHERE id = ?")
                .bind(id)
                .execute(pool)
                .await?
                .rows_affected()
        }
    };

    if affected == 0 {
        return Err(AppError::NotFound("product not found".to_string()));
    }

    Ok(Response::builder().status(StatusCode::NO_CONTENT).finish())
}
