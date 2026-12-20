# ManyBench Aggregated Results


## Scenario: `mixed_workload`

| Run | Stack | DB | Mode | Net | Pod Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Anon (MB) | DB Mem (MB) | VM CPU % | Errs |
|---|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `rust-poem_sqlite-full_loopback_1000m` | rust-poem | sqlite | full | loopback | 1000m | 200.3 | 103.69 | 971.64 | 0.987 | 0.000 | 5038.1 | 32.8 | 0.0 | 66.4% | 0 |
| `rust-poem_sqlite-batch_loopback_1000m` | rust-poem | sqlite | batch | loopback | 1000m | 195.3 | 104.86 | 1029.52 | 0.996 | 0.000 | 5150.3 | 32.5 | 0.0 | 58.9% | 0 |
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | durable | loopback | 1000m | 194.8 | 112.77 | 1016.68 | 0.992 | 0.000 | 5162.0 | 36.8 | 0.0 | 59.2% | 0 |
| `rust-poem_sqlite-batch-full_loopback_1000m` | rust-poem | sqlite | batch-full | loopback | 1000m | 191.9 | 102.97 | 991.95 | 0.993 | 0.000 | 5251.5 | 32.9 | 0.0 | 61.5% | 0 |
| `go-stdlib_sqlite-full_loopback_1000m` | go-stdlib | sqlite | full | loopback | 1000m | 128.4 | 99.73 | 1704.72 | 0.988 | 0.000 | 7793.0 | 30.0 | 0.0 | 62.7% | 0 |
| `go-stdlib_sqlite-batch_loopback_1000m` | go-stdlib | sqlite | batch | loopback | 1000m | 127.3 | 96.11 | 1721.84 | 0.995 | 0.000 | 7854.1 | 30.4 | 0.0 | 58.3% | 0 |
| `go-stdlib_sqlite-batch-full_loopback_1000m` | go-stdlib | sqlite | batch-full | loopback | 1000m | 122.1 | 100.02 | 1839.95 | 0.985 | 0.000 | 8206.0 | 30.6 | 0.0 | 59.7% | 0 |
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | durable | loopback | 1000m | 109.6 | 105.68 | 1951.19 | 0.995 | 0.000 | 9138.2 | 33.6 | 0.0 | 58.8% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | durable | loopback | 500m | 108.7 | 205.13 | 1889.79 | 0.500 | 0.000 | 4637.5 | 32.5 | 0.0 | 33.0% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | durable | loopback | 500m | 70.0 | 196.89 | 3296.51 | 0.496 | 0.000 | 7171.6 | 28.1 | 0.0 | 31.9% | 0 |

## Scenario: `crud_read`

| Run | Stack | DB | Mode | Net | Pod Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Anon (MB) | DB Mem (MB) | VM CPU % | Errs |
|---|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | durable | loopback | 1000m | 11078.0 | 2.63 | 7.20 | 0.715 | 0.000 | 65.4 | 6.3 | 0.0 | 90.7% | 0 |
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | durable | loopback | 1000m | 7504.8 | 3.50 | 16.18 | 0.953 | 0.000 | 129.6 | 10.8 | 0.0 | 90.2% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | durable | loopback | 500m | 7086.1 | 2.73 | 28.53 | 0.490 | 0.000 | 70.2 | 6.8 | 0.0 | 60.9% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | durable | loopback | 500m | 3897.2 | 3.58 | 62.74 | 0.491 | 0.000 | 128.4 | 10.8 | 0.0 | 49.0% | 0 |

## Scenario: `fts_search`

| Run | Stack | DB | Mode | Net | Pod Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Anon (MB) | DB Mem (MB) | VM CPU % | Errs |
|---|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | durable | loopback | 1000m | 684.5 | 30.36 | 66.59 | 0.962 | 0.000 | 1460.5 | 7.3 | 0.0 | 61.5% | 0 |
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | durable | loopback | 1000m | 455.2 | 45.38 | 174.39 | 0.987 | 0.000 | 2202.7 | 10.2 | 0.0 | 62.5% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | durable | loopback | 500m | 339.2 | 88.78 | 100.82 | 0.477 | 0.000 | 1473.6 | 7.6 | 0.0 | 32.9% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | durable | loopback | 500m | 225.4 | 96.73 | 309.35 | 0.490 | 0.000 | 2225.3 | 10.3 | 0.0 | 33.1% | 0 |

