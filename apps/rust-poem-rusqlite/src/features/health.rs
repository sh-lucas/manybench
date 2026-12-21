use poem::{
    handler,
    web::{Data, Json},
};

use crate::{db::AppState, models::HealthResponse};

#[handler]
pub async fn health(Data(state): Data<&AppState>) -> Json<HealthResponse> {
    Json(HealthResponse {
        status: "ok",
        stack: "rust-poem-rusqlite",
        db: state.db.driver_name(),
    })
}
