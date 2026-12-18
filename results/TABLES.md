# ManyBench Aggregated Results


## Scenario: `crud_read`

| Run | Stack | DB | Net | API Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Mem Peak (MB) | VM CPU % | Errs |
|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | loopback | 1000m | 11052.9 | 2.63 | 7.61 | 0.656 | 0.000 | 64.4 | 25.3 | 85.1% | 0 |
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | loopback | 1000m | 7244.8 | 3.61 | 16.54 | 0.892 | 0.000 | 134.0 | 48.6 | 86.0% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | loopback | 500m | 7091.8 | 2.78 | 43.00 | 0.454 | 0.000 | 70.5 | 25.2 | 59.9% | 0 |
| `go-gin_sqlite_loopback_500m` | go-gin | sqlite | loopback | 500m | 3703.1 | 3.74 | 63.21 | 0.461 | 0.000 | 135.4 | 49.0 | 47.8% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | loopback | 500m | 3654.3 | 3.67 | 63.59 | 0.466 | 0.000 | 137.4 | 49.1 | 49.9% | 0 |
| `node-express_sqlite_loopback_1000m` | node-express | sqlite | loopback | 1000m | 3607.3 | 8.07 | 18.46 | 0.738 | 0.000 | 219.8 | 56.0 | 68.3% | 0 |
| `node-express_sqlite_loopback_500m` | node-express | sqlite | loopback | 500m | 2184.6 | 8.49 | 58.23 | 0.470 | 0.000 | 230.6 | 52.1 | 47.7% | 0 |
| `node-nestjs_sqlite_loopback_500m` | node-nestjs | sqlite | loopback | 500m | 1099.4 | 14.79 | 97.23 | 0.448 | 0.000 | 456.9 | 147.8 | 39.3% | 0 |

## Scenario: `crud_write`

| Run | Stack | DB | Net | API Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Mem Peak (MB) | VM CPU % | Errs |
|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | loopback | 1000m | 1062.9 | 6.54 | 73.40 | 0.574 | 0.000 | 586.8 | 48.6 | 54.1% | 0 |
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | loopback | 1000m | 1056.1 | 9.31 | 58.16 | 0.376 | 0.000 | 382.7 | 39.3 | 48.2% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | loopback | 500m | 1051.3 | 9.36 | 57.31 | 0.380 | 0.000 | 388.9 | 39.6 | 46.1% | 0 |
| `node-express_sqlite_loopback_1000m` | node-express | sqlite | loopback | 1000m | 979.9 | 8.74 | 59.12 | 0.522 | 0.000 | 581.8 | 65.3 | 48.8% | 0 |
| `go-gin_sqlite_loopback_500m` | go-gin | sqlite | loopback | 500m | 904.8 | 7.74 | 89.81 | 0.451 | 0.000 | 550.7 | 64.8 | 46.5% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | loopback | 500m | 879.2 | 6.95 | 99.38 | 0.451 | 0.000 | 566.2 | 49.1 | 44.2% | 0 |
| `node-express_sqlite_loopback_500m` | node-express | sqlite | loopback | 500m | 815.9 | 9.06 | 97.78 | 0.443 | 0.000 | 588.1 | 62.5 | 44.2% | 0 |
| `node-nestjs_sqlite_loopback_500m` | node-nestjs | sqlite | loopback | 500m | 454.7 | 16.51 | 121.54 | 0.460 | 0.000 | 1089.8 | 169.8 | 37.9% | 0 |

## Scenario: `fts_search`

| Run | Stack | DB | Net | API Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Mem Peak (MB) | VM CPU % | Errs |
|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `node-express_sqlite_loopback_1000m` | node-express | sqlite | loopback | 1000m | 833.6 | 27.67 | 55.72 | 0.870 | 0.000 | 1130.4 | 65.5 | 58.5% | 0 |
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | loopback | 1000m | 444.6 | 60.30 | 84.53 | 0.928 | 0.000 | 2264.1 | 39.3 | 58.0% | 0 |
| `node-nestjs_sqlite_loopback_500m` | node-nestjs | sqlite | loopback | 500m | 410.1 | 74.32 | 108.85 | 0.467 | 0.000 | 1229.1 | 169.9 | 35.7% | 0 |
| `node-express_sqlite_loopback_500m` | node-express | sqlite | loopback | 500m | 375.8 | 77.43 | 115.34 | 0.470 | 0.000 | 1339.8 | 62.5 | 36.0% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | loopback | 500m | 298.9 | 93.41 | 109.53 | 0.460 | 0.000 | 1688.3 | 39.6 | 35.0% | 0 |
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | loopback | 1000m | 275.0 | 79.84 | 289.82 | 0.895 | 0.000 | 3634.7 | 60.6 | 56.8% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | loopback | 500m | 166.5 | 107.16 | 492.96 | 0.453 | 0.000 | 3033.9 | 61.0 | 35.6% | 0 |
| `go-gin_sqlite_loopback_500m` | go-gin | sqlite | loopback | 500m | 108.7 | 190.53 | 712.32 | 0.469 | 0.000 | 4641.2 | 64.8 | 31.9% | 0 |

