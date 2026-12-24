package main

import (
	"bytes"
	"context"
	"crypto/tls"
	"encoding/json"
	"flag"
	"fmt"
	"io"
	"math"
	"math/rand"
	"net"
	"net/http"
	"os"
	"os/exec"
	"sort"
	"sync"
	"sync/atomic"
	"time"
)

type BucketReport struct {
	TotalReqs     int64   `json:"total_reqs"`
	SuccessReqs   int64   `json:"success_reqs"`
	ErrorReqs     int64   `json:"error_reqs"`
	CancelledReqs int64   `json:"cancelled_reqs"`
	RPS           float64 `json:"rps"`
	SuccessRPS    float64 `json:"success_rps"`
	LatencyMsMean float64 `json:"latency_ms_mean"`
	LatencyMsP50  float64 `json:"latency_ms_p50"`
	LatencyMsP95  float64 `json:"latency_ms_p95"`
	LatencyMsP99  float64 `json:"latency_ms_p99"`
}

type Report struct {
	Scenario      string                  `json:"scenario"`
	TargetURL     string                  `json:"target_url"`
	Concurrency   int                     `json:"concurrency"`
	WarmupSec     float64                 `json:"warmup_sec"`
	DurationSec   float64                 `json:"duration_sec"`
	TotalReqs     int64                   `json:"total_reqs"`
	SuccessReqs   int64                   `json:"success_reqs"`
	ErrorReqs     int64                   `json:"error_reqs"`
	CancelledReqs int64                   `json:"cancelled_reqs"`
	StatusCounts  map[int]int64           `json:"status_counts"`
	RPS           float64                 `json:"rps"`
	SuccessRPS    float64                 `json:"success_rps"`
	BytesRead     int64                   `json:"bytes_read"`
	MBPerSec      float64                 `json:"mb_per_sec"`
	LatencyMsMean float64                 `json:"latency_ms_mean"`
	LatencyMsP50  float64                 `json:"latency_ms_p50"`
	LatencyMsP90  float64                 `json:"latency_ms_p90"`
	LatencyMsP95  float64                 `json:"latency_ms_p95"`
	LatencyMsP99  float64                 `json:"latency_ms_p99"`
	LatencyMsMax  float64                 `json:"latency_ms_max"`
	Breakdown     map[string]BucketReport `json:"breakdown,omitempty"`
	SampleError   string                  `json:"sample_error,omitempty"`
}

var (
	searchTerms = []string{
		"quantum keyboard", "wireless headphones", "ergonomic monitor",
		"ceramic thermos", "titanium sensor", "solar lamp",
		"acoustic microphone", "waterproof camera", "magnetic dock",
		"precision controller", "carbon stand", "optical scanner",
	}
	regions = []string{"us-east", "us-west", "eu-west", "sa-east", "ap-south"}
	tiers   = []string{"free", "pro", "enterprise"}
	cats    = []string{"electronics", "books", "home", "sports", "clothing", "toys", "garden", "automotive", "music", "office"}
)

