# ManyBench Aggregated Results


## Scenario: `crud_read`

| Run | Stack | DB | Mode | Net | Pod Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Anon (MB) | DB Mem (MB) | VM CPU % | Errs |
|---|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | durable | loopback | 1000m | 10997.1 | 2.56 | 8.41 | 0.692 | 0.000 | 64.2 | 4.6 | 0.0 | 89.4% | 0 |
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | durable | loopback | 1000m | 7513.6 | 3.51 | 15.91 | 0.958 | 0.000 | 130.5 | 10.4 | 0.0 | 89.3% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | durable | loopback | 500m | 7201.4 | 2.66 | 42.09 | 0.477 | 0.000 | 68.7 | 4.4 | 0.0 | 61.5% | 0 |
| `go-gin_sqlite_loopback_1000m` | go-gin | sqlite | durable | loopback | 1000m | 6978.2 | 3.74 | 17.18 | 0.973 | 0.000 | 139.4 | 9.4 | 0.0 | 86.2% | 0 |
| `rust-poem_postgres_loopback_1000m` | rust-poem | postgres | durable | loopback | 1000m | 4401.5 | 6.54 | 19.23 | 0.355 | 0.591 | 223.3 | 3.0 | 189.0 | 89.8% | 0 |
| `go-stdlib_postgres_loopback_1000m` | go-stdlib | postgres | durable | loopback | 1000m | 4286.5 | 6.37 | 24.93 | 0.509 | 0.450 | 230.3 | 8.1 | 159.8 | 85.9% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | durable | loopback | 500m | 3789.6 | 3.80 | 43.45 | 0.501 | 0.000 | 132.3 | 10.1 | 0.0 | 47.3% | 0 |
| `node-express_sqlite_loopback_1000m` | node-express | sqlite | durable | loopback | 1000m | 3617.3 | 8.14 | 17.72 | 0.800 | 0.000 | 224.6 | 47.4 | 0.0 | 71.0% | 0 |
| `rust-poem_mysql_loopback_1000m` | rust-poem | mysql | durable | loopback | 1000m | 3580.2 | 7.34 | 28.19 | 0.358 | 0.614 | 275.7 | 3.5 | 659.0 | 86.4% | 0 |
| `go-stdlib_postgres-tls_loopback_1000m` | go-stdlib | postgres | tls | loopback-tls | 1000m | 3498.3 | 7.37 | 32.28 | 0.455 | 0.496 | 283.1 | 9.0 | 171.9 | 83.7% | 0 |
| `go-stdlib_mysql_loopback_1000m` | go-stdlib | mysql | durable | loopback | 1000m | 2989.9 | 9.19 | 32.36 | 0.457 | 0.537 | 332.6 | 7.7 | 578.4 | 81.0% | 0 |
| `node-express_mysql_loopback_1000m` | node-express | mysql | durable | loopback | 1000m | 2769.8 | 10.37 | 30.91 | 0.663 | 0.294 | 356.3 | 110.4 | 577.3 | 75.7% | 0 |
| `node-nestjs_sqlite_loopback_1000m` | node-nestjs | sqlite | durable | loopback | 1000m | 2223.6 | 12.72 | 41.60 | 0.894 | 0.000 | 402.0 | 143.9 | 0.0 | 64.2% | 0 |
| `node-express_sqlite_loopback_500m` | node-express | sqlite | durable | loopback | 500m | 2214.0 | 8.08 | 59.91 | 0.495 | 0.000 | 226.9 | 49.7 | 0.0 | 47.8% | 0 |
| `node-express_postgres_loopback_1000m` | node-express | postgres | durable | loopback | 1000m | 2090.1 | 12.58 | 46.06 | 0.569 | 0.396 | 468.6 | 78.5 | 187.3 | 75.0% | 0 |
| `node-nestjs_mysql_loopback_1000m` | node-nestjs | mysql | durable | loopback | 1000m | 1788.1 | 15.72 | 51.45 | 0.732 | 0.234 | 555.3 | 150.9 | 577.4 | 72.0% | 0 |
| `node-nestjs_postgres_loopback_1000m` | node-nestjs | postgres | durable | loopback | 1000m | 1376.9 | 19.33 | 64.69 | 0.675 | 0.312 | 725.3 | 162.0 | 187.4 | 69.7% | 0 |
| `java-spring_postgres_loopback_1000m_warm` | java-spring | postgres | durable | loopback | 1000m | 1021.2 | 21.21 | 92.90 | 0.843 | 0.184 | 1019.2 | 470.3 | 219.7 | 69.0% | 0 |
| `node-express-mongo_mongodb_loopback_1000m` | node-express-mongo | mongodb | durable | loopback | 1000m | 875.9 | 26.29 | 97.39 | 0.531 | 0.469 | 1161.8 | 139.1 | 517.9 | 65.6% | 0 |
| `java-spring_mysql_loopback_1000m_warm` | java-spring | mysql | durable | loopback | 1000m | 544.0 | 62.59 | 155.91 | 0.761 | 0.267 | 1925.6 | 488.5 | 596.4 | 65.5% | 0 |
| `java-spring_postgres_loopback_1000m` | java-spring | postgres | durable | loopback | 1000m | 429.5 | 73.04 | 274.27 | 0.905 | 0.094 | 2375.4 | 443.4 | 191.2 | 65.2% | 0 |
| `go-stdlib_postgres_wan-cf_1000m` | go-stdlib | postgres | durable | wan-cf | 1000m | 144.0 | 200.24 | 866.93 | 0.059 | 0.070 | 894.5 | 7.4 | 155.7 | 10.9% | 0 |
| `rust-poem_sqlite_wan-cf_1000m` | rust-poem | sqlite | durable | wan-cf | 1000m | 136.6 | 217.10 | 919.63 | 0.040 | 0.000 | 292.2 | 2.4 | 0.0 | 9.4% | 0 |

## Scenario: `fts_search`

