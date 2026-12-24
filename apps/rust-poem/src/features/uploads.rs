use std::path::PathBuf;

use poem::{
    Body, Response,
    error::ReadBodyError,
    handler,
    http::{HeaderMap, StatusCode, header},
    web::{Data, Json, Path},
};
use sha2::{Digest, Sha256};
use sqlx::Row;
use uuid::Uuid;

use crate::{
    db::{AppState, DbPool},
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
        .map_err(|e| match e {
            ReadBodyError::PayloadTooLarge => {
                AppError::PayloadTooLarge("upload exceeds 10 MB limit".to_string())
            }
            other => AppError::BadRequest(format!("failed to read upload body: {other}")),
        })?;

    let size_bytes = bytes.len() as i64;
    let sha256 = hex::encode(Sha256::digest(&bytes));

    let upload_dir = PathBuf::from(&state.config.upload_dir);
    let storage_name = format!("{}.bin", Uuid::new_v4());
    let storage_path = upload_dir.join(&storage_name);
    let storage_path_str = storage_path.to_string_lossy().to_string();

    if let Err(e) = tokio::fs::write(&storage_path, &bytes).await {
        if e.kind() == std::io::ErrorKind::NotFound {
            tokio::fs::create_dir_all(&upload_dir)
                .await
                .map_err(|err| AppError::Internal(format!("failed to create upload dir: {err}")))?;
            tokio::fs::write(&storage_path, &bytes)
                .await
                .map_err(|err| AppError::Internal(format!("failed to write upload file: {err}")))?;
        } else {
            return Err(AppError::Internal(format!("failed to write upload file: {e}")));
        }
    }

    let created_at = now_rfc3339();
    let id_res = match &state.db {
        DbPool::Sqlite { write, .. } => {
            sqlx::query(
                "INSERT INTO media_files (filename, content_type, size_bytes, sha256, storage_path, created_at) \
                 VALUES (?, ?, ?, ?, ?, ?)",
            )
            .bind(&filename)
            .bind(&content_type)
            .bind(size_bytes)
            .bind(&sha256)
            .bind(&storage_path_str)
            .bind(&created_at)
            .execute(write)
            .await
            .map(|r| r.last_insert_rowid())
        }
        DbPool::Postgres(pool) => {
            sqlx::query(
                "INSERT INTO media_files (filename, content_type, size_bytes, sha256, storage_path, created_at) \
                 VALUES ($1, $2, $3, $4, $5, NOW()) RETURNING id",
            )
            .bind(&filename)
            .bind(&content_type)
            .bind(size_bytes)
            .bind(&sha256)
            .bind(&storage_path_str)
            .fetch_one(pool)
            .await
            .and_then(|r| r.try_get::<i64, _>("id"))
        }
        DbPool::MySql(pool) => {
            sqlx::query(
                "INSERT INTO media_files (filename, content_type, size_bytes, sha256, storage_path) \
                 VALUES (?, ?, ?, ?, ?)",
            )
            .bind(&filename)
            .bind(&content_type)
            .bind(size_bytes)
            .bind(&sha256)
            .bind(&storage_path_str)
            .execute(pool)
            .await
            .map(|r| r.last_insert_id() as i64)
        }
    };

    let id = match id_res {
        Ok(id) => id,
        Err(e) => {
            let _ = tokio::fs::remove_file(&storage_path).await;
            return Err(AppError::db(e));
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
    let storage_path: Option<String> = match &state.db {
        DbPool::Sqlite { write, .. } => {
            let row = sqlx::query("DELETE FROM media_files WHERE id = ? RETURNING storage_path")
                .bind(id)
                .fetch_optional(write)
                .await?;
            let path = match row {
                Some(r) => r.try_get::<String, _>("storage_path")?,
                None => return Err(AppError::NotFound("upload not found".to_string())),
            };
            Some(path)
        }
        DbPool::Postgres(pool) => {
            let row = sqlx::query("DELETE FROM media_files WHERE id = $1 RETURNING storage_path")
                .bind(id)
                .fetch_optional(pool)
                .await?;
            let path = match row {
                Some(r) => r.try_get::<String, _>("storage_path")?,
                None => return Err(AppError::NotFound("upload not found".to_string())),
            };
            Some(path)
        }
        DbPool::MySql(pool) => {
            let mut tx = pool.begin().await?;
            let row = sqlx::query("SELECT storage_path FROM media_files WHERE id = ? FOR UPDATE")
                .bind(id)
                .fetch_optional(&mut *tx)
                .await?;
            let path = match row {
                Some(r) => r.try_get::<String, _>("storage_path")?,
                None => {
                    let _ = tx.rollback().await;
                    return Err(AppError::NotFound("upload not found".to_string()));
                }
            };
            sqlx::query("DELETE FROM media_files WHERE id = ?")
                .bind(id)
                .execute(&mut *tx)
                .await?;
            tx.commit().await?;
            Some(path)
        }
    };

    if let Some(path) = storage_path {
        match tokio::fs::remove_file(&path).await {
            Ok(()) => {}
            Err(e) if e.kind() == std::io::ErrorKind::NotFound => {}
            Err(e) => eprintln!("warning: failed to remove uploaded file {path}: {e}"),
        }
    }

    Ok(Response::builder().status(StatusCode::NO_CONTENT).finish())
}