## Scenario: `tx_orders`

| Run | Stack | DB | Net | API Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Mem Peak (MB) | VM CPU % | Errs |
|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | loopback | 1000m | 840.2 | 14.75 | 73.03 | 0.405 | 0.000 | 522.8 | 43.5 | 47.2% | 0 |
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | loopback | 1000m | 836.7 | 12.78 | 118.24 | 0.542 | 0.000 | 708.1 | 60.6 | 53.0% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | loopback | 500m | 833.5 | 14.57 | 70.94 | 0.398 | 0.000 | 516.7 | 44.0 | 45.9% | 0 |
| `node-express_sqlite_loopback_1000m` | node-express | sqlite | loopback | 1000m | 818.1 | 14.40 | 77.62 | 0.488 | 0.000 | 643.2 | 69.5 | 47.0% | 0 |
| `node-express_sqlite_loopback_500m` | node-express | sqlite | loopback | 500m | 794.0 | 14.80 | 78.71 | 0.437 | 0.000 | 629.2 | 68.3 | 43.7% | 0 |
| `node-nestjs_sqlite_loopback_500m` | node-nestjs | sqlite | loopback | 500m | 762.9 | 16.59 | 88.67 | 0.463 | 0.000 | 653.6 | 170.6 | 44.7% | 0 |
| `go-gin_sqlite_loopback_500m` | go-gin | sqlite | loopback | 500m | 740.2 | 15.05 | 134.62 | 0.461 | 0.000 | 677.8 | 64.8 | 46.5% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | loopback | 500m | 697.8 | 16.24 | 149.74 | 0.459 | 0.000 | 716.0 | 61.0 | 45.9% | 0 |

## Scenario: `join_report`

| Run | Stack | DB | Net | API Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Mem Peak (MB) | VM CPU % | Errs |
|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `node-express_sqlite_loopback_1000m` | node-express | sqlite | loopback | 1000m | 894.3 | 16.70 | 34.50 | 0.848 | 0.000 | 1030.4 | 75.0 | 60.5% | 0 |
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | loopback | 1000m | 499.9 | 24.88 | 65.05 | 0.933 | 0.000 | 2004.1 | 78.8 | 59.2% | 0 |
| `node-express_sqlite_loopback_500m` | node-express | sqlite | loopback | 500m | 469.6 | 17.68 | 82.23 | 0.462 | 0.000 | 1069.4 | 72.8 | 37.2% | 0 |
| `node-nestjs_sqlite_loopback_500m` | node-nestjs | sqlite | loopback | 500m | 411.9 | 20.33 | 88.94 | 0.460 | 0.000 | 1222.7 | 170.6 | 37.4% | 0 |
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | loopback | 1000m | 401.7 | 28.53 | 105.98 | 0.877 | 0.000 | 2496.3 | 135.6 | 56.2% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | loopback | 500m | 253.1 | 84.51 | 103.78 | 0.467 | 0.000 | 1990.6 | 78.6 | 35.0% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | loopback | 500m | 202.0 | 89.20 | 207.59 | 0.446 | 0.000 | 2497.6 | 129.6 | 34.0% | 0 |
| `go-gin_sqlite_loopback_500m` | go-gin | sqlite | loopback | 500m | 195.1 | 90.77 | 207.80 | 0.463 | 0.000 | 2582.6 | 126.7 | 32.3% | 0 |

## Scenario: `csv_export`

