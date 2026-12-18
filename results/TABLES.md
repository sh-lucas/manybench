# ManyBench Aggregated Results


## Scenario: `crud_read`

| Run | Stack | DB | Net | API Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Mem Peak (MB) | VM CPU % | Errs |
|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | loopback | 1000m | 11052.9 | 2.63 | 7.61 | 0.656 | 0.000 | 64.4 | 25.3 | 85.1% | 0 |
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | loopback | 1000m | 7244.8 | 3.61 | 16.54 | 0.892 | 0.000 | 134.0 | 48.6 | 86.0% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | loopback | 500m | 7091.8 | 2.78 | 43.00 | 0.454 | 0.000 | 70.5 | 25.2 | 59.9% | 0 |
| `go-stdlib_postgres_loopback_500m` | go-stdlib | postgres | loopback | 500m | 3703.3 | 7.14 | 30.91 | 0.413 | 0.348 | 243.7 | 11.4 | 75.5% | 0 |
| `go-gin_sqlite_loopback_500m` | go-gin | sqlite | loopback | 500m | 3703.1 | 3.74 | 63.21 | 0.461 | 0.000 | 135.4 | 49.0 | 47.8% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | loopback | 500m | 3654.3 | 3.67 | 63.59 | 0.466 | 0.000 | 137.4 | 49.1 | 49.9% | 0 |
| `node-express_sqlite_loopback_1000m` | node-express | sqlite | loopback | 1000m | 3607.3 | 8.07 | 18.46 | 0.738 | 0.000 | 219.8 | 56.0 | 68.3% | 0 |
| `go-stdlib_postgres-tls_loopback_500m` | go-stdlib | postgres | loopback-tls | 500m | 3231.0 | 8.36 | 33.94 | 0.417 | 0.438 | 300.6 | 14.1 | 79.0% | 0 |
| `rust-poem_postgres_loopback_500m` | rust-poem | postgres | loopback | 500m | 3172.6 | 8.27 | 32.82 | 0.240 | 0.413 | 246.6 | 5.5 | 73.4% | 0 |
| `go-stdlib_mysql_loopback_500m` | go-stdlib | mysql | loopback | 500m | 2687.0 | 10.90 | 30.65 | 0.384 | 0.416 | 353.5 | 9.2 | 79.4% | 0 |
| `rust-poem_mysql_loopback_500m` | rust-poem | mysql | loopback | 500m | 2574.9 | 9.67 | 40.86 | 0.244 | 0.420 | 306.3 | 5.6 | 70.6% | 0 |
| `node-express_sqlite_loopback_500m` | node-express | sqlite | loopback | 500m | 2184.6 | 8.49 | 58.23 | 0.470 | 0.000 | 230.6 | 52.1 | 47.7% | 0 |
| `node-express_postgres_loopback_500m` | node-express | postgres | loopback | 500m | 1586.8 | 14.37 | 71.36 | 0.396 | 0.253 | 517.9 | 55.6 | 55.2% | 0 |
| `rust-poem_sqlite_tailscale_500m` | rust-poem | sqlite | tailscale | 500m | 1343.4 | 22.94 | 33.55 | 0.253 | 0.000 | 208.8 | 23.5 | 62.6% | 0 |
| `go-stdlib_sqlite_tailscale_500m` | go-stdlib | sqlite | tailscale | 500m | 1327.9 | 23.01 | 37.07 | 0.362 | 0.000 | 303.4 | 47.1 | 68.9% | 0 |
| `go-stdlib_postgres_tailscale_500m` | go-stdlib | postgres | tailscale | 500m | 1279.8 | 23.81 | 40.92 | 0.281 | 0.133 | 380.3 | 8.9 | 71.4% | 0 |
| `node-express_sqlite_tailscale_500m` | node-express | sqlite | tailscale | 500m | 1191.0 | 24.06 | 68.50 | 0.421 | 0.000 | 393.7 | 54.1 | 69.4% | 0 |
| `node-nestjs_sqlite_loopback_500m` | node-nestjs | sqlite | loopback | 500m | 1105.4 | 14.85 | 91.48 | 0.467 | 0.000 | 455.6 | 144.3 | 42.8% | 0 |
| `java-spring_postgres_loopback_500m_warm` | java-spring | postgres | loopback | 500m | 930.6 | 19.34 | 117.82 | 0.459 | 0.141 | 756.4 | 769.2 | 50.9% | 0 |
| `node-nestjs_mysql_loopback_500m` | node-nestjs | mysql | loopback | 500m | 879.0 | 20.23 | 156.30 | 0.429 | 0.104 | 714.0 | 109.5 | 45.7% | 0 |
| `node-express-mongo_mongodb_loopback_500m` | node-express-mongo | mongodb | loopback | 500m | 769.9 | 32.33 | 121.50 | 0.439 | 0.209 | 958.6 | 99.3 | 50.1% | 0 |
| `node-nestjs_postgres_loopback_500m` | node-nestjs | postgres | loopback | 500m | 753.7 | 34.60 | 145.96 | 0.450 | 0.166 | 924.0 | 113.1 | 49.3% | 0 |
| `java-spring_mysql_loopback_500m_warm` | java-spring | mysql | loopback | 500m | 547.0 | 53.21 | 174.18 | 0.462 | 0.225 | 1437.8 | 769.6 | 54.9% | 0 |
| `java-spring_postgres_tailscale_500m` | java-spring | postgres | tailscale | 500m | 184.6 | 158.30 | 384.61 | 0.419 | 0.037 | 2973.0 | 302.6 | 43.3% | 0 |
| `rust-poem_sqlite_wan-cf_500m` | rust-poem | sqlite | wan-cf | 500m | 183.9 | 166.24 | 314.88 | 0.041 | 0.000 | 300.1 | 257.7 | 17.8% | 0 |
| `go-stdlib_postgres_wan-cf_500m` | go-stdlib | postgres | wan-cf | 500m | 178.7 | 167.66 | 323.62 | 0.049 | 0.052 | 801.1 | 182.9 | 22.4% | 0 |
| `java-spring_postgres_loopback_500m` | java-spring | postgres | loopback | 500m | 173.6 | 177.09 | 579.41 | 0.442 | 0.039 | 3292.0 | 310.4 | 35.7% | 0 |
| `java-spring_mysql_loopback_500m` | java-spring | mysql | loopback | 500m | 110.3 | 260.04 | 698.72 | 0.470 | 0.070 | 5500.3 | 304.3 | 41.8% | 0 |