| Run | Stack | DB | Mode | Net | Pod Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Anon (MB) | DB Mem (MB) | VM CPU % | Errs |
|---|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `node-nestjs_sqlite_loopback_1000m` | node-nestjs | sqlite | durable | loopback | 1000m | 910.4 | 25.14 | 50.37 | 0.913 | 0.000 | 1025.1 | 143.6 | 0.0 | 61.9% | 0 |
| `node-express_sqlite_loopback_1000m` | node-express | sqlite | durable | loopback | 1000m | 904.2 | 25.37 | 50.82 | 0.895 | 0.000 | 1032.3 | 47.8 | 0.0 | 61.8% | 0 |
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | durable | loopback | 1000m | 588.8 | 32.35 | 71.91 | 0.984 | 0.000 | 1703.3 | 5.8 | 0.0 | 61.4% | 0 |
| `node-express_sqlite_loopback_500m` | node-express | sqlite | durable | loopback | 500m | 477.5 | 38.11 | 99.28 | 0.492 | 0.000 | 1052.3 | 50.8 | 0.0 | 38.4% | 0 |
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | durable | loopback | 1000m | 392.3 | 59.49 | 193.93 | 0.989 | 0.000 | 2551.6 | 10.0 | 0.0 | 61.4% | 0 |
| `go-gin_sqlite_loopback_1000m` | go-gin | sqlite | durable | loopback | 1000m | 392.1 | 53.11 | 201.88 | 0.986 | 0.000 | 2553.3 | 11.1 | 0.0 | 61.6% | 0 |
| `rust-poem_postgres_loopback_1000m` | rust-poem | postgres | durable | loopback | 1000m | 340.2 | 63.05 | 228.47 | 0.060 | 0.911 | 2958.8 | 3.0 | 207.3 | 62.0% | 0 |
| `rust-poem_mysql_loopback_1000m` | rust-poem | mysql | durable | loopback | 1000m | 318.7 | 74.62 | 206.72 | 0.070 | 0.906 | 3167.8 | 3.7 | 680.3 | 62.0% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | durable | loopback | 500m | 309.6 | 91.62 | 106.48 | 0.492 | 0.000 | 1626.5 | 5.7 | 0.0 | 36.2% | 0 |
| `node-nestjs_postgres_loopback_1000m` | node-nestjs | postgres | durable | loopback | 1000m | 309.5 | 70.22 | 285.27 | 0.175 | 0.807 | 3244.7 | 160.1 | 201.8 | 63.2% | 0 |
| `go-stdlib_postgres-tls_loopback_1000m` | go-stdlib | postgres | tls | loopback-tls | 1000m | 308.1 | 66.65 | 301.01 | 0.108 | 0.890 | 3317.8 | 9.2 | 152.6 | 62.9% | 0 |
| `node-nestjs_mysql_loopback_1000m` | node-nestjs | mysql | durable | loopback | 1000m | 294.5 | 79.51 | 232.88 | 0.133 | 0.854 | 3413.5 | 152.0 | 596.6 | 62.0% | 0 |
| `go-stdlib_mysql_loopback_1000m` | go-stdlib | mysql | durable | loopback | 1000m | 294.0 | 79.38 | 214.49 | 0.102 | 0.881 | 3416.1 | 7.9 | 601.9 | 61.8% | 0 |
| `node-express_postgres_loopback_1000m` | node-express | postgres | durable | loopback | 1000m | 292.8 | 72.22 | 299.85 | 0.137 | 0.851 | 3445.3 | 79.7 | 202.3 | 61.0% | 0 |
| `node-express_mysql_loopback_1000m` | node-express | mysql | durable | loopback | 1000m | 291.9 | 80.77 | 227.53 | 0.136 | 0.852 | 3460.6 | 114.1 | 596.7 | 63.0% | 0 |
| `go-stdlib_postgres_loopback_1000m` | go-stdlib | postgres | durable | loopback | 1000m | 285.6 | 72.59 | 297.74 | 0.095 | 0.907 | 3568.9 | 8.6 | 146.9 | 61.8% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | durable | loopback | 500m | 199.9 | 101.10 | 357.61 | 0.498 | 0.000 | 2519.1 | 11.1 | 0.0 | 35.2% | 0 |
| `java-spring_postgres_loopback_1000m_warm` | java-spring | postgres | durable | loopback | 1000m | 194.7 | 95.52 | 372.38 | 0.463 | 0.535 | 5296.4 | 484.4 | 220.1 | 60.7% | 0 |
| `java-spring_postgres_loopback_1000m` | java-spring | postgres | durable | loopback | 1000m | 192.7 | 100.06 | 371.76 | 0.541 | 0.541 | 5613.2 | 481.2 | 210.4 | 60.7% | 0 |
| `java-spring_mysql_loopback_1000m_warm` | java-spring | mysql | durable | loopback | 1000m | 159.7 | 127.19 | 312.47 | 0.459 | 0.555 | 6352.1 | 492.0 | 600.4 | 60.7% | 0 |
| `node-express-mongo_mongodb_loopback_1000m` | node-express-mongo | mongodb | durable | loopback | 1000m | 111.4 | 192.81 | 516.94 | 0.114 | 0.893 | 9208.6 | 141.1 | 536.5 | 60.6% | 0 |

## Scenario: `join_report`