| Run | Stack | DB | Net | API Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Mem Peak (MB) | VM CPU % | Errs |
|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `node-express_sqlite_loopback_1000m` | node-express | sqlite | loopback | 1000m | 2.3 | 1704.89 | 2983.79 | 0.954 | 0.000 | 434948.8 | 96.7 | 56.9% | 0 |
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | loopback | 1000m | 2.0 | 1957.33 | 2085.27 | 0.950 | 0.000 | 498610.4 | 135.6 | 63.6% | 0 |
| `node-nestjs_sqlite_loopback_500m` | node-nestjs | sqlite | loopback | 500m | 1.4 | 2678.13 | 4689.78 | 0.481 | 0.000 | 347093.6 | 185.5 | 32.4% | 0 |
| `node-express_sqlite_loopback_500m` | node-express | sqlite | loopback | 500m | 1.1 | 3504.51 | 5252.82 | 0.476 | 0.000 | 460095.2 | 96.0 | 33.4% | 0 |
| `go-gin_sqlite_loopback_500m` | go-gin | sqlite | loopback | 500m | 1.0 | 3691.08 | 3903.43 | 0.455 | 0.000 | 500085.6 | 126.7 | 31.7% | 0 |
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | loopback | 1000m | 1.0 | 3943.74 | 4941.14 | 0.945 | 0.000 | 994725.1 | 93.1 | 62.2% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | loopback | 500m | 0.9 | 3991.79 | 4164.75 | 0.476 | 0.000 | 527526.4 | 129.6 | 36.0% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | loopback | 500m | 0.4 | 8122.44 | 8680.51 | 0.478 | 0.000 | 1267505.9 | 92.5 | 34.4% | 0 |

## Scenario: `image_upload`

| Run | Stack | DB | Net | API Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Mem Peak (MB) | VM CPU % | Errs |
|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | loopback | 1000m | 321.8 | 5.54 | 36.40 | 0.268 | 0.000 | 903.2 | 514.3 | 32.7% | 0 |
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | loopback | 1000m | 308.3 | 13.03 | 376.13 | 0.440 | 0.000 | 1540.2 | 513.9 | 43.0% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | loopback | 500m | 255.4 | 5.76 | 687.39 | 0.208 | 0.000 | 885.0 | 515.9 | 29.4% | 0 |
| `node-express_sqlite_loopback_1000m` | node-express | sqlite | loopback | 1000m | 247.0 | 10.39 | 822.68 | 0.438 | 0.000 | 1928.3 | 513.8 | 37.8% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | loopback | 500m | 212.8 | 13.40 | 385.73 | 0.306 | 0.000 | 1573.0 | 513.7 | 33.1% | 0 |
| `go-gin_sqlite_loopback_500m` | go-gin | sqlite | loopback | 500m | 180.7 | 8.44 | 858.91 | 0.220 | 0.000 | 1340.8 | 514.0 | 25.7% | 0 |
| `node-express_sqlite_loopback_500m` | node-express | sqlite | loopback | 500m | 177.3 | 11.23 | 702.97 | 0.310 | 0.000 | 1904.3 | 513.5 | 29.4% | 0 |
| `node-nestjs_sqlite_loopback_500m` | node-nestjs | sqlite | loopback | 500m | 0.0 | 12.78 | 144.85 | 0.311 | 0.000 | 1538.6 | 513.3 | 37.6% | 2616 |

## Scenario: `io_in_tx`

| Run | Stack | DB | Net | API Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Mem Peak (MB) | VM CPU % | Errs |
|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | loopback | 500m | 36.8 | 638.68 | 690.72 | 0.032 | 0.000 | 932.0 | 513.7 | 11.2% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | loopback | 500m | 36.8 | 451.00 | 2418.63 | 0.042 | 0.000 | 1251.2 | 515.9 | 13.2% | 0 |
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | loopback | 1000m | 36.7 | 448.95 | 2542.74 | 0.043 | 0.000 | 1271.8 | 514.3 | 11.3% | 0 |
| `go-gin_sqlite_loopback_500m` | go-gin | sqlite | loopback | 500m | 36.6 | 424.88 | 2578.12 | 0.044 | 0.000 | 1290.2 | 514.0 | 12.7% | 0 |
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | loopback | 1000m | 36.6 | 639.89 | 709.57 | 0.032 | 0.000 | 935.0 | 513.9 | 11.8% | 0 |
| `node-express_sqlite_loopback_500m` | node-express | sqlite | loopback | 500m | 35.8 | 655.66 | 708.19 | 0.086 | 0.000 | 2775.1 | 513.5 | 14.1% | 0 |
| `node-express_sqlite_loopback_1000m` | node-express | sqlite | loopback | 1000m | 35.7 | 659.59 | 712.90 | 0.093 | 0.000 | 2785.4 | 513.8 | 15.2% | 0 |
| `node-nestjs_sqlite_loopback_500m` | node-nestjs | sqlite | loopback | 500m | 0.0 | 16.80 | 61.65 | 0.460 | 0.000 | 445.5 | 513.3 | 73.0% | 13451 |