## Scenario: `crud_write`

| Run | Stack | DB | Net | API Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Mem Peak (MB) | VM CPU % | Errs |
|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `rust-poem_postgres_loopback_500m` | rust-poem | postgres | loopback | 500m | 1163.8 | 12.24 | 35.12 | 0.125 | 0.428 | 544.3 | 5.5 | 66.1% | 0 |
| `go-stdlib_postgres_loopback_500m` | go-stdlib | postgres | loopback | 500m | 1096.8 | 12.68 | 43.93 | 0.205 | 0.453 | 708.1 | 11.4 | 67.4% | 0 |
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | loopback | 1000m | 1062.9 | 6.54 | 73.40 | 0.574 | 0.000 | 586.8 | 48.6 | 54.1% | 0 |
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | loopback | 1000m | 1056.1 | 9.31 | 58.16 | 0.376 | 0.000 | 382.7 | 39.3 | 48.2% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | loopback | 500m | 1051.3 | 9.36 | 57.31 | 0.380 | 0.000 | 388.9 | 39.6 | 46.1% | 0 |
| `go-stdlib_postgres-tls_loopback_500m` | go-stdlib | postgres | loopback-tls | 500m | 994.7 | 13.62 | 50.03 | 0.208 | 0.439 | 743.1 | 14.1 | 66.5% | 0 |
| `node-express_sqlite_loopback_1000m` | node-express | sqlite | loopback | 1000m | 979.9 | 8.74 | 59.12 | 0.522 | 0.000 | 581.8 | 65.3 | 48.8% | 0 |
| `go-gin_sqlite_loopback_500m` | go-gin | sqlite | loopback | 500m | 904.8 | 7.74 | 89.81 | 0.451 | 0.000 | 550.7 | 64.8 | 46.5% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | loopback | 500m | 879.2 | 6.95 | 99.38 | 0.451 | 0.000 | 566.2 | 49.1 | 44.2% | 0 |
| `node-express_sqlite_loopback_500m` | node-express | sqlite | loopback | 500m | 815.9 | 9.06 | 97.78 | 0.443 | 0.000 | 588.1 | 62.5 | 44.2% | 0 |
| `node-express-mongo_mongodb_loopback_500m` | node-express-mongo | mongodb | loopback | 500m | 590.0 | 19.19 | 89.05 | 0.400 | 0.350 | 1474.5 | 99.3 | 59.6% | 0 |
| `node-express_postgres_loopback_500m` | node-express | postgres | loopback | 500m | 574.3 | 21.05 | 81.10 | 0.269 | 0.422 | 1413.9 | 55.6 | 63.1% | 0 |
| `java-spring_postgres_loopback_500m_warm` | java-spring | postgres | loopback | 500m | 574.0 | 22.37 | 71.88 | 0.443 | 0.257 | 1403.0 | 769.2 | 69.8% | 0 |
| `go-stdlib_sqlite_tailscale_500m` | go-stdlib | sqlite | tailscale | 500m | 521.4 | 24.74 | 74.31 | 0.361 | 0.000 | 765.5 | 54.3 | 51.8% | 0 |
| `node-express_sqlite_tailscale_500m` | node-express | sqlite | tailscale | 500m | 514.1 | 24.85 | 76.03 | 0.353 | 0.000 | 765.6 | 61.0 | 49.9% | 0 |
| `rust-poem_sqlite_tailscale_500m` | rust-poem | sqlite | tailscale | 500m | 513.1 | 24.88 | 75.86 | 0.241 | 0.000 | 518.7 | 35.6 | 44.5% | 0 |
| `go-stdlib_postgres_tailscale_500m` | go-stdlib | postgres | tailscale | 500m | 480.6 | 32.27 | 52.45 | 0.155 | 0.217 | 935.9 | 9.0 | 62.9% | 0 |
| `node-nestjs_sqlite_loopback_500m` | node-nestjs | sqlite | loopback | 500m | 442.2 | 17.97 | 114.48 | 0.459 | 0.000 | 1133.7 | 191.6 | 41.2% | 0 |
| `node-nestjs_postgres_loopback_500m` | node-nestjs | postgres | loopback | 500m | 328.7 | 43.10 | 160.49 | 0.456 | 0.309 | 2583.5 | 119.1 | 65.1% | 0 |
| `go-stdlib_mysql_loopback_500m` | go-stdlib | mysql | loopback | 500m | 223.4 | 65.53 | 247.19 | 0.055 | 0.216 | 1428.7 | 9.2 | 38.2% | 0 |
| `rust-poem_mysql_loopback_500m` | rust-poem | mysql | loopback | 500m | 207.1 | 69.75 | 228.69 | 0.042 | 0.223 | 1489.3 | 5.6 | 37.6% | 0 |
| `node-nestjs_mysql_loopback_500m` | node-nestjs | mysql | loopback | 500m | 203.8 | 74.12 | 163.46 | 0.295 | 0.263 | 3076.8 | 112.3 | 56.2% | 0 |
| `java-spring_mysql_loopback_500m_warm` | java-spring | mysql | loopback | 500m | 192.3 | 73.03 | 260.59 | 0.361 | 0.245 | 3640.8 | 769.6 | 59.8% | 0 |
| `java-spring_postgres_tailscale_500m` | java-spring | postgres | tailscale | 500m | 162.7 | 95.49 | 200.94 | 0.430 | 0.100 | 3816.8 | 309.1 | 58.0% | 0 |
| `java-spring_postgres_loopback_500m` | java-spring | postgres | loopback | 500m | 133.1 | 104.61 | 301.14 | 0.449 | 0.083 | 4688.9 | 310.4 | 47.8% | 0 |
| `java-spring_mysql_loopback_500m` | java-spring | mysql | loopback | 500m | 93.7 | 160.14 | 350.43 | 0.455 | 0.194 | 8128.6 | 316.4 | 62.3% | 0 |