| Run | Stack | DB | Mode | Net | Pod Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Anon (MB) | DB Mem (MB) | VM CPU % | Errs |
|---|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `node-express_sqlite_loopback_1000m` | node-express | sqlite | durable | loopback | 1000m | 893.1 | 16.93 | 34.67 | 0.911 | 0.000 | 1035.7 | 47.9 | 0.0 | 62.7% | 0 |
| `node-nestjs_sqlite_loopback_1000m` | node-nestjs | sqlite | durable | loopback | 1000m | 819.5 | 18.05 | 37.67 | 0.934 | 0.000 | 1153.5 | 127.0 | 0.0 | 64.2% | 0 |
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | durable | loopback | 1000m | 672.5 | 19.66 | 52.74 | 0.970 | 0.000 | 1484.8 | 7.8 | 0.0 | 63.0% | 0 |
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | durable | loopback | 1000m | 617.7 | 15.37 | 95.76 | 0.973 | 0.000 | 1621.9 | 10.8 | 0.0 | 63.7% | 0 |
| `go-gin_sqlite_loopback_1000m` | go-gin | sqlite | durable | loopback | 1000m | 597.0 | 17.36 | 96.32 | 0.987 | 0.000 | 1675.7 | 11.4 | 0.0 | 63.0% | 0 |
| `node-express_sqlite_loopback_500m` | node-express | sqlite | durable | loopback | 500m | 482.9 | 17.36 | 81.42 | 0.490 | 0.000 | 1043.1 | 50.8 | 0.0 | 38.3% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | durable | loopback | 500m | 344.7 | 22.62 | 90.56 | 0.485 | 0.000 | 1455.5 | 7.2 | 0.0 | 35.5% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | durable | loopback | 500m | 300.6 | 47.22 | 200.19 | 0.495 | 0.000 | 1671.6 | 11.0 | 0.0 | 34.6% | 0 |
| `rust-poem_postgres_loopback_1000m` | rust-poem | postgres | durable | loopback | 1000m | 271.6 | 66.01 | 115.27 | 0.084 | 0.890 | 3699.5 | 3.0 | 218.7 | 60.8% | 0 |
| `java-spring_postgres_loopback_1000m_warm` | java-spring | postgres | durable | loopback | 1000m | 254.5 | 69.42 | 151.81 | 0.156 | 0.807 | 3963.4 | 478.1 | 220.4 | 61.3% | 0 |
| `go-stdlib_postgres_loopback_1000m` | go-stdlib | postgres | durable | loopback | 1000m | 252.6 | 70.10 | 157.58 | 0.131 | 0.842 | 4011.9 | 8.3 | 151.4 | 60.6% | 0 |
| `go-stdlib_postgres-tls_loopback_1000m` | go-stdlib | postgres | tls | loopback-tls | 1000m | 243.4 | 73.92 | 155.41 | 0.137 | 0.855 | 4178.7 | 9.0 | 149.9 | 61.9% | 0 |
| `node-express_postgres_loopback_1000m` | node-express | postgres | durable | loopback | 1000m | 236.4 | 75.21 | 168.72 | 0.187 | 0.781 | 4257.0 | 105.7 | 190.1 | 59.5% | 0 |
| `node-nestjs_postgres_loopback_1000m` | node-nestjs | postgres | durable | loopback | 1000m | 219.1 | 79.60 | 183.74 | 0.254 | 0.719 | 4590.4 | 160.8 | 191.0 | 59.6% | 0 |
| `java-spring_postgres_loopback_1000m` | java-spring | postgres | durable | loopback | 1000m | 165.7 | 97.55 | 186.00 | 0.448 | 0.544 | 6153.7 | 484.5 | 220.2 | 61.3% | 0 |
| `rust-poem_mysql_loopback_1000m` | rust-poem | mysql | durable | loopback | 1000m | 165.2 | 95.97 | 197.51 | 0.056 | 0.934 | 6119.5 | 3.8 | 680.7 | 60.7% | 0 |
| `go-stdlib_mysql_loopback_1000m` | go-stdlib | mysql | durable | loopback | 1000m | 157.3 | 100.20 | 194.07 | 0.085 | 0.906 | 6408.9 | 7.8 | 602.2 | 60.1% | 0 |
| `node-express_mysql_loopback_1000m` | node-express | mysql | durable | loopback | 1000m | 157.1 | 98.82 | 204.84 | 0.113 | 0.873 | 6403.3 | 117.0 | 597.0 | 59.2% | 0 |
| `node-nestjs_mysql_loopback_1000m` | node-nestjs | mysql | durable | loopback | 1000m | 153.2 | 99.59 | 202.20 | 0.126 | 0.858 | 6565.2 | 152.5 | 596.6 | 58.2% | 0 |
| `java-spring_mysql_loopback_1000m_warm` | java-spring | mysql | durable | loopback | 1000m | 134.2 | 104.99 | 299.41 | 0.242 | 0.724 | 7537.1 | 492.4 | 600.4 | 58.0% | 0 |
| `rust-poem_sqlite_wan-cf_1000m` | rust-poem | sqlite | durable | wan-cf | 1000m | 79.4 | 180.91 | 886.89 | 0.145 | 0.000 | 1822.4 | 3.4 | 0.0 | 9.8% | 0 |
| `go-stdlib_postgres_wan-cf_1000m` | go-stdlib | postgres | durable | wan-cf | 1000m | 64.2 | 225.77 | 1050.05 | 0.049 | 0.238 | 4470.3 | 7.2 | 159.6 | 13.4% | 0 |
| `node-express-mongo_mongodb_loopback_1000m` | node-express-mongo | mongodb | durable | loopback | 1000m | 35.2 | 456.19 | 682.69 | 0.280 | 0.721 | 28974.1 | 160.5 | 536.5 | 64.1% | 0 |

## Scenario: `csv_export`