## Scenario: `join_report`

| Run | Stack | DB | Mode | Net | Pod Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Anon (MB) | DB Mem (MB) | VM CPU % | Errs |
|---|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | durable | loopback | 1000m | 646.0 | 20.98 | 51.53 | 0.971 | 0.000 | 1545.3 | 9.1 | 0.0 | 63.0% | 0 |
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | durable | loopback | 1000m | 597.2 | 18.78 | 99.31 | 0.959 | 0.000 | 1667.8 | 10.9 | 0.0 | 63.8% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | durable | loopback | 500m | 338.6 | 48.81 | 89.99 | 0.488 | 0.000 | 1471.7 | 8.7 | 0.0 | 34.5% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | durable | loopback | 500m | 294.4 | 72.79 | 191.56 | 0.490 | 0.000 | 1701.3 | 10.8 | 0.0 | 34.8% | 0 |

## Scenario: `analytics_report`

| Run | Stack | DB | Mode | Net | Pod Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Anon (MB) | DB Mem (MB) | VM CPU % | Errs |
|---|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | durable | loopback | 1000m | 47.3 | 331.20 | 415.46 | 1.000 | 0.000 | 21653.1 | 11.9 | 0.0 | 57.2% | 0 |
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | durable | loopback | 1000m | 28.9 | 467.32 | 1511.45 | 0.988 | 0.000 | 34803.4 | 9.3 | 0.0 | 58.0% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | durable | loopback | 500m | 23.7 | 668.58 | 815.52 | 0.507 | 0.000 | 21983.3 | 11.3 | 0.0 | 34.9% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | durable | loopback | 500m | 14.2 | 985.39 | 2196.90 | 0.488 | 0.000 | 35334.6 | 9.2 | 0.0 | 30.9% | 0 |

## Scenario: `top_products`

| Run | Stack | DB | Mode | Net | Pod Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Anon (MB) | DB Mem (MB) | VM CPU % | Errs |
|---|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | durable | loopback | 1000m | 9.8 | 1494.45 | 2560.95 | 0.988 | 0.000 | 103134.3 | 19.5 | 0.0 | 58.4% | 0 |
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | durable | loopback | 1000m | 6.2 | 2059.03 | 4848.34 | 0.972 | 0.000 | 160794.6 | 8.7 | 0.0 | 57.5% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | durable | loopback | 500m | 4.3 | 3003.25 | 5150.40 | 0.504 | 0.000 | 116324.4 | 18.9 | 0.0 | 32.2% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | durable | loopback | 500m | 2.9 | 3593.95 | 10408.13 | 0.491 | 0.000 | 173279.6 | 8.8 | 0.0 | 30.3% | 0 |

## Scenario: `csv_export`

| Run | Stack | DB | Mode | Net | Pod Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Anon (MB) | DB Mem (MB) | VM CPU % | Errs |
|---|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | durable | loopback | 1000m | 2.9 | 1352.37 | 1636.27 | 0.986 | 0.000 | 344193.3 | 9.8 | 0.0 | 59.2% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | durable | loopback | 500m | 1.4 | 2699.60 | 3225.03 | 0.494 | 0.000 | 357699.6 | 9.6 | 0.0 | 32.2% | 0 |
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | durable | loopback | 1000m | 0.9 | 3936.40 | 5380.53 | 0.991 | 0.000 | 1112382.6 | 19.7 | 0.0 | 60.3% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | durable | loopback | 500m | 0.4 | 8215.87 | 9550.49 | 0.494 | 0.000 | 1255070.6 | 20.5 | 0.0 | 32.1% | 0 |

## Scenario: `crud_write`