## Scenario: `fts_search`

| Run | Stack | DB | Net | API Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Mem Peak (MB) | VM CPU % | Errs |
|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `node-express_sqlite_loopback_1000m` | node-express | sqlite | loopback | 1000m | 833.6 | 27.67 | 55.72 | 0.870 | 0.000 | 1130.4 | 65.5 | 58.5% | 0 |
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | loopback | 1000m | 444.6 | 60.30 | 84.53 | 0.928 | 0.000 | 2264.1 | 39.3 | 58.0% | 0 |
| `node-express_sqlite_loopback_500m` | node-express | sqlite | loopback | 500m | 375.8 | 77.43 | 115.34 | 0.470 | 0.000 | 1339.8 | 62.5 | 36.0% | 0 |
| `node-express_sqlite_tailscale_500m` | node-express | sqlite | tailscale | 500m | 340.0 | 80.00 | 120.33 | 0.441 | 0.000 | 1469.9 | 61.9 | 55.1% | 0 |
| `node-nestjs_sqlite_loopback_500m` | node-nestjs | sqlite | loopback | 500m | 313.4 | 84.66 | 180.44 | 0.468 | 0.000 | 1614.7 | 193.1 | 36.1% | 0 |
| `go-stdlib_postgres_loopback_500m` | go-stdlib | postgres | loopback | 500m | 304.6 | 80.38 | 291.07 | 0.088 | 0.446 | 2044.5 | 12.1 | 41.1% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | loopback | 500m | 298.9 | 93.41 | 109.53 | 0.460 | 0.000 | 1688.3 | 39.6 | 35.0% | 0 |
| `rust-poem_sqlite_tailscale_500m` | rust-poem | sqlite | tailscale | 500m | 292.6 | 88.94 | 148.12 | 0.457 | 0.000 | 1705.4 | 36.1 | 54.6% | 0 |
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | loopback | 1000m | 275.0 | 79.84 | 289.82 | 0.895 | 0.000 | 3634.7 | 60.6 | 56.8% | 0 |
| `java-spring_postgres_tailscale_500m` | java-spring | postgres | tailscale | 500m | 194.8 | 109.01 | 272.61 | 0.425 | 0.419 | 5119.4 | 311.1 | 71.2% | 0 |
| `node-express_postgres_loopback_500m` | node-express | postgres | loopback | 500m | 184.7 | 103.94 | 401.26 | 0.094 | 0.435 | 3329.4 | 56.4 | 38.5% | 0 |
| `java-spring_postgres_loopback_500m_warm` | java-spring | postgres | loopback | 500m | 181.2 | 102.61 | 414.69 | 0.130 | 0.457 | 3718.6 | 769.2 | 42.0% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | loopback | 500m | 166.5 | 107.16 | 492.96 | 0.453 | 0.000 | 3033.9 | 61.0 | 35.6% | 0 |
| `java-spring_postgres_loopback_500m` | java-spring | postgres | loopback | 500m | 165.6 | 121.24 | 320.90 | 0.411 | 0.429 | 5976.5 | 310.9 | 55.0% | 0 |
| `rust-poem_postgres_loopback_500m` | rust-poem | postgres | loopback | 500m | 164.3 | 98.61 | 511.45 | 0.028 | 0.465 | 3399.5 | 5.5 | 36.7% | 0 |
| `go-stdlib_sqlite_tailscale_500m` | go-stdlib | sqlite | tailscale | 500m | 159.4 | 126.47 | 306.55 | 0.462 | 0.000 | 3135.9 | 62.5 | 46.1% | 0 |
| `node-nestjs_postgres_loopback_500m` | node-nestjs | postgres | loopback | 500m | 144.5 | 121.55 | 486.61 | 0.097 | 0.455 | 4496.3 | 119.1 | 39.7% | 0 |
| `rust-poem_sqlite_wan-cf_500m` | rust-poem | sqlite | wan-cf | 500m | 131.8 | 170.71 | 458.05 | 0.138 | 0.000 | 1502.5 | 257.7 | 21.9% | 0 |
| `go-stdlib_postgres_wan-cf_500m` | go-stdlib | postgres | wan-cf | 500m | 125.0 | 175.44 | 593.12 | 0.044 | 0.173 | 2691.1 | 182.9 | 27.2% | 0 |
| `rust-poem_mysql_loopback_500m` | rust-poem | mysql | loopback | 500m | 118.9 | 190.79 | 496.94 | 0.026 | 0.439 | 4528.6 | 5.6 | 39.9% | 0 |
| `go-stdlib_postgres_tailscale_500m` | go-stdlib | postgres | tailscale | 500m | 117.2 | 190.34 | 506.70 | 0.056 | 0.444 | 4921.6 | 9.7 | 47.8% | 0 |
| `node-nestjs_mysql_loopback_500m` | node-nestjs | mysql | loopback | 500m | 116.7 | 191.12 | 584.66 | 0.075 | 0.437 | 5112.9 | 112.4 | 39.5% | 0 |
| `go-stdlib_mysql_loopback_500m` | go-stdlib | mysql | loopback | 500m | 112.5 | 195.84 | 576.22 | 0.035 | 0.406 | 4925.8 | 9.4 | 35.5% | 0 |
| `go-gin_sqlite_loopback_500m` | go-gin | sqlite | loopback | 500m | 108.7 | 190.53 | 712.32 | 0.469 | 0.000 | 4641.2 | 64.8 | 31.9% | 0 |
| `java-spring_mysql_loopback_500m` | java-spring | mysql | loopback | 500m | 107.4 | 207.11 | 487.96 | 0.434 | 0.438 | 9395.8 | 319.7 | 58.2% | 0 |
| `node-express-mongo_mongodb_loopback_500m` | node-express-mongo | mongodb | loopback | 500m | 38.8 | 412.85 | 2392.97 | 0.060 | 0.495 | 16752.1 | 99.3 | 38.6% | 0 |

