package db

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"sync"
	"time"
)

type batchItem struct {
	ctx  context.Context
	fn   func(tx *sql.Tx) error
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

	queue  chan batchItem
	stopCh chan struct{}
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
		stopCh:  make(chan struct{}),
	}
	b.wg.Add(1)
	go b.loop()
	return b
}

// Do enqueues fn to run inside a SAVEPOINT of a coalesced BEGIN IMMEDIATE
// transaction and waits for the batch commit to finish before returning.
func (b *WriteBatcher) Do(ctx context.Context, fn func(tx *sql.Tx) error) error {
	item := batchItem{
		ctx:  ctx,
		fn:   fn,
		done: make(chan error, 1),
	}
	select {
	case b.queue <- item:
	case <-ctx.Done():
		return ctx.Err()
	case <-b.stopCh:
		return errors.New("sqlite write batcher closed")
	}

	select {
	case err := <-item.done:
		return err
	case <-ctx.Done():
		return ctx.Err()
	}
}

// Close stops the background worker after draining any queued writes.
func (b *WriteBatcher) Close() {
	b.once.Do(func() {
		close(b.stopCh)
		b.wg.Wait()
	})
}

func (b *WriteBatcher) loop() {
	defer b.wg.Done()
	batch := make([]batchItem, 0, b.maxSize)

	for {
		batch = batch[:0]
		select {
		case item := <-b.queue:
			batch = append(batch, item)
		case <-b.stopCh:
			return
		}

		// Drain any already-queued items immediately, then coalesce briefly
		// up to maxWait until maxSize is reached.
		timer := time.NewTimer(b.maxWait)
	collect:
		for len(batch) < b.maxSize {
			select {
			case item := <-b.queue:
				batch = append(batch, item)
			case <-timer.C:
				break collect
			case <-b.stopCh:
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
	}
}

func (b *WriteBatcher) executeBatch(batch []batchItem) {
	tx, err := b.writer.BeginTx(context.Background(), nil)
	if err != nil {
		for _, item := range batch {
			item.done <- err
		}
		return
	}

	results := make([]error, len(batch))
	anySucceeded := false

	for i, item := range batch {
		if item.ctx.Err() != nil {
			results[i] = item.ctx.Err()
			continue
		}
		sp := fmt.Sprintf("sp_%d", i)
		if _, err := tx.ExecContext(item.ctx, "SAVEPOINT "+sp); err != nil {
			results[i] = err
			continue
		}
		opErr := item.fn(tx)
		if opErr != nil {
			_, _ = tx.ExecContext(context.Background(), "ROLLBACK TO SAVEPOINT "+sp)
			_, _ = tx.ExecContext(context.Background(), "RELEASE SAVEPOINT "+sp)
			results[i] = opErr
			continue
		}
		if _, err := tx.ExecContext(context.Background(), "RELEASE SAVEPOINT "+sp); err != nil {
			_, _ = tx.ExecContext(context.Background(), "ROLLBACK TO SAVEPOINT "+sp)
			_, _ = tx.ExecContext(context.Background(), "RELEASE SAVEPOINT "+sp)
			results[i] = err
			continue
		}
		anySucceeded = true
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
