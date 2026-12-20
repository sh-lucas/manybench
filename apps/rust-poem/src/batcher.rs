use std::time::Duration;

use sqlx::{Connection, Row, SqliteConnection, SqlitePool};
use tokio::sync::{mpsc, oneshot};

use crate::models::{
    AppError, CreateOrderRequest, CreateProductRequest, Order, Product, UpdateProductRequest,
    now_rfc3339,
};

enum BatchOp {
    CreateProduct {
        req: CreateProductRequest,
        reply: oneshot::Sender<Result<Product, AppError>>,
    },
    UpdateProduct {
        id: i64,
        req: UpdateProductRequest,
        reply: oneshot::Sender<Result<Product, AppError>>,
    },
    DeleteProduct {
        id: i64,
        reply: oneshot::Sender<Result<(), AppError>>,
    },
    CreateOrder {
        req: CreateOrderRequest,
        reply: oneshot::Sender<Result<Order, AppError>>,
    },
}

enum BatchOutcome {
    Product(oneshot::Sender<Result<Product, AppError>>, Result<Product, AppError>),
    Unit(oneshot::Sender<Result<(), AppError>>, Result<(), AppError>),
    Order(oneshot::Sender<Result<Order, AppError>>, Result<Order, AppError>),
}

impl BatchOutcome {
    fn is_ok(&self) -> bool {
        match self {
            BatchOutcome::Product(_, r) => r.is_ok(),
            BatchOutcome::Unit(_, r) => r.is_ok(),
            BatchOutcome::Order(_, r) => r.is_ok(),
        }
    }

    fn deliver(self) {
        match self {
            BatchOutcome::Product(tx, r) => {
                let _ = tx.send(r);
            }
            BatchOutcome::Unit(tx, r) => {
                let _ = tx.send(r);
            }
            BatchOutcome::Order(tx, r) => {
                let _ = tx.send(r);
            }
        }
    }

    fn deliver_commit_err(self, msg: &str) {
        match self {
            BatchOutcome::Product(tx, Ok(_)) => {
                let _ = tx.send(Err(AppError::Internal(msg.to_string())));
            }
            BatchOutcome::Product(tx, Err(e)) => {
                let _ = tx.send(Err(e));
            }
            BatchOutcome::Unit(tx, Ok(())) => {
                let _ = tx.send(Err(AppError::Internal(msg.to_string())));
            }
            BatchOutcome::Unit(tx, Err(e)) => {
                let _ = tx.send(Err(e));
            }
            BatchOutcome::Order(tx, Ok(_)) => {
                let _ = tx.send(Err(AppError::Internal(msg.to_string())));
            }
            BatchOutcome::Order(tx, Err(e)) => {
                let _ = tx.send(Err(e));
            }
        }
    }
}

#[derive(Clone)]
pub struct SqliteWriteBatcher {
    tx: mpsc::Sender<BatchOp>,
}

impl SqliteWriteBatcher {
    pub fn spawn(pool: SqlitePool, max_size: usize, max_wait: Duration) -> Self {
        let max_size = max_size.max(1);
        let (tx, rx) = mpsc::channel(max_size * 4);
        tokio::spawn(worker_loop(pool, rx, max_size, max_wait));
        Self { tx }
    }

    pub async fn create_product(&self, req: CreateProductRequest) -> Result<Product, AppError> {
        let (reply, rx) = oneshot::channel();
        self.tx
            .send(BatchOp::CreateProduct { req, reply })
            .await
            .map_err(|_| AppError::Internal("sqlite write batcher closed".to_string()))?;
        rx.await
            .map_err(|_| AppError::Internal("sqlite write batcher dropped reply".to_string()))?
    }

    pub async fn update_product(
        &self,
        id: i64,
        req: UpdateProductRequest,
    ) -> Result<Product, AppError> {
        let (reply, rx) = oneshot::channel();
        self.tx
            .send(BatchOp::UpdateProduct { id, req, reply })
            .await
            .map_err(|_| AppError::Internal("sqlite write batcher closed".to_string()))?;
        rx.await
            .map_err(|_| AppError::Internal("sqlite write batcher dropped reply".to_string()))?
    }