## Scenario: `tx_orders`

| Run | Stack | DB | Net | API Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Mem Peak (MB) | VM CPU % | Errs |
|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | loopback | 1000m | 840.2 | 14.75 | 73.03 | 0.405 | 0.000 | 522.8 | 43.5 | 47.2% | 0 |
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | loopback | 1000m | 836.7 | 12.78 | 118.24 | 0.542 | 0.000 | 708.1 | 60.6 | 53.0% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | loopback | 500m | 833.5 | 14.57 | 70.94 | 0.398 | 0.000 | 516.7 | 44.0 | 45.9% | 0 |
| `node-express_sqlite_loopback_1000m` | node-express | sqlite | loopback | 1000m | 818.1 | 14.40 | 77.62 | 0.488 | 0.000 | 643.2 | 69.5 | 47.0% | 0 |
| `node-express_sqlite_loopback_500m` | node-express | sqlite | loopback | 500m | 794.0 | 14.80 | 78.71 | 0.437 | 0.000 | 629.2 | 68.3 | 43.7% | 0 |
| `go-gin_sqlite_loopback_500m` | go-gin | sqlite | loopback | 500m | 740.2 | 15.05 | 134.62 | 0.461 | 0.000 | 677.8 | 64.8 | 46.5% | 0 |
| `node-nestjs_sqlite_loopback_500m` | node-nestjs | sqlite | loopback | 500m | 739.6 | 18.56 | 83.28 | 0.453 | 0.000 | 668.5 | 193.8 | 47.1% | 0 |
| `rust-poem_postgres_loopback_500m` | rust-poem | postgres | loopback | 500m | 700.9 | 28.51 | 74.56 | 0.121 | 0.437 | 914.9 | 5.5 | 61.9% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | loopback | 500m | 697.8 | 16.24 | 149.74 | 0.459 | 0.000 | 716.0 | 61.0 | 45.9% | 0 |
| `go-stdlib_postgres_loopback_500m` | go-stdlib | postgres | loopback | 500m | 686.3 | 27.68 | 84.23 | 0.206 | 0.442 | 1090.0 | 12.2 | 63.3% | 0 |
| `java-spring_postgres_loopback_500m_warm` | java-spring | postgres | loopback | 500m | 598.7 | 37.35 | 86.71 | 0.403 | 0.389 | 1528.5 | 769.2 | 75.8% | 0 |
| `node-express_sqlite_tailscale_500m` | node-express | sqlite | tailscale | 500m | 571.0 | 27.84 | 96.14 | 0.412 | 0.000 | 808.6 | 67.4 | 57.3% | 0 |
| `rust-poem_sqlite_tailscale_500m` | rust-poem | sqlite | tailscale | 500m | 564.6 | 30.54 | 87.20 | 0.353 | 0.000 | 689.5 | 40.9 | 59.9% | 0 |
| `go-stdlib_postgres-tls_loopback_500m` | go-stdlib | postgres | loopback-tls | 500m | 548.7 | 34.65 | 97.36 | 0.183 | 0.428 | 1309.0 | 14.4 | 58.6% | 0 |
| `go-stdlib_sqlite_tailscale_500m` | go-stdlib | sqlite | tailscale | 500m | 548.0 | 29.66 | 117.25 | 0.440 | 0.000 | 882.1 | 62.5 | 61.1% | 0 |
| `go-stdlib_postgres_tailscale_500m` | go-stdlib | postgres | tailscale | 500m | 477.6 | 47.37 | 105.07 | 0.184 | 0.339 | 1348.7 | 9.8 | 68.4% | 0 |
| `node-nestjs_postgres_loopback_500m` | node-nestjs | postgres | loopback | 500m | 461.8 | 48.27 | 130.37 | 0.362 | 0.419 | 1955.7 | 119.5 | 65.1% | 0 |
| `node-express-mongo_mongodb_loopback_500m` | node-express-mongo | mongodb | loopback | 500m | 456.5 | 49.86 | 148.43 | 0.391 | 0.360 | 1925.5 | 99.3 | 56.7% | 0 |
| `rust-poem_mysql_loopback_500m` | rust-poem | mysql | loopback | 500m | 424.6 | 48.26 | 226.06 | 0.103 | 0.405 | 1384.0 | 5.6 | 60.1% | 0 |
| `go-stdlib_mysql_loopback_500m` | go-stdlib | mysql | loopback | 500m | 414.1 | 49.52 | 184.56 | 0.148 | 0.381 | 1527.2 | 9.4 | 60.4% | 0 |
| `node-express_postgres_loopback_500m` | node-express | postgres | loopback | 500m | 410.1 | 58.54 | 105.46 | 0.293 | 0.428 | 2051.7 | 56.7 | 62.3% | 0 |
| `node-nestjs_mysql_loopback_500m` | node-nestjs | mysql | loopback | 500m | 406.2 | 53.58 | 180.54 | 0.320 | 0.356 | 1888.8 | 112.6 | 66.2% | 0 |
| `java-spring_mysql_loopback_500m_warm` | java-spring | mysql | loopback | 500m | 298.7 | 70.71 | 227.58 | 0.383 | 0.351 | 2859.8 | 769.6 | 71.5% | 0 |
| `java-spring_postgres_loopback_500m` | java-spring | postgres | loopback | 500m | 198.8 | 104.83 | 318.59 | 0.463 | 0.155 | 3560.3 | 312.9 | 57.8% | 0 |
| `java-spring_postgres_tailscale_500m` | java-spring | postgres | tailscale | 500m | 193.0 | 117.07 | 223.28 | 0.458 | 0.148 | 3773.4 | 311.1 | 66.8% | 0 |
| `java-spring_mysql_loopback_500m` | java-spring | mysql | loopback | 500m | 146.1 | 158.76 | 311.83 | 0.453 | 0.222 | 5411.5 | 321.4 | 65.2% | 0 |
| `go-stdlib_postgres_wan-cf_500m` | go-stdlib | postgres | wan-cf | 500m | 131.5 | 173.59 | 319.28 | 0.065 | 0.086 | 1669.9 | 182.9 | 32.1% | 0 |
| `rust-poem_sqlite_wan-cf_500m` | rust-poem | sqlite | wan-cf | 500m | 130.7 | 169.48 | 335.09 | 0.071 | 0.000 | 743.0 | 257.7 | 18.9% | 0 |