| Run | Stack | DB | Mode | Net | Pod Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Anon (MB) | DB Mem (MB) | VM CPU % | Errs |
|---|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `rust-poem_sqlite-batch_loopback_1000m` | rust-poem | sqlite | batch | loopback | 1000m | 2661.2 | 5.08 | 18.71 | 0.480 | 0.000 | 182.7 | 37.1 | 0.0 | 48.1% | 0 |
| `go-stdlib_sqlite-batch_loopback_1000m` | go-stdlib | sqlite | batch | loopback | 1000m | 2216.7 | 5.40 | 15.52 | 0.581 | 0.000 | 273.8 | 30.0 | 0.0 | 48.8% | 0 |
| `rust-poem_sqlite-batch-full_loopback_1000m` | rust-poem | sqlite | batch-full | loopback | 1000m | 1489.6 | 10.43 | 17.67 | 0.318 | 0.000 | 222.6 | 35.4 | 0.0 | 39.1% | 0 |
| `go-stdlib_sqlite-batch-full_loopback_1000m` | go-stdlib | sqlite | batch-full | loopback | 1000m | 1416.4 | 10.81 | 20.05 | 0.449 | 0.000 | 322.7 | 30.4 | 0.0 | 44.2% | 0 |
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | durable | loopback | 1000m | 1373.2 | 7.62 | 33.03 | 0.456 | 0.000 | 341.3 | 39.8 | 0.0 | 49.1% | 0 |
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | durable | loopback | 1000m | 1302.8 | 6.36 | 53.52 | 0.663 | 0.000 | 514.8 | 25.6 | 0.0 | 55.6% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | durable | loopback | 500m | 1067.0 | 7.69 | 33.89 | 0.352 | 0.000 | 336.7 | 36.5 | 0.0 | 39.0% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | durable | loopback | 500m | 937.3 | 7.63 | 86.27 | 0.464 | 0.000 | 505.7 | 27.8 | 0.0 | 43.3% | 0 |
| `rust-poem_sqlite-full_loopback_1000m` | rust-poem | sqlite | full | loopback | 1000m | 221.1 | 71.31 | 92.26 | 0.162 | 0.000 | 749.9 | 33.6 | 0.0 | 22.6% | 0 |
| `go-stdlib_sqlite-full_loopback_1000m` | go-stdlib | sqlite | full | loopback | 1000m | 215.8 | 54.07 | 306.49 | 0.216 | 0.000 | 1000.6 | 29.9 | 0.0 | 23.9% | 0 |

## Scenario: `tx_orders`

| Run | Stack | DB | Mode | Net | Pod Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Anon (MB) | DB Mem (MB) | VM CPU % | Errs |
|---|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `go-stdlib_sqlite-batch_loopback_1000m` | go-stdlib | sqlite | batch | loopback | 1000m | 2620.8 | 6.60 | 21.58 | 0.593 | 0.000 | 235.7 | 37.5 | 0.0 | 51.2% | 0 |
| `rust-poem_sqlite-batch_loopback_1000m` | rust-poem | sqlite | batch | loopback | 1000m | 2148.2 | 6.47 | 49.16 | 0.387 | 0.000 | 187.5 | 42.2 | 0.0 | 42.5% | 0 |
| `rust-poem_sqlite-batch-full_loopback_1000m` | rust-poem | sqlite | batch-full | loopback | 1000m | 1839.9 | 12.60 | 22.28 | 0.373 | 0.000 | 208.2 | 40.6 | 0.0 | 41.9% | 0 |
| `go-stdlib_sqlite-batch-full_loopback_1000m` | go-stdlib | sqlite | batch-full | loopback | 1000m | 1800.9 | 12.46 | 22.22 | 0.454 | 0.000 | 255.1 | 32.4 | 0.0 | 46.0% | 0 |
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | durable | loopback | 1000m | 1399.6 | 9.26 | 73.10 | 0.650 | 0.000 | 478.9 | 32.0 | 0.0 | 57.0% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | durable | loopback | 500m | 1211.3 | 13.43 | 62.24 | 0.444 | 0.000 | 380.1 | 39.2 | 0.0 | 46.4% | 0 |
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | durable | loopback | 1000m | 1009.4 | 12.50 | 31.78 | 0.360 | 0.000 | 369.7 | 43.1 | 0.0 | 39.2% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | durable | loopback | 500m | 495.6 | 19.97 | 384.94 | 0.271 | 0.000 | 562.1 | 28.3 | 0.0 | 30.1% | 0 |
| `rust-poem_sqlite-full_loopback_1000m` | rust-poem | sqlite | full | loopback | 1000m | 226.0 | 104.09 | 162.36 | 0.163 | 0.000 | 733.9 | 33.6 | 0.0 | 25.3% | 0 |
| `go-stdlib_sqlite-full_loopback_1000m` | go-stdlib | sqlite | full | loopback | 1000m | 224.4 | 72.66 | 493.91 | 0.196 | 0.000 | 875.4 | 30.2 | 0.0 | 23.8% | 0 |