    pub async fn delete_product(&self, id: i64) -> Result<(), AppError> {
        let (reply, rx) = oneshot::channel();
        self.tx
            .send(BatchOp::DeleteProduct { id, reply })
            .await
            .map_err(|_| AppError::Internal("sqlite write batcher closed".to_string()))?;
        rx.await
            .map_err(|_| AppError::Internal("sqlite write batcher dropped reply".to_string()))?
    }

    pub async fn create_order(&self, req: CreateOrderRequest) -> Result<Order, AppError> {
        let (reply, rx) = oneshot::channel();
        self.tx
            .send(BatchOp::CreateOrder { req, reply })
            .await
            .map_err(|_| AppError::Internal("sqlite write batcher closed".to_string()))?;
        rx.await
            .map_err(|_| AppError::Internal("sqlite write batcher dropped reply".to_string()))?
    }
}

async fn worker_loop(
    pool: SqlitePool,
    mut rx: mpsc::Receiver<BatchOp>,
    max_size: usize,
    max_wait: Duration,
) {
    let mut batch = Vec::with_capacity(max_size);

    while let Some(first) = rx.recv().await {
        batch.clear();
        batch.push(first);

        let deadline = tokio::time::Instant::now() + max_wait;
        while batch.len() < max_size {
            match rx.try_recv() {
                Ok(op) => {
                    batch.push(op);
                    continue;
                }
                Err(mpsc::error::TryRecvError::Disconnected) => break,
                Err(mpsc::error::TryRecvError::Empty) => {}
            }
            match tokio::time::timeout_at(deadline, rx.recv()).await {
                Ok(Some(op)) => batch.push(op),
                _ => break,
            }
        }

        execute_batch(&pool, &mut batch).await;
    }
}

async fn execute_batch(pool: &SqlitePool, batch: &mut Vec<BatchOp>) {
    let mut conn = match pool.acquire().await {
        Ok(c) => c,
        Err(e) => {
            let msg = format!("acquire sqlite writer: {e}");
            for op in batch.drain(..) {
                fail_op(op, &msg);
            }
            return;
        }
    };

    let mut tx = match conn.begin_with("BEGIN IMMEDIATE").await {
        Ok(t) => t,
        Err(e) => {
            let msg = format!("begin immediate: {e}");
            for op in batch.drain(..) {
                fail_op(op, &msg);
            }
            return;
        }
    };

    let mut outcomes = Vec::with_capacity(batch.len());
    let mut any_ok = false;

    for (idx, op) in batch.drain(..).enumerate() {
        let sp = format!("sp_{idx}");
        if let Err(e) = sqlx::query(&format!("SAVEPOINT {sp}"))
            .execute(&mut *tx)
            .await
        {
            fail_op(op, &format!("savepoint: {e}"));
            continue;
        }

        let outcome = run_op(&mut *tx, op).await;
        if outcome.is_ok() {
            if let Err(e) = sqlx::query(&format!("RELEASE SAVEPOINT {sp}"))
                .execute(&mut *tx)
                .await
            {
                let _ = sqlx::query(&format!("ROLLBACK TO SAVEPOINT {sp}"))
                    .execute(&mut *tx)
                    .await;
                let _ = sqlx::query(&format!("RELEASE SAVEPOINT {sp}"))
                    .execute(&mut *tx)
                    .await;
                outcome.deliver_commit_err(&format!("release savepoint: {e}"));
                continue;
            }
            any_ok = true;
        } else {
            let _ = sqlx::query(&format!("ROLLBACK TO SAVEPOINT {sp}"))
                .execute(&mut *tx)
                .await;
            let _ = sqlx::query(&format!("RELEASE SAVEPOINT {sp}"))
                .execute(&mut *tx)
                .await;
        }
        outcomes.push(outcome);
    }

    if !any_ok {
        let _ = tx.rollback().await;
        for o in outcomes {
            o.deliver();
        }
        return;
    }

    match tx.commit().await {
        Ok(()) => {
            for o in outcomes {
                o.deliver();
            }
        }
        Err(e) => {
            let msg = format!("batch commit failed: {e}");
            for o in outcomes {
                o.deliver_commit_err(&msg);
            }
        }
    }
}