## Scenario: `join_report`

| Run | Stack | DB | Net | API Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Mem Peak (MB) | VM CPU % | Errs |
|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `node-express_sqlite_loopback_1000m` | node-express | sqlite | loopback | 1000m | 894.3 | 16.70 | 34.50 | 0.848 | 0.000 | 1030.4 | 75.0 | 60.5% | 0 |
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | loopback | 1000m | 499.9 | 24.88 | 65.05 | 0.933 | 0.000 | 2004.1 | 78.8 | 59.2% | 0 |
| `node-express_sqlite_loopback_500m` | node-express | sqlite | loopback | 500m | 469.6 | 17.68 | 82.23 | 0.462 | 0.000 | 1069.4 | 72.8 | 37.2% | 0 |
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | loopback | 1000m | 401.7 | 28.53 | 105.98 | 0.877 | 0.000 | 2496.3 | 135.6 | 56.2% | 0 |
| `node-nestjs_sqlite_loopback_500m` | node-nestjs | sqlite | loopback | 500m | 400.2 | 20.59 | 91.08 | 0.466 | 0.000 | 1262.9 | 194.2 | 37.3% | 0 |
| `node-express_sqlite_tailscale_500m` | node-express | sqlite | tailscale | 500m | 368.8 | 40.99 | 70.72 | 0.460 | 0.000 | 1350.7 | 72.5 | 67.8% | 0 |
| `rust-poem_sqlite_tailscale_500m` | rust-poem | sqlite | tailscale | 500m | 257.7 | 63.10 | 99.24 | 0.444 | 0.000 | 1933.3 | 73.3 | 58.1% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | loopback | 500m | 253.1 | 84.51 | 103.78 | 0.467 | 0.000 | 1990.6 | 78.6 | 35.0% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | loopback | 500m | 202.0 | 89.20 | 207.59 | 0.446 | 0.000 | 2497.6 | 129.6 | 34.0% | 0 |
| `go-stdlib_sqlite_tailscale_500m` | go-stdlib | sqlite | tailscale | 500m | 197.1 | 87.49 | 132.47 | 0.446 | 0.000 | 2534.2 | 128.1 | 54.4% | 0 |
| `go-gin_sqlite_loopback_500m` | go-gin | sqlite | loopback | 500m | 195.1 | 90.77 | 207.80 | 0.463 | 0.000 | 2582.6 | 126.7 | 32.3% | 0 |
| `java-spring_postgres_loopback_500m_warm` | java-spring | postgres | loopback | 500m | 139.4 | 103.75 | 277.33 | 0.069 | 0.447 | 4194.8 | 769.2 | 38.0% | 0 |
| `java-spring_postgres_loopback_500m` | java-spring | postgres | loopback | 500m | 135.2 | 104.71 | 265.47 | 0.256 | 0.435 | 5963.4 | 317.3 | 47.0% | 0 |
| `node-nestjs_postgres_loopback_500m` | node-nestjs | postgres | loopback | 500m | 131.2 | 109.25 | 285.38 | 0.204 | 0.438 | 5662.2 | 119.6 | 44.6% | 0 |
| `java-spring_postgres_tailscale_500m` | java-spring | postgres | tailscale | 500m | 127.2 | 114.74 | 222.35 | 0.243 | 0.427 | 6188.8 | 314.4 | 61.2% | 0 |
| `node-express_postgres_loopback_500m` | node-express | postgres | loopback | 500m | 125.8 | 107.09 | 296.04 | 0.121 | 0.471 | 5383.2 | 56.7 | 42.9% | 0 |
| `go-stdlib_postgres_tailscale_500m` | go-stdlib | postgres | tailscale | 500m | 113.8 | 124.18 | 243.39 | 0.069 | 0.409 | 5210.3 | 9.9 | 50.3% | 0 |
| `rust-poem_postgres_loopback_500m` | rust-poem | postgres | loopback | 500m | 111.2 | 119.81 | 295.20 | 0.033 | 0.445 | 4917.3 | 5.5 | 35.9% | 0 |
| `go-stdlib_postgres_loopback_500m` | go-stdlib | postgres | loopback | 500m | 104.7 | 117.01 | 478.92 | 0.054 | 0.448 | 5465.6 | 12.2 | 37.3% | 0 |
| `go-stdlib_postgres-tls_loopback_500m` | go-stdlib | postgres | loopback-tls | 500m | 99.3 | 123.75 | 937.95 | 0.062 | 0.485 | 6307.3 | 14.5 | 37.7% | 0 |
| `rust-poem_sqlite_wan-cf_500m` | rust-poem | sqlite | wan-cf | 500m | 83.8 | 175.31 | 490.26 | 0.124 | 0.000 | 2012.4 | 257.7 | 22.7% | 0 |
| `java-spring_mysql_loopback_500m` | java-spring | mysql | loopback | 500m | 82.6 | 192.85 | 392.61 | 0.225 | 0.423 | 9411.8 | 322.4 | 45.0% | 0 |
| `go-stdlib_postgres_wan-cf_500m` | go-stdlib | postgres | wan-cf | 500m | 82.0 | 173.75 | 536.35 | 0.048 | 0.238 | 4721.1 | 182.9 | 31.3% | 0 |
| `node-nestjs_mysql_loopback_500m` | node-nestjs | mysql | loopback | 500m | 76.6 | 201.85 | 385.25 | 0.111 | 0.455 | 8300.0 | 112.8 | 44.8% | 0 |
| `rust-poem_mysql_loopback_500m` | rust-poem | mysql | loopback | 500m | 74.7 | 203.92 | 399.81 | 0.025 | 0.439 | 7136.4 | 5.7 | 36.9% | 0 |
| `go-stdlib_mysql_loopback_500m` | go-stdlib | mysql | loopback | 500m | 73.6 | 204.62 | 448.91 | 0.034 | 0.409 | 7448.3 | 9.5 | 37.0% | 0 |
| `node-express-mongo_mongodb_loopback_500m` | node-express-mongo | mongodb | loopback | 500m | 16.1 | 944.00 | 1409.99 | 0.213 | 0.493 | 51019.6 | 99.3 | 48.1% | 0 |

