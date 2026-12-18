# ManyBench Aggregated Results


## Scenario: `crud_read`

| Run | Stack | DB | Net | API Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Mem Peak (MB) | VM CPU % | Errs |
|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `go-gin_sqlite_loopback_500m` | go-gin | sqlite | loopback | 500m | 3703.1 | 3.74 | 63.21 | 0.461 | 0.000 | 135.4 | 49.0 | 47.8% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | loopback | 500m | 3654.3 | 3.67 | 63.59 | 0.466 | 0.000 | 137.4 | 49.1 | 49.9% | 0 |
| `node-express_sqlite_loopback_500m` | node-express | sqlite | loopback | 500m | 2184.6 | 8.49 | 58.23 | 0.470 | 0.000 | 230.6 | 52.1 | 47.7% | 0 |
| `node-nestjs_sqlite_loopback_500m` | node-nestjs | sqlite | loopback | 500m | 1099.4 | 14.79 | 97.23 | 0.448 | 0.000 | 456.9 | 147.8 | 39.3% | 0 |

## Scenario: `crud_write`

| Run | Stack | DB | Net | API Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Mem Peak (MB) | VM CPU % | Errs |
|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `go-gin_sqlite_loopback_500m` | go-gin | sqlite | loopback | 500m | 904.8 | 7.74 | 89.81 | 0.451 | 0.000 | 550.7 | 64.8 | 46.5% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | loopback | 500m | 879.2 | 6.95 | 99.38 | 0.451 | 0.000 | 566.2 | 49.1 | 44.2% | 0 |
| `node-express_sqlite_loopback_500m` | node-express | sqlite | loopback | 500m | 815.9 | 9.06 | 97.78 | 0.443 | 0.000 | 588.1 | 62.5 | 44.2% | 0 |
| `node-nestjs_sqlite_loopback_500m` | node-nestjs | sqlite | loopback | 500m | 454.7 | 16.51 | 121.54 | 0.460 | 0.000 | 1089.8 | 169.8 | 37.9% | 0 |

## Scenario: `fts_search`

| Run | Stack | DB | Net | API Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Mem Peak (MB) | VM CPU % | Errs |
|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `node-nestjs_sqlite_loopback_500m` | node-nestjs | sqlite | loopback | 500m | 410.1 | 74.32 | 108.85 | 0.467 | 0.000 | 1229.1 | 169.9 | 35.7% | 0 |
| `node-express_sqlite_loopback_500m` | node-express | sqlite | loopback | 500m | 375.8 | 77.43 | 115.34 | 0.470 | 0.000 | 1339.8 | 62.5 | 36.0% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | loopback | 500m | 166.5 | 107.16 | 492.96 | 0.453 | 0.000 | 3033.9 | 61.0 | 35.6% | 0 |
| `go-gin_sqlite_loopback_500m` | go-gin | sqlite | loopback | 500m | 108.7 | 190.53 | 712.32 | 0.469 | 0.000 | 4641.2 | 64.8 | 31.9% | 0 |

## Scenario: `tx_orders`

| Run | Stack | DB | Net | API Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Mem Peak (MB) | VM CPU % | Errs |
|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `node-express_sqlite_loopback_500m` | node-express | sqlite | loopback | 500m | 794.0 | 14.80 | 78.71 | 0.437 | 0.000 | 629.2 | 68.3 | 43.7% | 0 |
| `node-nestjs_sqlite_loopback_500m` | node-nestjs | sqlite | loopback | 500m | 762.9 | 16.59 | 88.67 | 0.463 | 0.000 | 653.6 | 170.6 | 44.7% | 0 |
| `go-gin_sqlite_loopback_500m` | go-gin | sqlite | loopback | 500m | 740.2 | 15.05 | 134.62 | 0.461 | 0.000 | 677.8 | 64.8 | 46.5% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | loopback | 500m | 697.8 | 16.24 | 149.74 | 0.459 | 0.000 | 716.0 | 61.0 | 45.9% | 0 |