| Run | Stack | DB | Mode | Net | Pod Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Anon (MB) | DB Mem (MB) | VM CPU % | Errs |
|---|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `rust-poem_postgres_loopback_1000m` | rust-poem | postgres | durable | loopback | 1000m | 4.7 | 839.78 | 1416.72 | 0.457 | 0.541 | 215724.9 | 7.5 | 222.2 | 59.8% | 0 |
| `java-spring_postgres_loopback_1000m_warm` | java-spring | postgres | durable | loopback | 1000m | 3.1 | 1194.71 | 2224.37 | 0.540 | 0.468 | 328909.5 | 728.9 | 221.1 | 62.3% | 0 |
| `go-stdlib_postgres_loopback_1000m` | go-stdlib | postgres | durable | loopback | 1000m | 3.0 | 1302.16 | 1894.53 | 0.559 | 0.436 | 329692.8 | 8.8 | 152.5 | 66.9% | 0 |
| `java-spring_postgres_loopback_1000m` | java-spring | postgres | durable | loopback | 1000m | 3.0 | 1212.99 | 1976.28 | 0.540 | 0.441 | 334004.0 | 686.4 | 221.1 | 62.4% | 0 |
| `node-express_sqlite_loopback_1000m` | node-express | sqlite | durable | loopback | 1000m | 2.8 | 1402.18 | 2905.52 | 0.978 | 0.000 | 353306.8 | 62.9 | 0.0 | 57.7% | 0 |
| `go-gin_sqlite_loopback_1000m` | go-gin | sqlite | durable | loopback | 1000m | 2.6 | 1434.95 | 1769.61 | 0.965 | 0.000 | 376648.0 | 10.8 | 0.0 | 58.3% | 0 |
| `go-stdlib_postgres-tls_loopback_1000m` | go-stdlib | postgres | tls | loopback-tls | 1000m | 2.6 | 1457.28 | 1997.54 | 0.553 | 0.441 | 378132.6 | 9.1 | 152.8 | 66.9% | 0 |
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | durable | loopback | 1000m | 2.5 | 1546.29 | 1887.91 | 0.986 | 0.000 | 400011.0 | 10.8 | 0.0 | 65.3% | 0 |
| `node-nestjs_sqlite_loopback_1000m` | node-nestjs | sqlite | durable | loopback | 1000m | 2.4 | 1653.24 | 2933.82 | 1.000 | 0.000 | 421388.7 | 162.3 | 0.0 | 58.2% | 0 |
| `go-stdlib_postgres_wan-cf_1000m` | go-stdlib | postgres | durable | wan-cf | 1000m | 2.2 | 1617.61 | 4247.27 | 0.364 | 0.336 | 311196.1 | 7.6 | 158.0 | 25.0% | 0 |
| `rust-poem_mysql_loopback_1000m` | rust-poem | mysql | durable | loopback | 1000m | 1.9 | 1745.88 | 3398.80 | 0.185 | 0.806 | 513975.2 | 6.0 | 680.9 | 58.8% | 0 |
| `node-nestjs_postgres_loopback_1000m` | node-nestjs | postgres | durable | loopback | 1000m | 1.9 | 1960.56 | 2125.97 | 0.704 | 0.286 | 513137.0 | 165.3 | 160.9 | 62.0% | 0 |
| `go-stdlib_mysql_loopback_1000m` | go-stdlib | mysql | durable | loopback | 1000m | 1.9 | 2039.24 | 3488.95 | 0.300 | 0.689 | 546755.6 | 7.7 | 624.6 | 62.0% | 0 |
| `node-express_postgres_loopback_1000m` | node-express | postgres | durable | loopback | 1000m | 1.8 | 2031.13 | 2282.83 | 0.741 | 0.249 | 556914.2 | 136.4 | 194.8 | 60.2% | 0 |
| `node-express_mysql_loopback_1000m` | node-express | mysql | durable | loopback | 1000m | 1.6 | 2343.03 | 3538.33 | 0.415 | 0.592 | 655373.0 | 133.4 | 619.5 | 59.1% | 0 |
| `java-spring_mysql_loopback_1000m_warm` | java-spring | mysql | durable | loopback | 1000m | 1.5 | 2585.41 | 3347.28 | 0.413 | 0.590 | 676710.1 | 587.6 | 605.8 | 59.2% | 0 |
| `node-nestjs_mysql_loopback_1000m` | node-nestjs | mysql | durable | loopback | 1000m | 1.4 | 2427.48 | 7925.30 | 0.466 | 0.542 | 702447.7 | 188.2 | 615.9 | 58.8% | 0 |
| `node-express_sqlite_loopback_500m` | node-express | sqlite | durable | loopback | 500m | 1.4 | 2874.29 | 3599.58 | 0.497 | 0.000 | 372132.0 | 64.7 | 0.0 | 34.7% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | durable | loopback | 500m | 1.2 | 3014.11 | 3720.25 | 0.496 | 0.000 | 416844.5 | 10.4 | 0.0 | 34.8% | 0 |
| `rust-poem_sqlite_wan-cf_1000m` | rust-poem | sqlite | durable | wan-cf | 1000m | 0.9 | 3716.58 | 4768.92 | 0.964 | 0.000 | 1014810.9 | 4.1 | 0.0 | 29.5% | 0 |
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | durable | loopback | 1000m | 0.8 | 4269.66 | 5538.78 | 0.994 | 0.000 | 1254517.3 | 7.9 | 0.0 | 60.6% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | durable | loopback | 500m | 0.4 | 7899.60 | 9379.66 | 0.496 | 0.000 | 1259116.4 | 8.0 | 0.0 | 34.1% | 0 |
| `node-express-mongo_mongodb_loopback_1000m` | node-express-mongo | mongodb | durable | loopback | 1000m | 0.0 | 0.00 | 0.00 | 0.144 | 0.836 | N/A | 160.9 | 579.6 | 58.7% | 4 |

## Scenario: `crud_write`