## Scenario: `csv_export`

| Run | Stack | DB | Net | API Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Mem Peak (MB) | VM CPU % | Errs |
|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `rust-poem_sqlite_wan-cf_500m` | rust-poem | sqlite | wan-cf | 500m | 5.8 | 671.66 | 1192.78 | 0.026 | 0.000 | 5472.8 | 257.7 | 10.7% | 0 |
| `go-stdlib_postgres_wan-cf_500m` | go-stdlib | postgres | wan-cf | 500m | 5.6 | 559.12 | 2213.55 | 0.000 | 0.006 | 1324.3 | 182.9 | 10.0% | 0 |
| `rust-poem_postgres_loopback_500m` | rust-poem | postgres | loopback | 500m | 3.4 | 1100.80 | 2123.52 | 0.310 | 0.444 | 245720.8 | 14.5 | 49.4% | 0 |
| `java-spring_postgres_loopback_500m` | java-spring | postgres | loopback | 500m | 2.5 | 1508.43 | 2595.06 | 0.419 | 0.351 | 331600.2 | 681.0 | 51.9% | 0 |
| `go-stdlib_postgres_loopback_500m` | go-stdlib | postgres | loopback | 500m | 2.5 | 1489.39 | 2072.48 | 0.440 | 0.349 | 341738.8 | 13.7 | 57.2% | 0 |
| `java-spring_postgres_loopback_500m_warm` | java-spring | postgres | loopback | 500m | 2.5 | 1598.28 | 2572.66 | 0.375 | 0.393 | 343157.6 | 769.2 | 51.3% | 0 |
| `go-stdlib_postgres-tls_loopback_500m` | go-stdlib | postgres | loopback-tls | 500m | 2.4 | 1592.73 | 2217.60 | 0.449 | 0.352 | 359923.1 | 19.5 | 58.1% | 0 |
| `node-express_sqlite_loopback_1000m` | node-express | sqlite | loopback | 1000m | 2.3 | 1704.89 | 2983.79 | 0.954 | 0.000 | 434948.8 | 96.7 | 56.9% | 0 |
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | loopback | 1000m | 2.0 | 1957.33 | 2085.27 | 0.950 | 0.000 | 498610.4 | 135.6 | 63.6% | 0 |
| `go-stdlib_postgres_tailscale_500m` | go-stdlib | postgres | tailscale | 500m | 1.6 | 2214.17 | 3925.65 | 0.309 | 0.274 | 395711.9 | 18.9 | 79.2% | 0 |
| `java-spring_postgres_tailscale_500m` | java-spring | postgres | tailscale | 500m | 1.6 | 2394.94 | 3531.95 | 0.329 | 0.228 | 403795.0 | 629.5 | 71.0% | 0 |
| `rust-poem_mysql_loopback_500m` | rust-poem | mysql | loopback | 500m | 1.4 | 2694.88 | 3516.15 | 0.132 | 0.482 | 480131.4 | 8.6 | 42.1% | 0 |
| `go-stdlib_mysql_loopback_500m` | go-stdlib | mysql | loopback | 500m | 1.4 | 2715.62 | 3296.47 | 0.237 | 0.439 | 552610.6 | 10.5 | 48.4% | 0 |
| `java-spring_mysql_loopback_500m` | java-spring | mysql | loopback | 500m | 1.3 | 2859.40 | 4679.23 | 0.386 | 0.425 | 694676.9 | 672.3 | 53.0% | 0 |
| `node-express_sqlite_tailscale_500m` | node-express | sqlite | tailscale | 500m | 1.1 | 3407.80 | 3533.40 | 0.473 | 0.000 | 437004.7 | 90.9 | 43.5% | 0 |
| `node-nestjs_sqlite_loopback_500m` | node-nestjs | sqlite | loopback | 500m | 1.1 | 3487.47 | 7248.18 | 0.484 | 0.000 | 465542.7 | 222.1 | 34.6% | 0 |
| `node-express_sqlite_loopback_500m` | node-express | sqlite | loopback | 500m | 1.1 | 3504.51 | 5252.82 | 0.476 | 0.000 | 460095.2 | 96.0 | 33.4% | 0 |
| `node-express_postgres_loopback_500m` | node-express | postgres | loopback | 500m | 1.0 | 3506.59 | 5274.84 | 0.452 | 0.417 | 967515.6 | 74.2 | 54.2% | 0 |
| `go-gin_sqlite_loopback_500m` | go-gin | sqlite | loopback | 500m | 1.0 | 3691.08 | 3903.43 | 0.455 | 0.000 | 500085.6 | 126.7 | 31.7% | 0 |
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | loopback | 1000m | 1.0 | 3943.74 | 4941.14 | 0.945 | 0.000 | 994725.1 | 93.1 | 62.2% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | loopback | 500m | 0.9 | 3991.79 | 4164.75 | 0.476 | 0.000 | 527526.4 | 129.6 | 36.0% | 0 |
| `go-stdlib_sqlite_tailscale_500m` | go-stdlib | sqlite | tailscale | 500m | 0.9 | 4029.04 | 4386.19 | 0.467 | 0.000 | 554393.2 | 139.4 | 56.0% | 0 |
| `node-nestjs_mysql_loopback_500m` | node-nestjs | mysql | loopback | 500m | 0.8 | 2811.63 | 10900.41 | 0.469 | 0.282 | 970493.5 | 134.7 | 48.9% | 0 |
| `node-nestjs_postgres_loopback_500m` | node-nestjs | postgres | loopback | 500m | 0.7 | 4941.99 | 5335.71 | 0.430 | 0.142 | 899048.7 | 133.5 | 41.6% | 0 |
| `rust-poem_sqlite_tailscale_500m` | rust-poem | sqlite | tailscale | 500m | 0.5 | 6881.18 | 8038.96 | 0.471 | 0.000 | 1120044.6 | 86.9 | 40.2% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | loopback | 500m | 0.4 | 8122.44 | 8680.51 | 0.478 | 0.000 | 1267505.9 | 92.5 | 34.4% | 0 |
| `node-express-mongo_mongodb_loopback_500m` | node-express-mongo | mongodb | loopback | 500m | 0.0 | 0.00 | 0.00 | 0.134 | 0.495 | 13568459.0 | 99.3 | 41.5% | 0 |

