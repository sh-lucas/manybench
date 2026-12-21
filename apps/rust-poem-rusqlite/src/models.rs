use chrono::{SecondsFormat, Utc};
use poem::{
    Response,
    error::ResponseError,
    http::{StatusCode, header},
};
use rusqlite::ErrorCode;
use serde::{Deserialize, Serialize};
use std::fmt;

pub fn now_rfc3339() -> String {
    Utc::now().to_rfc3339_opts(SecondsFormat::Millis, true)
}

#[derive(Debug, Clone, Serialize)]
pub struct HealthResponse {
    pub status: &'static str,
    pub stack: &'static str,
    pub db: &'static str,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Product {
    pub id: i64,
    pub category_id: i64,
    pub sku: String,
    pub name: String,
    pub description: String,
    pub price_cents: i32,
    pub stock: i32,
    pub status: String,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct ProductListResponse {
    pub items: Vec<Product>,
    pub limit: i64,
    pub offset: i64,
}

#[derive(Debug, Clone, Serialize)]
pub struct ProductSearchResponse {
    pub items: Vec<Product>,
    pub query: String,
    pub count: usize,
}

fn default_status() -> String {
    "active".to_string()
}

#[derive(Debug, Clone, Deserialize)]
pub struct CreateProductRequest {
    pub category_id: i64,
    pub sku: String,
    pub name: String,
    pub description: String,
    pub price_cents: i32,
    pub stock: i32,
    #[serde(default = "default_status")]
    pub status: String,
}

#[derive(Debug, Clone, Deserialize)]
pub struct UpdateProductRequest {
    pub name: String,
    pub description: String,
    pub price_cents: i32,
    pub stock: i32,
    #[serde(default = "default_status")]
    pub status: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Order {
    pub id: i64,
    pub user_id: i64,
    pub product_id: i64,
    pub quantity: i32,
    pub total_cents: i32,
    pub status: String,
    pub notes: String,
    pub created_at: String,
}

#[derive(Debug, Clone, Deserialize)]
pub struct CreateOrderRequest {
    pub user_id: i64,
    pub product_id: i64,
    pub quantity: i32,
    #[serde(default)]
    pub notes: String,
}

fn default_delay_ms() -> u64 {
    25
}

#[derive(Debug, Clone, Deserialize)]
pub struct CreateOrderWithIoRequest {
    pub user_id: i64,
    pub product_id: i64,
    pub quantity: i32,
    #[serde(default = "default_delay_ms")]
    pub delay_ms: u64,
}

#[derive(Debug, Clone, Serialize)]
pub struct OrderReportItem {
    pub order_id: i64,
    pub quantity: i32,
    pub total_cents: i32,
    pub status: String,
    pub order_created_at: String,
    pub user_id: i64,
    pub user_name: String,
    pub user_region: String,
    pub product_id: i64,
    pub product_sku: String,
    pub product_name: String,
    pub product_price_cents: i32,
    pub category_id: i64,
    pub category_slug: String,
    pub category_name: String,
}

#[derive(Debug, Clone, Serialize)]
pub struct OrderReportResponse {
    pub items: Vec<OrderReportItem>,
    pub count: usize,
    pub limit: i64,
    pub offset: i64,
}

#[derive(Debug, Clone, Serialize)]
pub struct AnalyticsCategoryItem {
    pub category_id: i64,
    pub category_slug: String,
    pub category_name: String,
    pub order_count: i64,
    pub total_units: i64,
    pub total_revenue_cents: i64,
    pub avg_order_cents: i64,
    pub unique_buyers: i64,
}

#[derive(Debug, Clone, Serialize)]
pub struct AnalyticsReportResponse {
    pub region: String,
    pub status: String,
    pub categories: Vec<AnalyticsCategoryItem>,
    pub count: usize,
}

#[derive(Debug, Clone, Serialize)]
pub struct TopProductItem {
    pub product_id: i64,
    pub product_sku: String,
    pub product_name: String,
    pub category_id: i64,
    pub category_slug: String,
    pub order_count: i64,
    pub total_units: i64,
    pub total_revenue_cents: i64,
    pub category_rank: i64,
    pub category_share_pct: f64,
}

#[derive(Debug, Clone, Serialize)]
pub struct TopProductsResponse {
    pub tier: String,
    pub limit: i64,
    pub items: Vec<TopProductItem>,
    pub count: usize,
}

#[derive(Debug, Clone, Serialize)]
pub struct UploadResponse {
    pub id: i64,
    pub filename: String,
    pub content_type: String,
    pub size_bytes: i64,
    pub sha256: String,
}

#[derive(Debug)]
pub enum AppError {
    BadRequest(String),
    NotFound(String),
    Conflict(String),
    PayloadTooLarge(String),
    BadGateway(String),
    Internal(String),
}

impl AppError {
    pub fn db(err: rusqlite::Error) -> Self {
        match err {
            rusqlite::Error::QueryReturnedNoRows => Self::NotFound("resource not found".to_string()),
            rusqlite::Error::SqliteFailure(e, ref msg) => match e.code {
                ErrorCode::ConstraintViolation => {
                    let detail = msg.as_deref().unwrap_or("constraint violation");
                    if detail.contains("UNIQUE") {
                        Self::Conflict(format!("unique constraint violation: {detail}"))
                    } else if detail.contains("FOREIGN KEY") {
                        Self::BadRequest(format!("foreign key violation: {detail}"))
                    } else {
                        Self::Conflict(format!("constraint violation: {detail}"))
                    }
                }
                _ => Self::Internal(format!("database error: {e} ({msg:?})")),
            },
            other => Self::Internal(format!("database error: {other}")),
        }
    }
}

impl fmt::Display for AppError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        match self {
            AppError::BadRequest(m)
            | AppError::NotFound(m)
            | AppError::Conflict(m)
            | AppError::PayloadTooLarge(m)
            | AppError::BadGateway(m)
            | AppError::Internal(m) => write!(f, "{m}"),
        }
    }
}

impl std::error::Error for AppError {}

impl ResponseError for AppError {
    fn status(&self) -> StatusCode {
        match self {
            AppError::BadRequest(_) => StatusCode::BAD_REQUEST,
            AppError::NotFound(_) => StatusCode::NOT_FOUND,
            AppError::Conflict(_) => StatusCode::CONFLICT,
            AppError::PayloadTooLarge(_) => StatusCode::PAYLOAD_TOO_LARGE,
            AppError::BadGateway(_) => StatusCode::BAD_GATEWAY,
            AppError::Internal(_) => StatusCode::INTERNAL_SERVER_ERROR,
        }
    }

    fn as_response(&self) -> Response {
        let body = serde_json::json!({ "error": self.to_string() }).to_string();
        Response::builder()
            .status(self.status())
            .header(header::CONTENT_TYPE, "application/json")
            .body(body)
    }
}

impl From<rusqlite::Error> for AppError {
    fn from(value: rusqlite::Error) -> Self {
        AppError::db(value)
    }
}
