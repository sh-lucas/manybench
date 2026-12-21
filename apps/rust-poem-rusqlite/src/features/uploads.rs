use std::path::PathBuf;

use poem::{
    Body, Response, handler,
    http::{HeaderMap, StatusCode, header},
    web::{Data, Json, Path},
};
use rusqlite::{OptionalExtension, params};
use sha2::{Digest, Sha256};
use uuid::Uuid;

use crate::{
    db::AppState,
    models::{AppError, UploadResponse, now_rfc3339},
};

const MAX_UPLOAD_BYTES: usize = 10 * 1024 * 1024;

#[handler]
pub async fn upload_file(
    Data(state): Data<&AppState>,
    headers: &HeaderMap,
    body: Body,
) -> Result<(StatusCode, Json<UploadResponse>), AppError> {
    let content_type = headers
        .get(header::CONTENT_TYPE)
        .and_then(|v| v.to_str().ok())
        .unwrap_or("application/octet-stream")
        .to_string();

    let filename = headers
        .get("X-Filename")
        .and_then(|v| v.to_str().ok())
        .filter(|s| !s.trim().is_empty())
        .unwrap_or("upload.bin")
        .to_string();

    let bytes = body
        .into_bytes_limit(MAX_UPLOAD_BYTES)
        .await
        .map_err(|e| {
            let msg = e.to_string();
            if msg.to_ascii_lowercase().contains("limit") {
                AppError::PayloadTooLarge("upload exceeds 10 MB limit".to_string())
            } else {
                AppError::BadRequest(format!("failed to read upload body: {msg}"))
            }
        })?;

    let size_bytes = bytes.len() as i64;
    let sha256 = hex::encode(Sha256::digest(&bytes));

    let upload_dir = PathBuf::from(&state.config.upload_dir);
    tokio::fs::create_dir_all(&upload_dir)
        .await
        .map_err(|e| AppError::Internal(format!("failed to create upload dir: {e}")))?;

    let storage_name = format!("{}.bin", Uuid::new_v4());
    let storage_path = upload_dir.join(&storage_name);
    let storage_path_str = storage_path.to_string_lossy().to_string();

    tokio::fs::write(&storage_path, &bytes)
        .await
        .map_err(|e| AppError::Internal(format!("failed to write upload file: {e}")))?;

    let fn_db = filename.clone();
    let ct_db = content_type.clone();
    let sha_db = sha256.clone();
    let sp_db = storage_path_str.clone();
    let created_at = now_rfc3339();

    let id_res = state
        .db
        .write
        .with_conn(move |conn| {
            let mut stmt = conn.prepare_cached(
                "INSERT INTO media_files (filename, content_type, size_bytes, sha256, storage_path, created_at) \
                 VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
            )?;
            stmt.execute(params![&fn_db, &ct_db, size_bytes, &sha_db, &sp_db, &created_at])?;
            Ok(conn.last_insert_rowid())
        })
        .await;

    let id = match id_res {
        Ok(id) => id,
        Err(e) => {
            let _ = tokio::fs::remove_file(&storage_path).await;
            return Err(e);
        }
    };

    Ok((
        StatusCode::CREATED,
        Json(UploadResponse {
            id,
            filename,
            content_type,
            size_bytes,
            sha256,
        }),
    ))
}

#[handler]
pub async fn delete_upload(
    Data(state): Data<&AppState>,
    Path(id): Path<i64>,
) -> Result<Response, AppError> {
    let storage_path = state
        .db
        .write
        .with_conn(move |conn| {
            let path: Option<String> = {
                let mut stmt =
                    conn.prepare_cached("SELECT storage_path FROM media_files WHERE id = ?1")?;
                stmt.query_row(params![id], |row| row.get(0)).optional()?
            };
            let Some(path) = path else {
                return Err(AppError::NotFound("upload not found".to_string()));
            };
            let mut del = conn.prepare_cached("DELETE FROM media_files WHERE id = ?1")?;
            del.execute(params![id])?;
            Ok(path)
        })
        .await?;

    match tokio::fs::remove_file(&storage_path).await {
        Ok(()) => {}
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => {}
        Err(e) => eprintln!("warning: failed to remove uploaded file {storage_path}: {e}"),
    }

    Ok(Response::builder().status(StatusCode::NO_CONTENT).finish())
}