## Scenario: `image_upload`

| Run | Stack | DB | Net | API Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Mem Peak (MB) | VM CPU % | Errs |
|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | loopback | 1000m | 321.8 | 5.54 | 36.40 | 0.268 | 0.000 | 903.2 | 514.3 | 32.7% | 0 |
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | loopback | 1000m | 308.3 | 13.03 | 376.13 | 0.440 | 0.000 | 1540.2 | 513.9 | 43.0% | 0 |
| `go-stdlib_postgres_loopback_500m` | go-stdlib | postgres | loopback | 500m | 301.1 | 11.43 | 84.93 | 0.224 | 0.074 | 1131.2 | 522.8 | 43.0% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | loopback | 500m | 255.4 | 5.76 | 687.39 | 0.208 | 0.000 | 885.0 | 515.9 | 29.4% | 0 |
| `node-express_sqlite_loopback_1000m` | node-express | sqlite | loopback | 1000m | 247.0 | 10.39 | 822.68 | 0.438 | 0.000 | 1928.3 | 513.8 | 37.8% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | loopback | 500m | 212.8 | 13.40 | 385.73 | 0.306 | 0.000 | 1573.0 | 513.7 | 33.1% | 0 |
| `rust-poem_postgres_loopback_500m` | rust-poem | postgres | loopback | 500m | 207.6 | 19.76 | 359.66 | 0.277 | 0.082 | 2013.6 | 513.2 | 43.5% | 0 |
| `go-stdlib_mysql_loopback_500m` | go-stdlib | mysql | loopback | 500m | 191.9 | 26.05 | 358.43 | 0.152 | 0.124 | 1684.6 | 515.9 | 40.9% | 0 |
| `go-gin_sqlite_loopback_500m` | go-gin | sqlite | loopback | 500m | 180.7 | 8.44 | 858.91 | 0.220 | 0.000 | 1340.8 | 514.0 | 25.7% | 0 |
| `node-express_sqlite_loopback_500m` | node-express | sqlite | loopback | 500m | 177.3 | 11.23 | 702.97 | 0.310 | 0.000 | 1904.3 | 513.5 | 29.4% | 0 |
| `node-nestjs_sqlite_loopback_500m` | node-nestjs | sqlite | loopback | 500m | 173.3 | 9.82 | 1394.70 | 0.217 | 0.000 | 1363.3 | 513.2 | 31.0% | 0 |
| `node-express-mongo_mongodb_loopback_500m` | node-express-mongo | mongodb | loopback | 500m | 173.2 | 18.56 | 807.25 | 0.244 | 0.162 | 2760.0 | 513.5 | 40.2% | 0 |
| `node-express_postgres_loopback_500m` | node-express | postgres | loopback | 500m | 166.7 | 25.67 | 674.63 | 0.336 | 0.066 | 2776.6 | 513.6 | 40.5% | 0 |
| `java-spring_postgres_loopback_500m_warm` | java-spring | postgres | loopback | 500m | 155.7 | 19.01 | 661.84 | 0.359 | 0.057 | 3068.9 | 769.5 | 43.8% | 0 |
| `rust-poem_mysql_loopback_500m` | rust-poem | mysql | loopback | 500m | 146.8 | 33.15 | 588.55 | 0.206 | 0.125 | 2584.9 | 512.8 | 44.8% | 0 |
| `node-nestjs_postgres_loopback_500m` | node-nestjs | postgres | loopback | 500m | 135.7 | 28.12 | 980.08 | 0.276 | 0.073 | 3015.1 | 513.7 | 38.4% | 0 |
| `node-nestjs_mysql_loopback_500m` | node-nestjs | mysql | loopback | 500m | 119.3 | 40.67 | 549.87 | 0.272 | 0.121 | 3865.6 | 513.6 | 46.3% | 0 |
| `java-spring_mysql_loopback_500m` | java-spring | mysql | loopback | 500m | 96.1 | 62.88 | 569.61 | 0.415 | 0.121 | 6434.7 | 769.6 | 54.7% | 0 |
| `java-spring_postgres_loopback_500m` | java-spring | postgres | loopback | 500m | 82.2 | 55.98 | 2021.51 | 0.437 | 0.037 | 6691.9 | 769.2 | 44.1% | 0 |
| `node-express_sqlite_tailscale_500m` | node-express | sqlite | tailscale | 500m | 45.2 | 165.08 | 392.90 | 0.137 | 0.000 | 3341.0 | 275.8 | 54.0% | 0 |
| `go-stdlib_postgres_tailscale_500m` | go-stdlib | postgres | tailscale | 500m | 45.1 | 172.93 | 366.34 | 0.049 | 0.026 | 1988.4 | 179.8 | 53.1% | 0 |
| `rust-poem_sqlite_tailscale_500m` | rust-poem | sqlite | tailscale | 500m | 45.0 | 170.01 | 404.43 | 0.078 | 0.000 | 1957.2 | 255.6 | 49.7% | 0 |
| `go-stdlib_sqlite_tailscale_500m` | go-stdlib | sqlite | tailscale | 500m | 44.4 | 170.40 | 407.30 | 0.056 | 0.000 | 1383.1 | 311.4 | 49.7% | 0 |
| `java-spring_postgres_tailscale_500m` | java-spring | postgres | tailscale | 500m | 38.3 | 169.09 | 1222.98 | 0.270 | 0.028 | 8789.0 | 714.6 | 61.8% | 0 |

## Scenario: `io_in_tx`