| Run | Stack | DB | Mode | Net | Pod Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Anon (MB) | DB Mem (MB) | VM CPU % | Errs |
|---|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `rust-poem_postgres-async_loopback_1000m` | rust-poem | postgres | async | loopback | 1000m | 2481.6 | 4.60 | 31.19 | 0.246 | 0.720 | 404.3 | 2.3 | 256.8 | 80.7% | 0 |
| `go-stdlib_postgres-async_loopback_1000m` | go-stdlib | postgres | async | loopback | 1000m | 2443.0 | 4.56 | 35.05 | 0.375 | 0.606 | 410.2 | 7.8 | 229.6 | 78.5% | 0 |
| `rust-poem_sqlite-batch_loopback_1000m` | rust-poem | sqlite | batch | loopback | 1000m | 2020.8 | 5.13 | 50.13 | 0.407 | 0.000 | 206.2 | 10.3 | 0.0 | 43.4% | 0 |
| `go-stdlib_sqlite-batch_loopback_1000m` | go-stdlib | sqlite | batch | loopback | 1000m | 1694.6 | 6.42 | 52.49 | 0.608 | 0.000 | 366.0 | 21.6 | 0.0 | 51.2% | 0 |
| `go-stdlib_postgres_loopback_1000m` | go-stdlib | postgres | durable | loopback | 1000m | 1489.4 | 10.17 | 19.61 | 0.247 | 0.514 | 532.0 | 8.3 | 193.2 | 76.1% | 0 |
| `rust-poem_postgres_loopback_1000m` | rust-poem | postgres | durable | loopback | 1000m | 1402.9 | 10.80 | 21.27 | 0.160 | 0.585 | 550.9 | 4.4 | 249.0 | 75.9% | 0 |
| `rust-poem_mysql-async_loopback_1000m` | rust-poem | mysql | async | loopback | 1000m | 1392.1 | 8.35 | 55.97 | 0.217 | 0.671 | 658.8 | 2.8 | 614.1 | 73.3% | 0 |
| `go-stdlib_postgres-tls_loopback_1000m` | go-stdlib | postgres | tls | loopback-tls | 1000m | 1368.2 | 10.70 | 27.30 | 0.258 | 0.532 | 586.2 | 8.7 | 187.2 | 78.1% | 0 |
| `go-stdlib_mysql-async_loopback_1000m` | go-stdlib | mysql | async | loopback | 1000m | 1245.1 | 9.19 | 78.50 | 0.283 | 0.615 | 731.3 | 7.5 | 607.5 | 71.7% | 0 |
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | durable | loopback | 1000m | 1167.6 | 6.74 | 46.84 | 0.613 | 0.000 | 541.1 | 23.0 | 0.0 | 50.4% | 0 |
| `node-express_postgres_loopback_1000m` | node-express | postgres | durable | loopback | 1000m | 1149.3 | 13.14 | 25.75 | 0.395 | 0.500 | 788.4 | 137.3 | 248.5 | 80.8% | 0 |
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | durable | loopback | 1000m | 1100.5 | 7.02 | 53.62 | 0.383 | 0.000 | 362.5 | 14.8 | 0.0 | 46.2% | 0 |
| `go-gin_sqlite_loopback_1000m` | go-gin | sqlite | durable | loopback | 1000m | 1096.4 | 5.99 | 72.14 | 0.572 | 0.000 | 532.4 | 11.1 | 0.0 | 53.4% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | durable | loopback | 500m | 1090.0 | 7.18 | 53.79 | 0.390 | 0.000 | 368.8 | 14.9 | 0.0 | 47.7% | 0 |
| `node-express_sqlite_loopback_1000m` | node-express | sqlite | durable | loopback | 1000m | 1023.8 | 7.97 | 59.07 | 0.535 | 0.000 | 542.1 | 67.6 | 0.0 | 48.0% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | durable | loopback | 500m | 754.6 | 7.56 | 91.61 | 0.398 | 0.000 | 535.8 | 10.6 | 0.0 | 36.1% | 0 |
| `node-express_sqlite_loopback_500m` | node-express | sqlite | durable | loopback | 500m | 735.2 | 8.59 | 72.89 | 0.395 | 0.000 | 543.6 | 67.7 | 0.0 | 36.1% | 0 |
| `node-nestjs_sqlite_loopback_1000m` | node-nestjs | sqlite | durable | loopback | 1000m | 689.9 | 15.55 | 71.20 | 0.753 | 0.000 | 1092.0 | 197.0 | 0.0 | 53.1% | 0 |
| `node-nestjs_postgres_loopback_1000m` | node-nestjs | postgres | durable | loopback | 1000m | 490.5 | 28.88 | 74.70 | 0.528 | 0.429 | 2003.8 | 171.8 | 208.5 | 76.5% | 0 |
| `java-spring_postgres_loopback_1000m` | java-spring | postgres | durable | loopback | 1000m | 476.4 | 28.77 | 82.68 | 0.750 | 0.248 | 2124.9 | 687.3 | 243.4 | 82.0% | 0 |
| `java-spring_postgres_loopback_1000m_warm` | java-spring | postgres | durable | loopback | 1000m | 472.2 | 29.78 | 83.91 | 0.729 | 0.246 | 2103.7 | 734.0 | 243.7 | 83.7% | 0 |
| `node-express-mongo_mongodb_loopback_1000m` | node-express-mongo | mongodb | durable | loopback | 1000m | 372.4 | 38.42 | 99.74 | 0.317 | 0.686 | 2739.6 | 161.0 | 593.7 | 76.3% | 0 |
| `node-express_mysql_loopback_1000m` | node-express | mysql | durable | loopback | 1000m | 276.7 | 56.42 | 109.24 | 0.130 | 0.240 | 1393.3 | 132.6 | 623.7 | 41.1% | 0 |
| `go-stdlib_mysql_loopback_1000m` | go-stdlib | mysql | durable | loopback | 1000m | 256.5 | 61.54 | 131.61 | 0.070 | 0.270 | 1348.8 | 7.8 | 604.9 | 39.9% | 0 |
| `rust-poem_mysql_loopback_1000m` | rust-poem | mysql | durable | loopback | 1000m | 242.7 | 63.34 | 127.67 | 0.044 | 0.253 | 1252.7 | 6.0 | 682.6 | 35.0% | 0 |
| `node-nestjs_mysql_loopback_1000m` | node-nestjs | mysql | durable | loopback | 1000m | 217.7 | 70.68 | 190.63 | 0.299 | 0.281 | 2728.6 | 197.7 | 599.0 | 53.9% | 0 |
| `java-spring_mysql_loopback_1000m_warm` | java-spring | mysql | durable | loopback | 1000m | 213.0 | 70.67 | 160.21 | 0.485 | 0.288 | 3698.4 | 589.2 | 603.0 | 67.8% | 0 |

## Scenario: `tx_orders`

