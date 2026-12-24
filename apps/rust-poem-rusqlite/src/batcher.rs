use std::sync::{Arc, Mutex as StdMutex};
use std::time::Duration;

use rusqlite::{Connection, OptionalExtension, params};
use tokio::sync::{mpsc, oneshot};

use crate::db::WriteLock;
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
    pub fn spawn(write: WriteLock, max_size: usize, max_wait: Duration) -> Self {
        let max_size = max_size.max(1);
        let (tx, rx) = mpsc::channel(max_size * 4);
        tokio::spawn(worker_loop(write, rx, max_size, max_wait));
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
    write: WriteLock,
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

        let ops = std::mem::replace(&mut batch, Vec::with_capacity(max_size));
        let pending = Arc::new(StdMutex::new(Some(ops)));
        let pending_for_task = pending.clone();
        if let Err(e) = write
            .with_conn(move |conn| {
                if let Some(ops) = pending_for_task
                    .lock()
                    .unwrap_or_else(|poisoned| poisoned.into_inner())
                    .take()
                {
                    execute_batch_sync(conn, ops);
                }
                Ok(())
            })
            .await
        {
            let msg = format!("sqlite write batcher error: {e}");
            eprintln!("{msg}");
            if let Some(remaining) = pending
                .lock()
                .unwrap_or_else(|poisoned| poisoned.into_inner())
                .take()
            {
                for op in remaining {
                    fail_op(op, &msg);
                }
            }
        }
    }
}