func main() {
	baseURL := flag.String("url", "http://127.0.0.1:8080", "Base target URL")
	hostHeader := flag.String("host", "", "Optional Host header override")
	resolveAddr := flag.String("resolve", "", "Optional host:port dial override (e.g. 100.x.x.x:443)")
	insecure := flag.Bool("insecure", false, "Skip TLS verification")
	scenario := flag.String("scenario", "crud_read", "Scenario name")
	concurrency := flag.Int("concurrency", 16, "Concurrent workers")
	warmup := flag.Duration("warmup", 3*time.Second, "Warmup duration")
	duration := flag.Duration("duration", 15*time.Second, "Measured duration")
	csvLimit := flag.Int("csv-limit", 50000, "Row limit for csv_export")
	uploadKB := flag.Int("upload-kb", 256, "Payload size in KB for image_upload")
	ioDelayMs := flag.Int("io-delay-ms", 25, "Delay ms for io_in_tx")
	beforeCmd := flag.String("before-cmd", "", "Optional sh -c command run after warmup and immediately before measurement")
	afterCmd := flag.String("after-cmd", "", "Optional sh -c command run immediately after measurement ends")
	outFile := flag.String("out", "", "Write JSON report to file")
	flag.Parse()

	transport := &http.Transport{
		MaxIdleConns:        *concurrency * 2,
		MaxIdleConnsPerHost: *concurrency * 2,
		MaxConnsPerHost:     *concurrency * 2,
		IdleConnTimeout:     90 * time.Second,
		TLSClientConfig: &tls.Config{
			InsecureSkipVerify: *insecure,
			ServerName:         *hostHeader,
		},
	}
	if *resolveAddr != "" {
		dialer := &net.Dialer{Timeout: 10 * time.Second, KeepAlive: 30 * time.Second}
		transport.DialContext = func(ctx context.Context, network, addr string) (net.Conn, error) {
			return dialer.DialContext(ctx, network, *resolveAddr)
		}
	}
	client := &http.Client{
		Transport: transport,
		Timeout:   60 * time.Second,
	}

	uploadPayload := makeUploadPayload(*uploadKB * 1024)
	var writeCounter atomic.Uint64
	runTag := time.Now().UnixNano()

	makeReq := func(rng *rand.Rand) (*http.Request, string, error) {
		var req *http.Request
		var bucket string
		var err error
		switch *scenario {
		case "crud_read":
			id := 1 + rng.Intn(10000)
			req, err = http.NewRequest("GET", fmt.Sprintf("%s/api/products/%d", *baseURL, id), nil)
		case "crud_write":
			seq := writeCounter.Add(1)
			if seq%2 == 1 {
				body := fmt.Sprintf(`{"category_id":%d,"sku":"BENCH-%d-%d","name":"Bench Widget %d","description":"Precision wireless benchmark item","price_cents":4999,"stock":500,"status":"active"}`,
					1+rng.Intn(50), runTag, seq, seq)
				req, err = http.NewRequest("POST", *baseURL+"/api/products", bytes.NewBufferString(body))
				if err == nil {
					req.Header.Set("Content-Type", "application/json")
				}
			} else {
				id := 1 + rng.Intn(10000)
				term := searchTerms[int(seq)%len(searchTerms)]
				body := fmt.Sprintf(`{"name":"Updated Product %d v%d","description":"Updated %s benchmark product","price_cents":%d,"stock":1000000,"status":"active"}`,
					id, seq, term, 1000+rng.Intn(50000))
				req, err = http.NewRequest("PUT", fmt.Sprintf("%s/api/products/%d", *baseURL, id), bytes.NewBufferString(body))
				if err == nil {
					req.Header.Set("Content-Type", "application/json")
				}
			}
		case "fts_search":
			q := searchTerms[rng.Intn(len(searchTerms))]
			req, err = http.NewRequest("GET", fmt.Sprintf("%s/api/products/search?q=%s&limit=20", *baseURL, urlQueryEscape(q)), nil)
		case "tx_orders":
			uid := 1 + rng.Intn(5000)
			pid := 1 + rng.Intn(10000)
			body := fmt.Sprintf(`{"user_id":%d,"product_id":%d,"quantity":1,"notes":"tx-bench"}`, uid, pid)
			req, err = http.NewRequest("POST", *baseURL+"/api/orders", bytes.NewBufferString(body))
			if err == nil {
				req.Header.Set("Content-Type", "application/json")
			}
		case "join_report":
			reg := regions[rng.Intn(len(regions))]
			cat := cats[rng.Intn(len(cats))]
			req, err = http.NewRequest("GET", fmt.Sprintf("%s/api/reports/orders?region=%s&category_slug=%s&status=confirmed&limit=50&offset=0", *baseURL, reg, cat), nil)
		case "analytics_report":
			reg := regions[rng.Intn(len(regions))]
			req, err = http.NewRequest("GET", fmt.Sprintf("%s/api/reports/analytics?region=%s&status=confirmed", *baseURL, reg), nil)
		case "top_products":
			tier := tiers[rng.Intn(len(tiers))]
			req, err = http.NewRequest("GET", fmt.Sprintf("%s/api/reports/top-products?tier=%s&limit=20", *baseURL, tier), nil)
		case "csv_export":
			req, err = http.NewRequest("GET", fmt.Sprintf("%s/api/exports/orders.csv?limit=%d", *baseURL, *csvLimit), nil)
		case "image_upload":
			seq := writeCounter.Add(1)
			req, err = http.NewRequest("POST", *baseURL+"/api/uploads", bytes.NewReader(uploadPayload))
			if err == nil {
				req.Header.Set("Content-Type", "image/png")
				req.Header.Set("X-Filename", fmt.Sprintf("bench-%d-%d.png", runTag, seq))
			}
		case "io_in_tx":
			uid := 1 + rng.Intn(5000)
			pid := 1 + rng.Intn(10000)
			body := fmt.Sprintf(`{"user_id":%d,"product_id":%d,"quantity":1,"delay_ms":%d}`, uid, pid, *ioDelayMs)
			req, err = http.NewRequest("POST", *baseURL+"/api/orders/with-io", bytes.NewBufferString(body))
			if err == nil {
				req.Header.Set("Content-Type", "application/json")
			}
		case "mixed_workload":
			// v4 realistic OLTP mix: 75% reads (65% simple + 10% search/complex), 15% writes (10% orders + 5% product insert), 10% updates
			roll := rng.Intn(1000)
			switch {
			case roll < 450:
				bucket = "read_small"
				id := 1 + rng.Intn(10000)
				req, err = http.NewRequest("GET", fmt.Sprintf("%s/api/products/%d", *baseURL, id), nil)
			case roll < 650:
				bucket = "read_small"
				off := rng.Intn(500) * 20
				req, err = http.NewRequest("GET", fmt.Sprintf("%s/api/products?limit=20&offset=%d", *baseURL, off), nil)
			case roll < 710:
				bucket = "read_complex"
				q := searchTerms[rng.Intn(len(searchTerms))]
				req, err = http.NewRequest("GET", fmt.Sprintf("%s/api/products/search?q=%s&limit=20", *baseURL, urlQueryEscape(q)), nil)
			case roll < 735:
				bucket = "read_complex"
				reg := regions[rng.Intn(len(regions))]
				cat := cats[rng.Intn(len(cats))]
				req, err = http.NewRequest("GET", fmt.Sprintf("%s/api/reports/orders?region=%s&category_slug=%s&status=confirmed&limit=50&offset=0", *baseURL, reg, cat), nil)
			case roll < 745:
				bucket = "read_complex"
				reg := regions[rng.Intn(len(regions))]
				req, err = http.NewRequest("GET", fmt.Sprintf("%s/api/reports/analytics?region=%s&status=confirmed", *baseURL, reg), nil)
			case roll < 750:
				bucket = "read_complex"
				tier := tiers[rng.Intn(len(tiers))]
				req, err = http.NewRequest("GET", fmt.Sprintf("%s/api/reports/top-products?tier=%s&limit=20", *baseURL, tier), nil)
			case roll < 850:
				bucket = "write"
				uid := 1 + rng.Intn(5000)
				pid := 1 + rng.Intn(10000)
				body := fmt.Sprintf(`{"user_id":%d,"product_id":%d,"quantity":1,"notes":"mixed-bench"}`, uid, pid)
				req, err = http.NewRequest("POST", *baseURL+"/api/orders", bytes.NewBufferString(body))
				if err == nil {
					req.Header.Set("Content-Type", "application/json")
				}
			case roll < 900:
				bucket = "write"
				seq := writeCounter.Add(1)
				body := fmt.Sprintf(`{"category_id":%d,"sku":"MIX-%d-%d","name":"Mixed Widget %d","description":"Precision wireless mixed workload item","price_cents":4999,"stock":500,"status":"active"}`,
					1+rng.Intn(50), runTag, seq, seq)
				req, err = http.NewRequest("POST", *baseURL+"/api/products", bytes.NewBufferString(body))
				if err == nil {
					req.Header.Set("Content-Type", "application/json")
				}
			default:
				bucket = "update"
				seq := writeCounter.Add(1)
				id := 1 + rng.Intn(10000)
				term := searchTerms[int(seq)%len(searchTerms)]
				body := fmt.Sprintf(`{"name":"Updated Product %d v%d","description":"Updated %s benchmark product","price_cents":%d,"stock":1000000,"status":"active"}`,
					id, seq, term, 1000+rng.Intn(50000))
				req, err = http.NewRequest("PUT", fmt.Sprintf("%s/api/products/%d", *baseURL, id), bytes.NewBufferString(body))
				if err == nil {
					req.Header.Set("Content-Type", "application/json")
				}
			}
		default:
			return nil, "", fmt.Errorf("unknown scenario: %s", *scenario)
		}
		if err != nil {
			return nil, bucket, err
		}
		if *hostHeader != "" {
			req.Host = *hostHeader
		}
		return req, bucket, nil
	}

	// Warmup phase
	if *warmup > 0 {
		runPhase(*concurrency, *warmup, client, makeReq, false)
	}

	if err := runHook("before-cmd", *beforeCmd); err != nil {
		fmt.Fprintf(os.Stderr, "%v\n", err)
		os.Exit(1)
	}

	// Measurement phase
	start := time.Now()
	stats := runPhase(*concurrency, *duration, client, makeReq, true)
	elapsed := time.Since(start).Seconds()
	if elapsed <= 0 {
		elapsed = 1e-9
	}

	if err := runHook("after-cmd", *afterCmd); err != nil {
		fmt.Fprintf(os.Stderr, "%v\n", err)
		os.Exit(1)
	}

	sort.Float64s(stats.latenciesMs)
	mean := 0.0
	if len(stats.latenciesMs) > 0 {
		sum := 0.0
		for _, v := range stats.latenciesMs {
			sum += v
		}
		mean = sum / float64(len(stats.latenciesMs))
	}

	var breakdown map[string]BucketReport
	if len(stats.buckets) > 0 {
		breakdown = make(map[string]BucketReport, len(stats.buckets))
		for name, b := range stats.buckets {
			sort.Float64s(b.latenciesMs)
			bMean := 0.0
			if len(b.latenciesMs) > 0 {
				sum := 0.0
				for _, v := range b.latenciesMs {
					sum += v
				}
				bMean = sum / float64(len(b.latenciesMs))
			}
			breakdown[name] = BucketReport{
				TotalReqs:     b.total,
				SuccessReqs:   b.success,
				ErrorReqs:     b.errors,
				CancelledReqs: b.cancelled,
				RPS:           round2(float64(b.total) / elapsed),
				SuccessRPS:    round2(float64(b.success) / elapsed),
				LatencyMsMean: round3(bMean),
				LatencyMsP50:  round3(percentile(b.latenciesMs, 50)),
				LatencyMsP95:  round3(percentile(b.latenciesMs, 95)),
				LatencyMsP99:  round3(percentile(b.latenciesMs, 99)),
			}
		}
	}

	rep := Report{
		Scenario:      *scenario,
		TargetURL:     *baseURL,
		Concurrency:   *concurrency,
		WarmupSec:     warmup.Seconds(),
		DurationSec:   round3(elapsed),
		TotalReqs:     stats.total,
		SuccessReqs:   stats.success,
		ErrorReqs:     stats.errors,
		CancelledReqs: stats.cancelled,
		StatusCounts:  stats.statusCounts,
		RPS:           round2(float64(stats.total) / elapsed),
		SuccessRPS:    round2(float64(stats.success) / elapsed),
		BytesRead:     stats.bytesRead,
		MBPerSec:      round2(float64(stats.bytesRead) / (1024 * 1024) / elapsed),
		LatencyMsMean: round3(mean),
		LatencyMsP50:  round3(percentile(stats.latenciesMs, 50)),
		LatencyMsP90:  round3(percentile(stats.latenciesMs, 90)),
		LatencyMsP95:  round3(percentile(stats.latenciesMs, 95)),
		LatencyMsP99:  round3(percentile(stats.latenciesMs, 99)),
		LatencyMsMax:  round3(percentile(stats.latenciesMs, 100)),
		Breakdown:     breakdown,
		SampleError:   stats.sampleErr,
	}

	out, _ := json.MarshalIndent(rep, "", "  ")
	if *outFile != "" {
		if err := os.WriteFile(*outFile, out, 0o644); err != nil {
			fmt.Fprintf(os.Stderr, "write out file: %v\n", err)
			os.Exit(1)
		}
	}
	fmt.Println(string(out))
}