fn fail_op(op: BatchOp, msg: &str) {
    match op {
        BatchOp::CreateProduct { reply, .. } => {
            let _ = reply.send(Err(AppError::Internal(msg.to_string())));
        }
        BatchOp::UpdateProduct { reply, .. } => {
            let _ = reply.send(Err(AppError::Internal(msg.to_string())));
        }
        BatchOp::DeleteProduct { reply, .. } => {
            let _ = reply.send(Err(AppError::Internal(msg.to_string())));
        }
        BatchOp::CreateOrder { reply, .. } => {
            let _ = reply.send(Err(AppError::Internal(msg.to_string())));
        }
    }
}

async fn run_op(conn: &mut SqliteConnection, op: BatchOp) -> BatchOutcome {
    match op {
        BatchOp::CreateProduct { req, reply } => {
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
            .execute(conn)
            .await
            .map(|r| Product {
                id: r.last_insert_rowid(),
                category_id: req.category_id,
                sku: req.sku,
                name: req.name,
                description: req.description,
                price_cents: req.price_cents,
                stock: req.stock,
                status: req.status,
                created_at,
            })
            .map_err(AppError::from);
            BatchOutcome::Product(reply, res)
        }
        BatchOp::UpdateProduct { id, req, reply } => {
            let res = sqlx::query(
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
            .fetch_optional(conn)
            .await
            .map_err(AppError::from)
            .and_then(|opt| match opt {
                Some(row) => Ok(Product {
                    id: row.get("id"),
                    category_id: row.get("category_id"),
                    sku: row.get("sku"),
                    name: row.get("name"),
                    description: row.get("description"),
                    price_cents: row.get("price_cents"),
                    stock: row.get("stock"),
                    status: row.get("status"),
                    created_at: row.get("created_at"),
                }),
                None => Err(AppError::NotFound("product not found".to_string())),
            });
            BatchOutcome::Product(reply, res)
        }
        BatchOp::DeleteProduct { id, reply } => {
            let res = sqlx::query("DELETE FROM products WHERE id = ?")
                .bind(id)
                .execute(conn)
                .await
                .map_err(AppError::from)
                .and_then(|r| {
                    if r.rows_affected() == 0 {
                        Err(AppError::NotFound("product not found".to_string()))
                    } else {
                        Ok(())
                    }
                });
            BatchOutcome::Unit(reply, res)
        }
        BatchOp::CreateOrder { req, reply } => {
            let res = run_create_order(conn, req).await;
            BatchOutcome::Order(reply, res)
        }
    }
}

async fn run_create_order(
    conn: &mut SqliteConnection,
    req: CreateOrderRequest,
) -> Result<Order, AppError> {
    let row = sqlx::query("SELECT price_cents, stock FROM products WHERE id = ?")
        .bind(req.product_id)
        .fetch_optional(&mut *conn)
        .await?
        .ok_or_else(|| AppError::NotFound("product not found".to_string()))?;

    let price_cents: i32 = row.get("price_cents");
    let stock: i32 = row.get("stock");
    if stock < req.quantity {
        return Err(AppError::Conflict("insufficient stock".to_string()));
    }
    let total_cents = price_cents
        .checked_mul(req.quantity)
        .ok_or_else(|| AppError::BadRequest("order total overflow".to_string()))?;

    sqlx::query("UPDATE products SET stock = stock - ? WHERE id = ?")
        .bind(req.quantity)
        .bind(req.product_id)
        .execute(&mut *conn)
        .await?;

    let created_at = now_rfc3339();
    let res = sqlx::query(
        "INSERT INTO orders (user_id, product_id, quantity, total_cents, status, notes, created_at) \
         VALUES (?, ?, ?, ?, 'confirmed', ?, ?)",
    )
    .bind(req.user_id)
    .bind(req.product_id)
    .bind(req.quantity)
    .bind(total_cents)
    .bind(&req.notes)
    .bind(&created_at)
    .execute(&mut *conn)
    .await?;

    Ok(Order {
        id: res.last_insert_rowid(),
        user_id: req.user_id,
        product_id: req.product_id,
        quantity: req.quantity,
        total_cents,
        status: "confirmed".to_string(),
        notes: req.notes,
        created_at,
    })
}