fn execute_batch_sync(conn: &mut Connection, batch: Vec<BatchOp>) {
    if let Err(e) = conn.execute_batch("BEGIN IMMEDIATE") {
        let msg = format!("begin immediate: {e}");
        for op in batch {
            fail_op(op, &msg);
        }
        return;
    }

    let mut outcomes = Vec::with_capacity(batch.len());
    let mut any_ok = false;
    let mut aborted_err: Option<String> = None;

    let mut iter = batch.into_iter();
    while let Some(op) = iter.next() {
        if let Err(e) = conn.execute_batch("SAVEPOINT mb_sp") {
            let msg = format!("savepoint failed: {e}");
            fail_op(op, &msg);
            for rest in iter.by_ref() {
                fail_op(rest, &msg);
            }
            aborted_err = Some(msg);
            break;
        }

        let outcome = run_op(conn, op);
        if outcome.is_ok() {
            if let Err(e) = conn.execute_batch("RELEASE SAVEPOINT mb_sp") {
                let rb_res =
                    conn.execute_batch("ROLLBACK TO SAVEPOINT mb_sp; RELEASE SAVEPOINT mb_sp");
                outcome.deliver_commit_err(&format!("release savepoint: {e}"));
                if let Err(rb_err) = rb_res {
                    let msg = format!("savepoint rollback failed after release error: {rb_err}");
                    for rest in iter.by_ref() {
                        fail_op(rest, &msg);
                    }
                    aborted_err = Some(msg);
                    break;
                }
                continue;
            }
            any_ok = true;
            outcomes.push(outcome);
        } else {
            let rb_res = conn.execute_batch("ROLLBACK TO SAVEPOINT mb_sp; RELEASE SAVEPOINT mb_sp");
            outcomes.push(outcome);
            if let Err(rb_err) = rb_res {
                let msg = format!("savepoint rollback failed: {rb_err}");
                for rest in iter.by_ref() {
                    fail_op(rest, &msg);
                }
                aborted_err = Some(msg);
                break;
            }
        }
    }

    if let Some(msg) = aborted_err {
        let _ = conn.execute_batch("ROLLBACK");
        for o in outcomes {
            o.deliver_commit_err(&msg);
        }
        return;
    }

    if !any_ok {
        let _ = conn.execute_batch("ROLLBACK");
        for o in outcomes {
            o.deliver();
        }
        return;
    }

    match conn.execute_batch("COMMIT") {
        Ok(()) => {
            for o in outcomes {
                o.deliver();
            }
        }
        Err(e) => {
            let _ = conn.execute_batch("ROLLBACK");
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

fn run_op(conn: &mut Connection, op: BatchOp) -> BatchOutcome {
    match op {
        BatchOp::CreateProduct { req, reply } => {
            let res = run_create_product(conn, req);
            BatchOutcome::Product(reply, res)
        }
        BatchOp::UpdateProduct { id, req, reply } => {
            let res = run_update_product(conn, id, req);
            BatchOutcome::Product(reply, res)
        }
        BatchOp::DeleteProduct { id, reply } => {
            let res = run_delete_product(conn, id);
            BatchOutcome::Unit(reply, res)
        }
        BatchOp::CreateOrder { req, reply } => {
            let res = run_create_order(conn, req);
            BatchOutcome::Order(reply, res)
        }
    }
}

pub fn run_create_product(conn: &mut Connection, req: CreateProductRequest) -> Result<Product, AppError> {
    let created_at = now_rfc3339();
    let mut stmt = conn.prepare_cached(
        "INSERT INTO products (category_id, sku, name, description, price_cents, stock, status, created_at) \
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)",
    )?;
    stmt.execute(params![
        req.category_id,
        &req.sku,
        &req.name,
        &req.description,
        req.price_cents,
        req.stock,
        &req.status,
        &created_at
    ])?;
    let id = conn.last_insert_rowid();
    Ok(Product {
        id,
        category_id: req.category_id,
        sku: req.sku,
        name: req.name,
        description: req.description,
        price_cents: req.price_cents,
        stock: req.stock,
        status: req.status,
        created_at,
    })
}

pub fn run_update_product(
    conn: &mut Connection,
    id: i64,
    req: UpdateProductRequest,
) -> Result<Product, AppError> {
    let mut stmt = conn.prepare_cached(
        "UPDATE products SET name = ?1, description = ?2, price_cents = ?3, stock = ?4, status = ?5 \
         WHERE id = ?6 \
         RETURNING id, category_id, sku, name, description, price_cents, stock, status, created_at",
    )?;
    let product = stmt
        .query_row(
            params![&req.name, &req.description, req.price_cents, req.stock, &req.status, id],
            |row| {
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
            },
        )
        .optional()?
        .ok_or_else(|| AppError::NotFound("product not found".to_string()))?;
    Ok(product)
}

pub fn run_delete_product(conn: &mut Connection, id: i64) -> Result<(), AppError> {
    let mut stmt = conn.prepare_cached("DELETE FROM products WHERE id = ?1")?;
    let affected = stmt.execute(params![id])?;
    if affected == 0 {
        return Err(AppError::NotFound("product not found".to_string()));
    }
    Ok(())
}

pub fn run_create_order(conn: &mut Connection, req: CreateOrderRequest) -> Result<Order, AppError> {
    let (price_cents, stock): (i32, i32) = {
        let mut stmt = conn.prepare_cached("SELECT price_cents, stock FROM products WHERE id = ?1")?;
        stmt.query_row(params![req.product_id], |row| Ok((row.get(0)?, row.get(1)?)))
            .optional()?
            .ok_or_else(|| AppError::NotFound("product not found".to_string()))?
    };

    if stock < req.quantity {
        return Err(AppError::Conflict("insufficient stock".to_string()));
    }
    let total_cents = price_cents
        .checked_mul(req.quantity)
        .ok_or_else(|| AppError::BadRequest("order total overflow".to_string()))?;

    {
        let mut stmt = conn.prepare_cached("UPDATE products SET stock = stock - ?1 WHERE id = ?2")?;
        stmt.execute(params![req.quantity, req.product_id])?;
    }

    let created_at = now_rfc3339();
    {
        let mut stmt = conn.prepare_cached(
            "INSERT INTO orders (user_id, product_id, quantity, total_cents, status, notes, created_at) \
             VALUES (?1, ?2, ?3, ?4, 'confirmed', ?5, ?6)",
        )?;
        stmt.execute(params![
            req.user_id,
            req.product_id,
            req.quantity,
            total_cents,
            &req.notes,
            &created_at
        ])?;
    }
    let id = conn.last_insert_rowid();

    Ok(Order {
        id,
        user_id: req.user_id,
        product_id: req.product_id,
        quantity: req.quantity,
        total_cents,
        status: "confirmed".to_string(),
        notes: req.notes,
        created_at,
    })
}