## Scenario: `io_in_tx`

| Run | Stack | DB | Mode | Net | Pod Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Anon (MB) | DB Mem (MB) | VM CPU % | Errs |
|---|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | durable | loopback | 500m | 37.8 | 446.57 | 2555.21 | 0.037 | 0.000 | 992.5 | 27.9 | 0.0 | 10.2% | 0 |
| `rust-poem_sqlite-batch_loopback_1000m` | rust-poem | sqlite | batch | loopback | 1000m | 36.3 | 634.79 | 919.83 | 0.028 | 0.000 | 770.3 | 42.4 | 0.0 | 9.9% | 0 |
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | durable | loopback | 1000m | 34.5 | 478.51 | 2660.14 | 0.043 | 0.000 | 1309.5 | 32.1 | 0.0 | 11.8% | 0 |
| `go-stdlib_sqlite-batch_loopback_1000m` | go-stdlib | sqlite | batch | loopback | 1000m | 34.1 | 502.90 | 2900.49 | 0.045 | 0.000 | 1341.4 | 37.6 | 0.0 | 11.7% | 0 |
| `go-stdlib_sqlite-full_loopback_1000m` | go-stdlib | sqlite | full | loopback | 1000m | 33.2 | 452.49 | 3110.75 | 0.051 | 0.000 | 1555.1 | 30.2 | 0.0 | 13.7% | 0 |
| `go-stdlib_sqlite-batch-full_loopback_1000m` | go-stdlib | sqlite | batch-full | loopback | 1000m | 32.5 | 512.32 | 2664.20 | 0.051 | 0.000 | 1637.0 | 32.2 | 0.0 | 14.4% | 0 |
| `rust-poem_sqlite-full_loopback_1000m` | rust-poem | sqlite | full | loopback | 1000m | 32.3 | 727.04 | 847.23 | 0.039 | 0.000 | 1250.7 | 33.6 | 0.0 | 13.4% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | durable | loopback | 500m | 32.2 | 716.25 | 951.53 | 0.033 | 0.000 | 1051.1 | 39.3 | 0.0 | 14.3% | 0 |
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | durable | loopback | 1000m | 31.9 | 713.43 | 1092.40 | 0.033 | 0.000 | 1056.9 | 43.2 | 0.0 | 12.4% | 0 |
| `rust-poem_sqlite-batch-full_loopback_1000m` | rust-poem | sqlite | batch-full | loopback | 1000m | 29.1 | 780.74 | 1178.55 | 0.040 | 0.000 | 1402.4 | 40.7 | 0.0 | 14.3% | 0 |

## Scenario: `image_upload`

| Run | Stack | DB | Mode | Net | Pod Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Anon (MB) | DB Mem (MB) | VM CPU % | Errs |
|---|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | durable | loopback | 1000m | 295.7 | 10.83 | 321.40 | 0.291 | 0.000 | 1013.5 | 16.5 | 0.0 | 41.1% | 0 |
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | durable | loopback | 1000m | 259.2 | 21.89 | 196.29 | 0.451 | 0.000 | 1774.1 | 50.9 | 0.0 | 49.4% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | durable | loopback | 500m | 234.4 | 10.67 | 530.90 | 0.238 | 0.000 | 1060.4 | 13.2 | 0.0 | 35.4% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | durable | loopback | 500m | 197.3 | 25.42 | 164.79 | 0.335 | 0.000 | 1728.8 | 47.6 | 0.0 | 37.4% | 0 |
| `rust-poem_sqlite-full_loopback_1000m` | rust-poem | sqlite | full | loopback | 1000m | 135.4 | 39.99 | 307.15 | 0.286 | 0.000 | 2155.2 | 38.2 | 0.0 | 36.5% | 0 |
| `go-stdlib_sqlite-full_loopback_1000m` | go-stdlib | sqlite | full | loopback | 1000m | 133.0 | 30.74 | 1097.20 | 0.174 | 0.000 | 1362.4 | 30.0 | 0.0 | 25.9% | 0 |