| Run | Stack | DB | Mode | Net | Pod Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Anon (MB) | DB Mem (MB) | VM CPU % | Errs |
|---|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `rust-poem_sqlite-batch_loopback_1000m` | rust-poem | sqlite | batch | loopback | 1000m | 1727.6 | 7.55 | 66.27 | 0.450 | 0.000 | 268.3 | 17.5 | 0.0 | 46.5% | 0 |
| `rust-poem_postgres-async_loopback_1000m` | rust-poem | postgres | async | loopback | 1000m | 1325.9 | 13.45 | 53.59 | 0.239 | 0.737 | 752.6 | 2.8 | 286.0 | 77.6% | 0 |
| `go-stdlib_sqlite-batch_loopback_1000m` | go-stdlib | sqlite | batch | loopback | 1000m | 1320.8 | 11.76 | 72.31 | 0.621 | 0.000 | 491.0 | 30.8 | 0.0 | 50.9% | 0 |
| `go-stdlib_postgres-async_loopback_1000m` | go-stdlib | postgres | async | loopback | 1000m | 1100.3 | 16.01 | 62.14 | 0.334 | 0.652 | 916.8 | 8.4 | 219.1 | 74.2% | 0 |
| `rust-poem_postgres_loopback_1000m` | rust-poem | postgres | durable | loopback | 1000m | 1082.2 | 21.61 | 41.95 | 0.200 | 0.731 | 874.3 | 4.4 | 274.0 | 83.8% | 0 |
| `rust-poem_mysql-async_loopback_1000m` | rust-poem | mysql | async | loopback | 1000m | 1050.3 | 16.29 | 126.79 | 0.216 | 0.679 | 869.4 | 3.2 | 642.5 | 72.9% | 0 |
| `go-stdlib_postgres_loopback_1000m` | go-stdlib | postgres | durable | loopback | 1000m | 960.4 | 23.41 | 52.03 | 0.298 | 0.653 | 1010.9 | 8.8 | 225.2 | 83.8% | 0 |
| `go-stdlib_mysql-async_loopback_1000m` | go-stdlib | mysql | async | loopback | 1000m | 849.6 | 21.14 | 113.56 | 0.285 | 0.631 | 1117.7 | 7.6 | 630.8 | 72.0% | 0 |
| `go-gin_sqlite_loopback_1000m` | go-gin | sqlite | durable | loopback | 1000m | 832.0 | 11.74 | 138.38 | 0.574 | 0.000 | 702.4 | 23.2 | 0.0 | 54.3% | 0 |
| `node-express_sqlite_loopback_1000m` | node-express | sqlite | durable | loopback | 1000m | 830.2 | 13.45 | 73.74 | 0.515 | 0.000 | 632.0 | 72.7 | 0.0 | 47.9% | 0 |
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | durable | loopback | 1000m | 823.5 | 12.50 | 137.52 | 0.555 | 0.000 | 703.8 | 28.3 | 0.0 | 53.1% | 0 |
| `node-nestjs_sqlite_loopback_1000m` | node-nestjs | sqlite | durable | loopback | 1000m | 817.5 | 14.14 | 73.42 | 0.535 | 0.000 | 662.5 | 196.6 | 0.0 | 49.2% | 0 |
| `go-stdlib_postgres-tls_loopback_1000m` | go-stdlib | postgres | tls | loopback-tls | 1000m | 811.6 | 26.69 | 62.00 | 0.291 | 0.698 | 1247.7 | 9.2 | 199.5 | 80.4% | 0 |
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | durable | loopback | 1000m | 801.9 | 14.05 | 76.68 | 0.422 | 0.000 | 547.9 | 17.9 | 0.0 | 47.7% | 0 |
| `node-express_sqlite_loopback_500m` | node-express | sqlite | durable | loopback | 500m | 793.3 | 14.43 | 95.15 | 0.484 | 0.000 | 618.7 | 71.5 | 0.0 | 47.3% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | durable | loopback | 500m | 789.5 | 14.27 | 111.12 | 0.405 | 0.000 | 526.0 | 18.0 | 0.0 | 46.9% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | durable | loopback | 500m | 634.7 | 19.59 | 163.47 | 0.477 | 0.000 | 763.9 | 22.4 | 0.0 | 46.9% | 0 |
| `rust-poem_mysql_loopback_1000m` | rust-poem | mysql | durable | loopback | 1000m | 626.3 | 36.21 | 73.62 | 0.144 | 0.553 | 1113.5 | 6.0 | 700.0 | 67.6% | 0 |
| `node-express_postgres_loopback_1000m` | node-express | postgres | durable | loopback | 1000m | 621.4 | 35.44 | 81.99 | 0.337 | 0.636 | 1589.8 | 137.5 | 293.5 | 78.7% | 0 |
| `node-nestjs_postgres_loopback_1000m` | node-nestjs | postgres | durable | loopback | 1000m | 573.1 | 39.07 | 79.27 | 0.403 | 0.568 | 1730.6 | 172.3 | 231.6 | 76.2% | 0 |
| `go-stdlib_mysql_loopback_1000m` | go-stdlib | mysql | durable | loopback | 1000m | 554.6 | 40.15 | 122.67 | 0.214 | 0.549 | 1401.4 | 8.2 | 621.3 | 73.3% | 0 |
| `node-nestjs_mysql_loopback_1000m` | node-nestjs | mysql | durable | loopback | 1000m | 490.2 | 46.72 | 132.27 | 0.343 | 0.440 | 1634.1 | 198.5 | 611.9 | 68.7% | 0 |
| `node-express_mysql_loopback_1000m` | node-express | mysql | durable | loopback | 1000m | 469.7 | 46.59 | 117.69 | 0.301 | 0.429 | 1612.5 | 133.1 | 635.3 | 69.8% | 0 |
| `java-spring_postgres_loopback_1000m_warm` | java-spring | postgres | durable | loopback | 1000m | 415.3 | 57.88 | 102.57 | 0.680 | 0.333 | 2439.7 | 565.6 | 249.5 | 81.2% | 0 |
| `java-spring_postgres_loopback_1000m` | java-spring | postgres | durable | loopback | 1000m | 382.4 | 61.84 | 123.85 | 0.646 | 0.352 | 2660.7 | 568.6 | 248.4 | 81.8% | 0 |
| `java-spring_mysql_loopback_1000m_warm` | java-spring | mysql | durable | loopback | 1000m | 293.8 | 76.79 | 200.89 | 0.609 | 0.392 | 3407.2 | 589.9 | 613.2 | 79.9% | 0 |
| `node-express-mongo_mongodb_loopback_1000m` | node-express-mongo | mongodb | durable | loopback | 1000m | 251.8 | 93.60 | 173.16 | 0.308 | 0.708 | 4155.6 | 161.1 | 578.3 | 74.2% | 0 |
| `go-stdlib_postgres_wan-cf_1000m` | go-stdlib | postgres | durable | wan-cf | 1000m | 100.7 | 221.22 | 994.20 | 0.072 | 0.135 | 2056.2 | 7.5 | 196.9 | 13.3% | 0 |
| `rust-poem_sqlite_wan-cf_1000m` | rust-poem | sqlite | durable | wan-cf | 1000m | 100.5 | 211.73 | 913.70 | 0.077 | 0.000 | 770.1 | 9.6 | 0.0 | 9.7% | 0 |

## Scenario: `io_in_tx`

