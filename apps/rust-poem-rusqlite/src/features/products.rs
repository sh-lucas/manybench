use poem::{
    Response, handler,
    http::StatusCode,
    web::{Data, Json, Path, Query},
};
use rusqlite::{OptionalExtension, Row, params};
use serde::Deserialize;

use crate::{
    batcher::{run_create_product, run_delete_product, run_update_product},
    db::AppState,
    models::{
        AppError, CreateProductRequest, Product, ProductListResponse, ProductSearchResponse,
        UpdateProductRequest,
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

fn product_from_row(row: &Row<'_>) -> rusqlite::Result<Product> {
    Ok(Product {
        id: row.get(0)?,
        category_id: row.get(1)?,
        sku: row.get(2)?,
        name: row.get(3)?,
        description: row.get(4)?,
        price_cents: row.get(5)?,
        stock: row.get(6)?,
        status: row.get(7)?,
        created_at: row.get(8)?,
    })
}

fn sanitize_fts5_query(raw: &str) -> String {
    raw.split(|c: char| !c.is_alphanumeric())
        .filter(|tok| !tok.is_empty())
        .map(|tok| format!("\"{}\"", tok.replace('"', "\"\"")))
        .collect::<Vec<_>>()
        .join(" ")
}

#[handler]
pub async fn get_product(
    Data(state): Data<&AppState>,
    Path(id): Path<i64>,
) -> Result<Json<Product>, AppError> {
    let product = state
        .db
        .read
        .with_conn(move |conn| {
            let mut stmt = conn.prepare_cached(
                "SELECT id, category_id, sku, name, description, price_cents, stock, status, created_at \
                 FROM products WHERE id = ?1",
            )?;
            stmt.query_row(params![id], product_from_row)
                .optional()?
                .ok_or_else(|| AppError::NotFound("product not found".to_string()))
        })
        .await?;
    Ok(Json(product))
}

#[handler]
pub async fn list_products(
    Data(state): Data<&AppState>,
    Query(query): Query<ListQuery>,
) -> Result<Json<ProductListResponse>, AppError> {
    let limit = query.limit.unwrap_or(20).clamp(1, 100);
    let offset = query.offset.unwrap_or(0).max(0);

    let items = state
        .db
        .read
        .with_conn(move |conn| {
            let mut stmt = conn.prepare_cached(
                "SELECT id, category_id, sku, name, description, price_cents, stock, status, created_at \
                 FROM products ORDER BY id ASC LIMIT ?1 OFFSET ?2",
            )?;
            let rows = stmt.query_map(params![limit, offset], product_from_row)?;
            let mut out = Vec::with_capacity(limit as usize);
            for r in rows {
                out.push(r?);
            }
            Ok(out)
        })
        .await?;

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
        return Err(AppError::BadRequest(
            "query parameter 'q' is required".to_string(),
        ));
    }
    let limit = query.limit.unwrap_or(20).clamp(1, 100);
    let fts_query = sanitize_fts5_query(&trimmed);
    if fts_query.is_empty() {
        return Ok(Json(ProductSearchResponse {
            items: Vec::new(),
            query: trimmed,
            count: 0,
        }));
    }

    let items = state
        .db
        .read
        .with_conn(move |conn| {
            let mut stmt = conn.prepare_cached(
                "SELECT p.id, p.category_id, p.sku, p.name, p.description, p.price_cents, p.stock, p.status, p.created_at \
                 FROM products_fts f \
                 JOIN products p ON p.id = f.rowid \
                 WHERE products_fts MATCH ?1 \
                 ORDER BY bm25(products_fts) \
                 LIMIT ?2",
            )?;
            let rows = stmt.query_map(params![&fts_query, limit], product_from_row)?;
            let mut out = Vec::with_capacity(limit as usize);
            for r in rows {
                out.push(r?);
            }
            Ok(out)
        })
        .await?;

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
    let product = if let Some(batcher) = &state.db.batcher {
        batcher.create_product(req).await?
    } else {
        state
            .db
            .write
            .with_conn(move |conn| run_create_product(conn, req))
            .await?
    };
    Ok((StatusCode::CREATED, Json(product)))
}

#[handler]
pub async fn update_product(
    Data(state): Data<&AppState>,
    Path(id): Path<i64>,
    Json(req): Json<UpdateProductRequest>,
) -> Result<Json<Product>, AppError> {
    let product = if let Some(batcher) = &state.db.batcher {
        batcher.update_product(id, req).await?
    } else {
        state
            .db
            .write
            .with_conn(move |conn| run_update_product(conn, id, req))
            .await?
    };
    Ok(Json(product))
}

#[handler]
pub async fn delete_product(
    Data(state): Data<&AppState>,
    Path(id): Path<i64>,
) -> Result<Response, AppError> {
    if let Some(batcher) = &state.db.batcher {
        batcher.delete_product(id).await?;
    } else {
        state
            .db
            .write
            .with_conn(move |conn| run_delete_product(conn, id))
            .await?;
    }
    Ok(Response::builder().status(StatusCode::NO_CONTENT).finish())
}