| Run | Stack | DB | Net | API Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Mem Peak (MB) | VM CPU % | Errs |
|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `rust-poem_postgres_loopback_500m` | rust-poem | postgres | loopback | 500m | 541.0 | 42.95 | 68.41 | 0.153 | 0.420 | 1203.2 | 513.2 | 71.8% | 0 |
| `go-stdlib_postgres_loopback_500m` | go-stdlib | postgres | loopback | 500m | 513.2 | 43.88 | 78.35 | 0.236 | 0.441 | 1497.9 | 522.8 | 74.4% | 0 |
| `go-stdlib_postgres_tailscale_500m` | go-stdlib | postgres | tailscale | 500m | 330.7 | 69.21 | 116.65 | 0.190 | 0.278 | 1720.3 | 182.9 | 69.0% | 0 |
| `rust-poem_mysql_loopback_500m` | rust-poem | mysql | loopback | 500m | 329.2 | 66.29 | 186.99 | 0.119 | 0.377 | 1722.9 | 512.8 | 63.3% | 0 |
| `node-nestjs_postgres_loopback_500m` | node-nestjs | postgres | loopback | 500m | 310.1 | 69.28 | 205.66 | 0.441 | 0.319 | 2743.2 | 513.7 | 67.8% | 0 |
| `node-express_postgres_loopback_500m` | node-express | postgres | loopback | 500m | 298.8 | 73.92 | 184.57 | 0.406 | 0.387 | 3050.2 | 513.6 | 69.6% | 0 |
| `node-express-mongo_mongodb_loopback_500m` | node-express-mongo | mongodb | loopback | 500m | 295.2 | 73.82 | 179.20 | 0.404 | 0.256 | 2666.3 | 513.5 | 53.0% | 0 |
| `go-stdlib_mysql_loopback_500m` | go-stdlib | mysql | loopback | 500m | 294.3 | 71.83 | 251.29 | 0.153 | 0.331 | 1991.5 | 515.9 | 62.0% | 0 |
| `java-spring_postgres_loopback_500m_warm` | java-spring | postgres | loopback | 500m | 277.9 | 79.08 | 217.09 | 0.431 | 0.226 | 2751.5 | 769.5 | 63.5% | 0 |
| `node-nestjs_mysql_loopback_500m` | node-nestjs | mysql | loopback | 500m | 232.9 | 91.28 | 270.57 | 0.367 | 0.284 | 3356.2 | 513.6 | 65.1% | 0 |
| `java-spring_mysql_loopback_500m_warm` | java-spring | mysql | loopback | 500m | 199.2 | 106.00 | 320.05 | 0.415 | 0.289 | 4069.5 | 769.6 | 69.5% | 0 |
| `java-spring_postgres_loopback_500m` | java-spring | postgres | loopback | 500m | 156.4 | 137.96 | 300.31 | 0.450 | 0.136 | 4252.6 | 769.2 | 53.0% | 0 |
| `java-spring_postgres_tailscale_500m` | java-spring | postgres | tailscale | 500m | 140.7 | 165.72 | 294.22 | 0.413 | 0.114 | 4533.9 | 718.0 | 56.2% | 0 |
| `java-spring_mysql_loopback_500m` | java-spring | mysql | loopback | 500m | 121.5 | 190.99 | 409.48 | 0.431 | 0.224 | 6317.8 | 769.6 | 67.8% | 0 |
| `go-stdlib_postgres_wan-cf_500m` | go-stdlib | postgres | wan-cf | 500m | 112.0 | 200.38 | 439.39 | 0.070 | 0.087 | 2051.2 | 182.9 | 35.4% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | loopback | 500m | 36.8 | 638.68 | 690.72 | 0.032 | 0.000 | 932.0 | 513.7 | 11.2% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | loopback | 500m | 36.8 | 451.00 | 2418.63 | 0.042 | 0.000 | 1251.2 | 515.9 | 13.2% | 0 |
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | loopback | 1000m | 36.7 | 448.95 | 2542.74 | 0.043 | 0.000 | 1271.8 | 514.3 | 11.3% | 0 |
| `go-gin_sqlite_loopback_500m` | go-gin | sqlite | loopback | 500m | 36.6 | 424.88 | 2578.12 | 0.044 | 0.000 | 1290.2 | 514.0 | 12.7% | 0 |
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | loopback | 1000m | 36.6 | 639.89 | 709.57 | 0.032 | 0.000 | 935.0 | 513.9 | 11.8% | 0 |
| `go-stdlib_sqlite_tailscale_500m` | go-stdlib | sqlite | tailscale | 500m | 36.3 | 479.08 | 2416.78 | 0.045 | 0.000 | 1451.1 | 314.6 | 16.4% | 0 |
| `rust-poem_sqlite_tailscale_500m` | rust-poem | sqlite | tailscale | 500m | 36.1 | 642.76 | 699.03 | 0.036 | 0.000 | 1101.8 | 257.7 | 15.5% | 0 |
| `node-express_sqlite_loopback_500m` | node-express | sqlite | loopback | 500m | 35.8 | 655.66 | 708.19 | 0.086 | 0.000 | 2775.1 | 513.5 | 14.1% | 0 |
| `node-nestjs_sqlite_loopback_500m` | node-nestjs | sqlite | loopback | 500m | 35.7 | 652.13 | 724.62 | 0.095 | 0.000 | 2946.6 | 513.2 | 15.8% | 0 |
| `node-express_sqlite_loopback_1000m` | node-express | sqlite | loopback | 1000m | 35.7 | 659.59 | 712.90 | 0.093 | 0.000 | 2785.4 | 513.8 | 15.2% | 0 |
| `node-express_sqlite_tailscale_500m` | node-express | sqlite | tailscale | 500m | 35.4 | 655.60 | 719.65 | 0.094 | 0.000 | 2902.3 | 279.5 | 19.3% | 0 |
| `rust-poem_sqlite_wan-cf_500m` | rust-poem | sqlite | wan-cf | 500m | 35.4 | 644.91 | 862.91 | 0.030 | 0.000 | 1118.5 | 257.7 | 15.3% | 0 |