| Run | Stack | DB | Mode | Net | Pod Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Anon (MB) | DB Mem (MB) | VM CPU % | Errs |
|---|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `rust-poem_postgres-async_loopback_1000m` | rust-poem | postgres | async | loopback | 1000m | 799.5 | 29.22 | 41.64 | 0.224 | 0.458 | 871.5 | 3.9 | 310.5 | 65.1% | 0 |
| `go-stdlib_postgres-async_loopback_1000m` | go-stdlib | postgres | async | loopback | 1000m | 779.5 | 29.55 | 44.59 | 0.370 | 0.475 | 1100.4 | 8.4 | 228.4 | 70.7% | 0 |
| `rust-poem_mysql-async_loopback_1000m` | rust-poem | mysql | async | loopback | 1000m | 708.7 | 29.86 | 116.39 | 0.235 | 0.553 | 1128.7 | 4.5 | 661.8 | 71.3% | 0 |
| `go-stdlib_mysql-async_loopback_1000m` | go-stdlib | mysql | async | loopback | 1000m | 633.6 | 33.69 | 121.02 | 0.322 | 0.555 | 1435.8 | 8.0 | 648.0 | 76.2% | 0 |
| `rust-poem_postgres_loopback_1000m` | rust-poem | postgres | durable | loopback | 1000m | 573.9 | 40.30 | 62.99 | 0.172 | 0.462 | 1132.8 | 4.9 | 277.1 | 72.6% | 0 |
| `go-stdlib_postgres_loopback_1000m` | go-stdlib | postgres | durable | loopback | 1000m | 569.6 | 40.85 | 63.08 | 0.279 | 0.481 | 1369.6 | 8.8 | 209.6 | 77.1% | 0 |
| `node-express_postgres_loopback_1000m` | node-express | postgres | durable | loopback | 1000m | 405.0 | 56.16 | 109.64 | 0.446 | 0.493 | 2363.8 | 146.0 | 314.6 | 81.2% | 0 |
| `node-nestjs_postgres_loopback_1000m` | node-nestjs | postgres | durable | loopback | 1000m | 386.9 | 59.27 | 121.22 | 0.498 | 0.443 | 2476.8 | 188.4 | 233.7 | 80.4% | 0 |
| `rust-poem_mysql_loopback_1000m` | rust-poem | mysql | durable | loopback | 1000m | 378.3 | 59.76 | 157.59 | 0.130 | 0.414 | 1477.7 | 6.4 | 709.4 | 65.5% | 0 |
| `go-stdlib_mysql_loopback_1000m` | go-stdlib | mysql | durable | loopback | 1000m | 352.5 | 64.16 | 154.90 | 0.206 | 0.454 | 1872.4 | 8.2 | 630.1 | 67.4% | 0 |
| `node-nestjs_mysql_loopback_1000m` | node-nestjs | mysql | durable | loopback | 1000m | 301.5 | 75.80 | 172.88 | 0.393 | 0.342 | 2540.4 | 207.5 | 620.5 | 67.7% | 0 |
| `node-express_mysql_loopback_1000m` | node-express | mysql | durable | loopback | 1000m | 273.6 | 79.76 | 219.55 | 0.327 | 0.326 | 2429.3 | 151.4 | 636.8 | 62.6% | 0 |
| `java-spring_postgres_loopback_1000m_warm` | java-spring | postgres | durable | loopback | 1000m | 266.4 | 88.51 | 162.97 | 0.745 | 0.239 | 3787.6 | 573.9 | 251.5 | 81.1% | 0 |
| `java-spring_postgres_loopback_1000m` | java-spring | postgres | durable | loopback | 1000m | 253.5 | 91.12 | 206.44 | 0.749 | 0.232 | 3936.2 | 575.3 | 250.2 | 81.2% | 0 |
| `java-spring_mysql_loopback_1000m_warm` | java-spring | mysql | durable | loopback | 1000m | 224.8 | 101.64 | 228.47 | 0.627 | 0.354 | 4432.8 | 594.6 | 621.9 | 84.7% | 0 |
| `node-express-mongo_mongodb_loopback_1000m` | node-express-mongo | mongodb | durable | loopback | 1000m | 182.9 | 121.95 | 216.77 | 0.347 | 0.635 | 5546.4 | 168.1 | 506.4 | 74.9% | 0 |
| `go-stdlib_postgres_wan-cf_1000m` | go-stdlib | postgres | durable | wan-cf | 1000m | 107.8 | 206.00 | 893.46 | 0.096 | 0.146 | 2244.3 | 8.2 | 210.3 | 15.2% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | durable | loopback | 500m | 36.8 | 424.05 | 2601.37 | 0.044 | 0.000 | 1258.3 | 22.5 | 0.0 | 10.2% | 0 |
| `go-gin_sqlite_loopback_1000m` | go-gin | sqlite | durable | loopback | 1000m | 36.7 | 395.90 | 2775.21 | 0.044 | 0.000 | 1219.9 | 23.2 | 0.0 | 10.8% | 0 |
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | durable | loopback | 1000m | 36.6 | 398.41 | 2639.33 | 0.046 | 0.000 | 1262.7 | 28.3 | 0.0 | 11.3% | 0 |
| `go-stdlib_sqlite-batch_loopback_1000m` | go-stdlib | sqlite | batch | loopback | 1000m | 36.2 | 456.32 | 2462.55 | 0.048 | 0.000 | 1330.5 | 30.8 | 0.0 | 10.0% | 0 |
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | durable | loopback | 1000m | 35.6 | 638.80 | 921.53 | 0.032 | 0.000 | 930.3 | 18.1 | 0.0 | 9.8% | 0 |
| `rust-poem_sqlite-batch_loopback_1000m` | rust-poem | sqlite | batch | loopback | 1000m | 35.4 | 637.13 | 1029.28 | 0.033 | 0.000 | 953.4 | 18.2 | 0.0 | 9.9% | 0 |
| `node-nestjs_sqlite_loopback_1000m` | node-nestjs | sqlite | durable | loopback | 1000m | 35.3 | 650.58 | 775.09 | 0.090 | 0.000 | 2631.4 | 208.7 | 0.0 | 14.6% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | durable | loopback | 500m | 35.2 | 640.00 | 1026.33 | 0.034 | 0.000 | 967.5 | 18.0 | 0.0 | 11.3% | 0 |
| `node-express_sqlite_loopback_500m` | node-express | sqlite | durable | loopback | 500m | 34.7 | 657.01 | 882.57 | 0.092 | 0.000 | 2727.6 | 67.3 | 0.0 | 14.2% | 0 |
| `node-express_sqlite_loopback_1000m` | node-express | sqlite | durable | loopback | 1000m | 34.7 | 651.27 | 1008.39 | 0.081 | 0.000 | 2381.7 | 85.4 | 0.0 | 12.0% | 0 |
| `rust-poem_sqlite_wan-cf_1000m` | rust-poem | sqlite | durable | wan-cf | 1000m | 33.8 | 643.66 | 1416.50 | 0.037 | 0.000 | 1081.4 | 9.9 | 0.0 | 8.0% | 0 |

## Scenario: `image_upload`