## Scenario: `join_report`

| Run | Stack | DB | Net | API Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Mem Peak (MB) | VM CPU % | Errs |
|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `node-express_sqlite_loopback_500m` | node-express | sqlite | loopback | 500m | 469.6 | 17.68 | 82.23 | 0.462 | 0.000 | 1069.4 | 72.8 | 37.2% | 0 |
| `node-nestjs_sqlite_loopback_500m` | node-nestjs | sqlite | loopback | 500m | 411.9 | 20.33 | 88.94 | 0.460 | 0.000 | 1222.7 | 170.6 | 37.4% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | loopback | 500m | 202.0 | 89.20 | 207.59 | 0.446 | 0.000 | 2497.6 | 129.6 | 34.0% | 0 |
| `go-gin_sqlite_loopback_500m` | go-gin | sqlite | loopback | 500m | 195.1 | 90.77 | 207.80 | 0.463 | 0.000 | 2582.6 | 126.7 | 32.3% | 0 |

## Scenario: `csv_export`

| Run | Stack | DB | Net | API Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Mem Peak (MB) | VM CPU % | Errs |
|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `node-nestjs_sqlite_loopback_500m` | node-nestjs | sqlite | loopback | 500m | 1.4 | 2678.13 | 4689.78 | 0.481 | 0.000 | 347093.6 | 185.5 | 32.4% | 0 |
| `node-express_sqlite_loopback_500m` | node-express | sqlite | loopback | 500m | 1.1 | 3504.51 | 5252.82 | 0.476 | 0.000 | 460095.2 | 96.0 | 33.4% | 0 |
| `go-gin_sqlite_loopback_500m` | go-gin | sqlite | loopback | 500m | 1.0 | 3691.08 | 3903.43 | 0.455 | 0.000 | 500085.6 | 126.7 | 31.7% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | loopback | 500m | 0.9 | 3991.79 | 4164.75 | 0.476 | 0.000 | 527526.4 | 129.6 | 36.0% | 0 |

## Scenario: `image_upload`

| Run | Stack | DB | Net | API Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Mem Peak (MB) | VM CPU % | Errs |
|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | loopback | 500m | 255.4 | 5.76 | 687.39 | 0.208 | 0.000 | 885.0 | 515.9 | 29.4% | 0 |
| `go-gin_sqlite_loopback_500m` | go-gin | sqlite | loopback | 500m | 180.7 | 8.44 | 858.91 | 0.220 | 0.000 | 1340.8 | 514.0 | 25.7% | 0 |
| `node-express_sqlite_loopback_500m` | node-express | sqlite | loopback | 500m | 177.3 | 11.23 | 702.97 | 0.310 | 0.000 | 1904.3 | 513.5 | 29.4% | 0 |
| `node-nestjs_sqlite_loopback_500m` | node-nestjs | sqlite | loopback | 500m | 0.0 | 12.78 | 144.85 | 0.311 | 0.000 | 1538.6 | 513.3 | 37.6% | 2616 |

## Scenario: `io_in_tx`

| Run | Stack | DB | Net | API Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Mem Peak (MB) | VM CPU % | Errs |
|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | loopback | 500m | 36.8 | 451.00 | 2418.63 | 0.042 | 0.000 | 1251.2 | 515.9 | 13.2% | 0 |
| `go-gin_sqlite_loopback_500m` | go-gin | sqlite | loopback | 500m | 36.6 | 424.88 | 2578.12 | 0.044 | 0.000 | 1290.2 | 514.0 | 12.7% | 0 |
| `node-express_sqlite_loopback_500m` | node-express | sqlite | loopback | 500m | 35.8 | 655.66 | 708.19 | 0.086 | 0.000 | 2775.1 | 513.5 | 14.1% | 0 |
| `node-nestjs_sqlite_loopback_500m` | node-nestjs | sqlite | loopback | 500m | 0.0 | 16.80 | 61.65 | 0.460 | 0.000 | 445.5 | 513.3 | 73.0% | 13451 |
