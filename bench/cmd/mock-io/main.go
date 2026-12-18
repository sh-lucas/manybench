package main

import (
	"fmt"
	"log"
	"net/http"
	"os"
	"strconv"
	"sync/atomic"
	"time"
)

var seq atomic.Uint64

func main() {
	port := os.Getenv("PORT")
	if port == "" {
		port = "8081"
	}

	mux := http.NewServeMux()
	mux.HandleFunc("GET /health", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Write([]byte(`{"status":"ok"}`))
	})
	mux.HandleFunc("GET /authorize", func(w http.ResponseWriter, r *http.Request) {
		delayMs := 25
		if raw := r.URL.Query().Get("delay_ms"); raw != "" {
			if v, err := strconv.Atoi(raw); err == nil && v >= 0 && v <= 5000 {
				delayMs = v
			}
		}
		if delayMs > 0 {
			timer := time.NewTimer(time.Duration(delayMs) * time.Millisecond)
			select {
			case <-timer.C:
			case <-r.Context().Done():
				timer.Stop()
				return
			}
		}
		id := seq.Add(1)
		w.Header().Set("Content-Type", "application/json")
		fmt.Fprintf(w, `{"approved":true,"auth_code":"AUTH-%08d"}`, id)
	})

	srv := &http.Server{
		Addr:              ":" + port,
		Handler:           mux,
		ReadHeaderTimeout: 5 * time.Second,
		IdleTimeout:       120 * time.Second,
	}
	log.Printf("mock-io listening on :%s", port)
	log.Fatal(srv.ListenAndServe())
}
