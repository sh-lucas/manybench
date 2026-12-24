package db

import (
	"context"
	"database/sql"
	"errors"
	"sync"
	"time"
)

var errBatcherClosed = errors.New("sqlite write batcher closed")

type batchItem struct {
	ctx  context.Context
	fn   func(ctx context.Context, tx *sql.Tx) error
	done chan error
}

// WriteBatcher coalesces concurrent SQLite write operations into a single
// BEGIN IMMEDIATE transaction while preserving per-request isolation via
// SQLite SAVEPOINTs. Each submitted callback executes its own SQL statements
// and may fail independently without rolling back sibling requests in the same
// batch.
type WriteBatcher struct {
	writer  *sql.DB
	maxSize int
	maxWait time.Duration

	mu     sync.RWMutex
	closed bool
	queue  chan batchItem
	wg     sync.WaitGroup
	once   sync.Once
}

// NewWriteBatcher starts a background worker that drains write callbacks into
// batched SQLite transactions.
func NewWriteBatcher(writer *sql.DB, maxSize int, maxWait time.Duration) *WriteBatcher {
	if maxSize <= 0 {
		maxSize = 32
	}
	if maxWait <= 0 {
		maxWait = time.Millisecond
	}
	b := &WriteBatcher{
		writer:  writer,
		maxSize: maxSize,
		maxWait: maxWait,
		queue:   make(chan batchItem, maxSize*4),
	}
	b.wg.Add(1)
	go b.loop()
	return b
}

// Do enqueues fn to run inside a coalesced BEGIN IMMEDIATE transaction and
// waits for the batch commit to finish before returning.
// Callbacks MUST use the ctx passed to fn (the batch context), never the
// caller's request ctx, so a single client disconnect cannot interrupt the
// shared SQLite connection and corrupt sibling requests in the batch.
func (b *WriteBatcher) Do(ctx context.Context, fn func(ctx context.Context, tx *sql.Tx) error) error {
	if err := ctx.Err(); err != nil {
		return err
	}
	item := batchItem{
		ctx:  ctx,
		fn:   fn,
		done: make(chan error, 1),
	}

	b.mu.RLock()
	if b.closed {
		b.mu.RUnlock()
		return errBatcherClosed
	}
	select {
	case b.queue <- item:
		b.mu.RUnlock()
	case <-ctx.Done():
		b.mu.RUnlock()
		return ctx.Err()
	}

	select {
	case err := <-item.done:
		return err
	case <-ctx.Done():
		return ctx.Err()
	}
}

// Close prevents new enqueues, drains all already-queued items, and waits for
// the background worker to exit.
func (b *WriteBatcher) Close() {
	b.once.Do(func() {
		b.mu.Lock()
		b.closed = true
		close(b.queue)
		b.mu.Unlock()
		b.wg.Wait()
	})
}

func (b *WriteBatcher) loop() {
	defer b.wg.Done()
	batch := make([]batchItem, 0, b.maxSize)

	for {
		batch = batch[:0]
		item, ok := <-b.queue
		if !ok {
			return
		}
		batch = append(batch, item)

		// Drain any already-queued items immediately, then coalesce briefly
		// up to maxWait until maxSize is reached or the queue is closed.
		timer := time.NewTimer(b.maxWait)
		queueClosed := false
	collect:
		for len(batch) < b.maxSize {
			select {
			case item, ok := <-b.queue:
				if !ok {
					queueClosed = true
					break collect
				}
				batch = append(batch, item)
			case <-timer.C:
				break collect
			}
		}
		if !timer.Stop() {
			select {
			case <-timer.C:
			default:
			}
		}

		b.executeBatch(batch)
		if queueClosed {
			return
		}
	}
}

func (b *WriteBatcher) executeBatch(batch []batchItem) {
	allCancelled := true
	for _, item := range batch {
		if item.ctx.Err() == nil {
			allCancelled = false
			break
		}
	}
	if allCancelled {
		for _, item := range batch {
			item.done <- item.ctx.Err()
		}
		return
	}

	batchCtx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()

	tx, err := b.writer.BeginTx(batchCtx, nil)
	if err != nil {
		for _, item := range batch {
			item.done <- err
		}
		return
	}

	// Single-item fast path: skip redundant SAVEPOINT / RELEASE SAVEPOINT.
	if len(batch) == 1 {
		item := batch[0]
		if err := item.ctx.Err(); err != nil {
			_ = tx.Rollback()
			item.done <- err
			return
		}
		if opErr := item.fn(batchCtx, tx); opErr != nil {
			_ = tx.Rollback()
			item.done <- opErr
			return
		}
		if commitErr := tx.Commit(); commitErr != nil {
			_ = tx.Rollback()
			item.done <- commitErr
			return
		}
		item.done <- nil
		return
	}

	results := make([]error, len(batch))
	anySucceeded := false
	var abortErr error

	for i, item := range batch {
		if err := item.ctx.Err(); err != nil {
			results[i] = err
			continue
		}
		const sp = "mb_sp"
		if _, err := tx.ExecContext(batchCtx, "SAVEPOINT "+sp); err != nil {
			abortErr = err
			for j := i; j < len(batch); j++ {
				results[j] = err
			}
			break
		}
		opErr := item.fn(batchCtx, tx)
		if opErr != nil {
			results[i] = opErr
			if _, rbErr := tx.ExecContext(batchCtx, "ROLLBACK TO SAVEPOINT "+sp); rbErr != nil {
				abortErr = rbErr
				for j := i + 1; j < len(batch); j++ {
					results[j] = rbErr
				}
				break
			}
			if _, relErr := tx.ExecContext(batchCtx, "RELEASE SAVEPOINT "+sp); relErr != nil {
				abortErr = relErr
				for j := i + 1; j < len(batch); j++ {
					results[j] = relErr
				}
				break
			}
			continue
		}
		if _, err := tx.ExecContext(batchCtx, "RELEASE SAVEPOINT "+sp); err != nil {
			results[i] = err
			if _, rbErr := tx.ExecContext(batchCtx, "ROLLBACK TO SAVEPOINT "+sp); rbErr != nil {
				abortErr = rbErr
				for j := i + 1; j < len(batch); j++ {
					results[j] = rbErr
				}
				break
			}
			if _, relErr := tx.ExecContext(batchCtx, "RELEASE SAVEPOINT "+sp); relErr != nil {
				abortErr = relErr
				for j := i + 1; j < len(batch); j++ {
					results[j] = relErr
				}
				break
			}
			continue
		}
		anySucceeded = true
	}

	if abortErr != nil {
		_ = tx.Rollback()
		for i, item := range batch {
			if results[i] != nil {
				item.done <- results[i]
			} else {
				item.done <- abortErr
			}
		}
		return
	}

	if !anySucceeded {
		_ = tx.Rollback()
		for i, item := range batch {
			item.done <- results[i]
		}
		return
	}

	if commitErr := tx.Commit(); commitErr != nil {
		_ = tx.Rollback()
		for i, item := range batch {
			if results[i] != nil {
				item.done <- results[i]
			} else {
				item.done <- commitErr
			}
		}
		return
	}

	for i, item := range batch {
		item.done <- results[i]
	}
}