| Run | Stack | DB | Mode | Net | Pod Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Anon (MB) | DB Mem (MB) | VM CPU % | Errs |
|---|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `go-stdlib_postgres_loopback_1000m` | go-stdlib | postgres | durable | loopback | 1000m | 315.5 | 10.70 | 457.17 | 0.243 | 0.137 | 1237.4 | 9.1 | 228.0 | 46.2% | 0 |
| `rust-poem_postgres-async_loopback_1000m` | rust-poem | postgres | async | loopback | 1000m | 308.5 | 14.01 | 42.25 | 0.448 | 0.069 | 1709.7 | 4.1 | 303.2 | 53.3% | 0 |
| `go-stdlib_mysql-async_loopback_1000m` | go-stdlib | mysql | async | loopback | 1000m | 286.0 | 8.51 | 376.67 | 0.227 | 0.120 | 1236.9 | 8.9 | 626.2 | 39.9% | 0 |
| `go-gin_sqlite_loopback_1000m` | go-gin | sqlite | durable | loopback | 1000m | 277.6 | 7.74 | 81.97 | 0.363 | 0.000 | 1308.0 | 13.9 | 0.0 | 36.1% | 0 |
| `rust-poem_mysql-async_loopback_1000m` | rust-poem | mysql | async | loopback | 1000m | 271.4 | 13.46 | 416.84 | 0.389 | 0.121 | 1922.5 | 4.6 | 650.3 | 45.8% | 0 |
| `go-stdlib_postgres-async_loopback_1000m` | go-stdlib | postgres | async | loopback | 1000m | 269.6 | 6.92 | 30.08 | 0.198 | 0.100 | 1127.3 | 8.8 | 247.5 | 35.8% | 0 |
| `node-nestjs_sqlite_loopback_1000m` | node-nestjs | sqlite | durable | loopback | 1000m | 263.3 | 9.13 | 551.11 | 0.358 | 0.000 | 1359.6 | 209.1 | 0.0 | 33.4% | 0 |
| `node-express_sqlite_loopback_1000m` | node-express | sqlite | durable | loopback | 1000m | 260.1 | 10.88 | 578.20 | 0.490 | 0.000 | 1911.8 | 96.5 | 0.0 | 41.9% | 0 |
| `java-spring_postgres_loopback_1000m` | java-spring | postgres | durable | loopback | 1000m | 255.9 | 18.15 | 356.27 | 0.668 | 0.107 | 3070.9 | 575.7 | 247.7 | 66.2% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | durable | loopback | 500m | 255.1 | 14.13 | 103.66 | 0.271 | 0.000 | 1086.0 | 23.6 | 0.0 | 41.5% | 0 |
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | durable | loopback | 1000m | 253.6 | 13.02 | 478.44 | 0.392 | 0.000 | 1570.8 | 27.2 | 0.0 | 37.9% | 0 |
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | durable | loopback | 1000m | 237.5 | 14.57 | 196.34 | 0.264 | 0.000 | 1128.2 | 28.7 | 0.0 | 41.1% | 0 |
| `rust-poem_postgres_loopback_1000m` | rust-poem | postgres | durable | loopback | 1000m | 223.3 | 16.62 | 510.80 | 0.324 | 0.149 | 2156.2 | 4.9 | 295.7 | 46.4% | 0 |
| `java-spring_postgres_loopback_1000m_warm` | java-spring | postgres | durable | loopback | 1000m | 221.5 | 16.52 | 357.11 | 0.525 | 0.123 | 2925.8 | 574.2 | 239.0 | 56.1% | 0 |
| `node-nestjs_postgres_loopback_1000m` | node-nestjs | postgres | durable | loopback | 1000m | 207.1 | 24.32 | 159.18 | 0.609 | 0.152 | 3735.9 | 229.0 | 196.1 | 63.2% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | durable | loopback | 500m | 196.9 | 13.49 | 91.87 | 0.310 | 0.000 | 1572.3 | 27.6 | 0.0 | 30.3% | 0 |
| `go-stdlib_mysql_loopback_1000m` | go-stdlib | mysql | durable | loopback | 1000m | 196.3 | 23.31 | 457.62 | 0.163 | 0.145 | 1571.4 | 8.8 | 634.6 | 39.7% | 0 |
| `node-express_postgres_loopback_1000m` | node-express | postgres | durable | loopback | 1000m | 194.1 | 15.71 | 483.80 | 0.287 | 0.119 | 2133.6 | 195.5 | 278.4 | 42.7% | 0 |
| `node-express_sqlite_loopback_500m` | node-express | sqlite | durable | loopback | 500m | 170.7 | 12.90 | 693.53 | 0.335 | 0.000 | 1986.1 | 93.9 | 0.0 | 32.5% | 0 |
| `node-express_mysql_loopback_1000m` | node-express | mysql | durable | loopback | 1000m | 162.8 | 30.47 | 920.11 | 0.313 | 0.125 | 2737.6 | 197.7 | 633.9 | 46.7% | 0 |
| `rust-poem_mysql_loopback_1000m` | rust-poem | mysql | durable | loopback | 1000m | 162.5 | 30.15 | 782.77 | 0.238 | 0.142 | 2444.5 | 13.9 | 713.1 | 42.8% | 0 |
| `java-spring_mysql_loopback_1000m_warm` | java-spring | mysql | durable | loopback | 1000m | 149.9 | 30.68 | 1093.67 | 0.298 | 0.163 | 3144.4 | 585.3 | 606.8 | 47.3% | 0 |
| `node-nestjs_mysql_loopback_1000m` | node-nestjs | mysql | durable | loopback | 1000m | 147.2 | 36.57 | 278.49 | 0.436 | 0.150 | 4049.9 | 210.7 | 622.2 | 55.1% | 0 |
| `node-express-mongo_mongodb_loopback_1000m` | node-express-mongo | mongodb | durable | loopback | 1000m | 143.8 | 42.50 | 401.54 | 0.380 | 0.502 | 6138.2 | 185.8 | 474.6 | 67.5% | 0 |
| `rust-poem_sqlite_wan-cf_1000m` | rust-poem | sqlite | durable | wan-cf | 1000m | 22.8 | 314.44 | 1303.85 | 0.044 | 0.000 | 1941.8 | 10.6 | 0.0 | 10.4% | 0 |
| `go-stdlib_postgres_wan-cf_1000m` | go-stdlib | postgres | durable | wan-cf | 1000m | 15.8 | 296.20 | 2760.73 | 0.022 | 0.066 | 5504.8 | 8.9 | 210.9 | 10.9% | 0 |
