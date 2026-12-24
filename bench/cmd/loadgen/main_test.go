package main

import (
	"context"
	"math/rand"
	"net/http"
	"net/http/httptest"
	"sync/atomic"
	"testing"
	"time"
)

func TestRunPhaseSeparatesErrorLatenciesAndTracksCancelled(t *testing.T) {
	var count atomic.Int64
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		n := count.Add(1)
		switch {
		case n == 1:
			time.Sleep(10 * time.Millisecond)
			w.WriteHeader(http.StatusOK)
			_, _ = w.Write([]byte("ok"))
		case n == 2:
			w.WriteHeader(http.StatusInternalServerError)
			_, _ = w.Write([]byte("fail"))
		default:
			// Hang until client context expires
			<-r.Context().Done()
		}
	}))
	defer srv.Close()

	client := srv.Client()
	makeReq := func(_ *rand.Rand) (*http.Request, string, error) {
		req, err := http.NewRequest("GET", srv.URL, nil)
		return req, "read_small", err
	}

	stats := runPhase(1, 80*time.Millisecond, client, makeReq, true)
	if stats.total != 2 {
		t.Fatalf("expected total=2, got %d", stats.total)
	}
	if stats.success != 1 {
		t.Fatalf("expected success=1, got %d", stats.success)
	}
	if stats.errors != 1 {
		t.Fatalf("expected errors=1, got %d", stats.errors)
	}
	if stats.cancelled != 1 {
		t.Fatalf("expected cancelled=1, got %d", stats.cancelled)
	}
	if len(stats.latenciesMs) != 1 {
		t.Fatalf("expected only 1 successful latency recorded, got %d", len(stats.latenciesMs))
	}
	b := stats.buckets["read_small"]
	if b == nil || b.success != 1 || b.errors != 1 || b.cancelled != 1 || len(b.latenciesMs) != 1 {
		t.Fatalf("unexpected bucket stats: %+v", b)
	}
}

func TestRunPhaseAllCancelledCountsAsError(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		<-r.Context().Done()
	}))
	defer srv.Close()

	makeReq := func(_ *rand.Rand) (*http.Request, string, error) {
		req, err := http.NewRequestWithContext(context.Background(), "GET", srv.URL, nil)
		return req, "", err
	}

	stats := runPhase(2, 50*time.Millisecond, srv.Client(), makeReq, true)
	if stats.cancelled != 2 {
		t.Fatalf("expected cancelled=2, got %d", stats.cancelled)
	}
	if stats.errors != 2 {
		t.Fatalf("expected errors=2 when 0 successes and 2 cancelled, got %d", stats.errors)
	}
	if stats.sampleErr == "" {
		t.Fatalf("expected non-empty sampleErr")
	}
}