type bucketStats struct {
	total       int64
	success     int64
	errors      int64
	cancelled   int64
	latenciesMs []float64
}

func runHook(label, cmdStr string) error {
	if cmdStr == "" {
		return nil
	}
	cmd := exec.Command("sh", "-c", cmdStr)
	cmd.Stdout = os.Stderr
	cmd.Stderr = os.Stderr
	if err := cmd.Run(); err != nil {
		return fmt.Errorf("%s failed: %w", label, err)
	}
	return nil
}

type phaseStats struct {
	total        int64
	success      int64
	errors       int64
	cancelled    int64
	bytesRead    int64
	statusCounts map[int]int64
	latenciesMs  []float64
	buckets      map[string]*bucketStats
	sampleErr    string
}

func runPhase(concurrency int, dur time.Duration, client *http.Client, makeReq func(*rand.Rand) (*http.Request, string, error), collect bool) phaseStats {
	ctx, cancel := context.WithTimeout(context.Background(), dur)
	defer cancel()

	var wg sync.WaitGroup
	var mu sync.Mutex
	agg := phaseStats{
		statusCounts: make(map[int]int64),
		buckets:      make(map[string]*bucketStats),
	}

	for w := 0; w < concurrency; w++ {
		wg.Add(1)
		go func(workerID int) {
			defer wg.Done()
			rng := rand.New(rand.NewSource(int64(1000+workerID) + time.Now().UnixNano()))
			localLat := make([]float64, 0, 2048)
			localStatus := make(map[int]int64)
			localBuckets := make(map[string]*bucketStats)
			var localTotal, localSuccess, localErrors, localCancelled, localBytes int64
			var localErr string

			getBucket := func(name string) *bucketStats {
				b := localBuckets[name]
				if b == nil {
					b = &bucketStats{latenciesMs: make([]float64, 0, 512)}
					localBuckets[name] = b
				}
				return b
			}

			for {
				if ctx.Err() != nil {
					break
				}
				req, bucket, err := makeReq(rng)
				if err != nil {
					localTotal++
					localErrors++
					if bucket != "" {
						b := getBucket(bucket)
						b.total++
						b.errors++
					}
					if localErr == "" {
						localErr = err.Error()
					}
					continue
				}
				req = req.WithContext(ctx)
				t0 := time.Now()
				resp, err := client.Do(req)
				if err != nil {
					if ctx.Err() != nil {
						localCancelled++
						if bucket != "" {
							getBucket(bucket).cancelled++
						}
						break
					}
					localTotal++
					localErrors++
					if bucket != "" {
						b := getBucket(bucket)
						b.total++
						b.errors++
					}
					if localErr == "" {
						localErr = err.Error()
					}
					continue
				}
				n, readErr := io.Copy(io.Discard, resp.Body)
				resp.Body.Close()
				dt := float64(time.Since(t0).Microseconds()) / 1000.0
				if ctx.Err() != nil && readErr != nil {
					localCancelled++
					if bucket != "" {
						getBucket(bucket).cancelled++
					}
					break
				}
				localTotal++
				localBytes += n
				localStatus[resp.StatusCode]++
				ok := resp.StatusCode >= 200 && resp.StatusCode < 300 && readErr == nil
				if ok {
					localSuccess++
				} else {
					localErrors++
					if localErr == "" {
						if readErr != nil {
							localErr = readErr.Error()
						} else {
							localErr = fmt.Sprintf("HTTP %d", resp.StatusCode)
						}
					}
				}
				if collect {
					if ok {
						localLat = append(localLat, dt)
					}
					if bucket != "" {
						b := getBucket(bucket)
						b.total++
						if ok {
							b.success++
							b.latenciesMs = append(b.latenciesMs, dt)
						} else {
							b.errors++
						}
					}
				}
			}

			if collect {
				mu.Lock()
				agg.total += localTotal
				agg.success += localSuccess
				agg.errors += localErrors
				agg.cancelled += localCancelled
				agg.bytesRead += localBytes
				for k, v := range localStatus {
					agg.statusCounts[k] += v
				}
				agg.latenciesMs = append(agg.latenciesMs, localLat...)
				for name, lb := range localBuckets {
					ab := agg.buckets[name]
					if ab == nil {
						ab = &bucketStats{}
						agg.buckets[name] = ab
					}
					ab.total += lb.total
					ab.success += lb.success
					ab.errors += lb.errors
					ab.cancelled += lb.cancelled
					ab.latenciesMs = append(ab.latenciesMs, lb.latenciesMs...)
				}
				if agg.sampleErr == "" && localErr != "" {
					agg.sampleErr = localErr
				}
				mu.Unlock()
			}
		}(w)
	}
	wg.Wait()
	if collect && agg.success == 0 && agg.cancelled > 0 {
		agg.errors += agg.cancelled
		if agg.sampleErr == "" {
			agg.sampleErr = fmt.Sprintf("%d in-flight requests timed out before %.1fs window elapsed", agg.cancelled, dur.Seconds())
		}
	}
	return agg
}

func makeUploadPayload(size int) []byte {
	buf := make([]byte, size)
	// PNG header bytes + deterministic content
	pngHeader := []byte{0x89, 'P', 'N', 'G', '\r', '\n', 0x1a, '\n'}
	copy(buf, pngHeader)
	rng := rand.New(rand.NewSource(99))
	rng.Read(buf[len(pngHeader):])
	return buf
}

func urlQueryEscape(s string) string {
	var b bytes.Buffer
	for i := 0; i < len(s); i++ {
		if s[i] == ' ' {
			b.WriteString("%20")
		} else {
			b.WriteByte(s[i])
		}
	}
	return b.String()
}

func percentile(sorted []float64, p float64) float64 {
	if len(sorted) == 0 {
		return 0
	}
	if p >= 100 {
		return sorted[len(sorted)-1]
	}
	idx := int(math.Ceil((p/100.0)*float64(len(sorted)))) - 1
	if idx < 0 {
		idx = 0
	}
	if idx >= len(sorted) {
		idx = len(sorted) - 1
	}
	return sorted[idx]
}

func round2(v float64) float64 { return math.Round(v*100) / 100 }
func round3(v float64) float64 { return math.Round(v*1000) / 1000 }
