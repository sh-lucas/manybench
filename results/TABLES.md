# ManyBench Aggregated Results


## Scenario: `mixed_workload`

| Run | Stack | DB | Mode | Net | Pod Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Anon (MB) | DB Mem (MB) | VM CPU % | Errs |
|---|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `rust-poem-rusqlite_sqlite-batch-full_loopback_1000m` | rust-poem-rusqlite | sqlite | batch-full | loopback | 1000m | 960.3 | 24.87 | 169.51 | 0.983 | 0.000 | 1044.4 | 55.1 | 0.0 | 70.4% | 0 |
| `rust-poem-rusqlite_sqlite-batch_loopback_1000m` | rust-poem-rusqlite | sqlite | batch | loopback | 1000m | 955.0 | 21.06 | 204.78 | 0.994 | 0.000 | 1048.6 | 62.3 | 0.0 | 64.6% | 0 |
| `go-stdlib-cgo_sqlite-batch-full_loopback_1000m` | go-stdlib-cgo | sqlite | batch-full | loopback | 1000m | 917.1 | 22.12 | 207.16 | 0.990 | 0.000 | 1087.1 | 59.0 | 0.0 | 71.7% | 0 |
| `rust-poem-rusqlite_sqlite_loopback_1000m` | rust-poem-rusqlite | sqlite | durable | loopback | 1000m | 904.4 | 21.33 | 191.46 | 0.982 | 0.000 | 1107.4 | 82.8 | 0.0 | 63.5% | 0 |
| `go-stdlib-cgo_sqlite-batch_loopback_1000m` | go-stdlib-cgo | sqlite | batch | loopback | 1000m | 878.4 | 16.31 | 241.38 | 0.987 | 0.000 | 1138.6 | 62.5 | 0.0 | 64.6% | 0 |
| `go-stdlib-cgo_sqlite_loopback_1000m` | go-stdlib-cgo | sqlite | durable | loopback | 1000m | 856.5 | 14.40 | 272.63 | 0.994 | 0.000 | 1167.7 | 60.4 | 0.0 | 64.9% | 0 |
| `node-express_sqlite_loopback_1000m` | node-express | sqlite | durable | loopback | 1000m | 846.9 | 19.98 | 173.54 | 0.895 | 0.000 | 1065.9 | 67.7 | 0.0 | 60.4% | 0 |
| `rust-poem_sqlite-batch-full_loopback_1000m` | rust-poem | sqlite | batch-full | loopback | 1000m | 805.7 | 27.27 | 215.13 | 0.991 | 0.000 | 1240.9 | 25.9 | 0.0 | 68.9% | 0 |
| `node-nestjs_sqlite_loopback_1000m` | node-nestjs | sqlite | durable | loopback | 1000m | 773.5 | 22.63 | 213.56 | 0.913 | 0.000 | 1191.8 | 161.7 | 0.0 | 60.8% | 0 |
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | durable | loopback | 1000m | 704.0 | 36.54 | 235.85 | 0.993 | 0.000 | 1426.5 | 27.5 | 0.0 | 64.2% | 0 |
| `rust-poem_sqlite-batch_loopback_1000m` | rust-poem | sqlite | batch | loopback | 1000m | 678.2 | 35.27 | 254.66 | 0.994 | 0.000 | 1476.8 | 27.0 | 0.0 | 64.0% | 0 |
| `rust-poem-rusqlite_sqlite-full_loopback_1000m` | rust-poem-rusqlite | sqlite | full | loopback | 1000m | 674.4 | 2.07 | 245.77 | 0.765 | 0.000 | 1156.8 | 44.2 | 0.0 | 67.4% | 0 |
| `go-stdlib-cgo_sqlite-full_loopback_1000m` | go-stdlib-cgo | sqlite | full | loopback | 1000m | 654.1 | 1.95 | 567.03 | 0.860 | 0.000 | 1323.1 | 48.0 | 0.0 | 73.0% | 0 |
| `rust-poem_postgres_loopback_1000m` | rust-poem | postgres | durable | loopback | 1000m | 649.6 | 14.89 | 678.83 | 0.102 | 0.891 | 1549.1 | 5.7 | 361.6 | 68.7% | 0 |
| `rust-poem_postgres-async_loopback_1000m` | rust-poem | postgres | async | loopback | 1000m | 618.4 | 8.00 | 1046.22 | 0.095 | 0.904 | 1634.8 | 5.1 | 376.0 | 65.8% | 0 |
| `go-gin_postgres_loopback_1000m` | go-gin | postgres | durable | loopback | 1000m | 616.7 | 19.05 | 584.58 | 0.174 | 0.822 | 1636.3 | 11.2 | 188.0 | 69.4% | 0 |
| `go-stdlib_postgres-async_loopback_1000m` | go-stdlib | postgres | async | loopback | 1000m | 616.0 | 9.04 | 983.41 | 0.159 | 0.838 | 1632.6 | 9.6 | 273.9 | 65.3% | 0 |
| `go-stdlib_postgres_loopback_1000m` | go-stdlib | postgres | durable | loopback | 1000m | 608.8 | 17.09 | 688.92 | 0.154 | 0.838 | 1659.3 | 9.1 | 181.2 | 68.3% | 0 |
| `rust-poem_sqlite-full_loopback_1000m` | rust-poem | sqlite | full | loopback | 1000m | 589.6 | 4.51 | 270.73 | 0.873 | 0.000 | 1514.7 | 24.8 | 0.0 | 70.9% | 0 |
| `node-express_postgres_loopback_1000m` | node-express | postgres | durable | loopback | 1000m | 589.5 | 22.25 | 684.37 | 0.248 | 0.752 | 1709.1 | 135.8 | 288.9 | 68.7% | 0 |
| `go-stdlib_postgres-tls_loopback-tls_1000m` | go-stdlib | postgres | tls | loopback-tls | 1000m | 567.5 | 19.60 | 740.92 | 0.154 | 0.840 | 1772.6 | 11.8 | 233.5 | 68.5% | 0 |
| `node-express_postgres-async_loopback_1000m` | node-express | postgres | async | loopback | 1000m | 553.9 | 12.98 | 1017.63 | 0.238 | 0.760 | 1825.4 | 91.1 | 285.4 | 64.5% | 0 |
| `node-express_sqlite_loopback_500m` | node-express | sqlite | durable | loopback | 500m | 504.4 | 55.72 | 273.93 | 0.489 | 0.000 | 976.0 | 46.0 | 0.0 | 36.4% | 0 |
| `node-nestjs_postgres_loopback_1000m` | node-nestjs | postgres | durable | loopback | 1000m | 477.0 | 44.02 | 646.87 | 0.324 | 0.672 | 2111.2 | 164.6 | 294.3 | 67.2% | 0 |
| `go-gin_sqlite_loopback_1000m` | go-gin | sqlite | durable | loopback | 1000m | 472.6 | 28.29 | 534.92 | 0.975 | 0.000 | 2118.1 | 35.0 | 0.0 | 61.2% | 0 |
| `rust-poem-rusqlite_sqlite_loopback_500m` | rust-poem-rusqlite | sqlite | durable | loopback | 500m | 471.9 | 74.14 | 391.38 | 0.499 | 0.000 | 1065.1 | 62.1 | 0.0 | 36.8% | 0 |
| `go-stdlib_sqlite-batch_loopback_1000m` | go-stdlib | sqlite | batch | loopback | 1000m | 470.1 | 24.98 | 550.91 | 0.984 | 0.000 | 2126.9 | 37.0 | 0.0 | 60.5% | 0 |
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | durable | loopback | 1000m | 469.6 | 31.33 | 598.51 | 0.988 | 0.000 | 2131.7 | 12.7 | 0.0 | 61.6% | 0 |
| `go-stdlib_sqlite-batch-full_loopback_1000m` | go-stdlib | sqlite | batch-full | loopback | 1000m | 449.5 | 33.75 | 610.16 | 0.991 | 0.000 | 2224.2 | 33.5 | 0.0 | 65.8% | 0 |
| `go-stdlib_sqlite-full_loopback_1000m` | go-stdlib | sqlite | full | loopback | 1000m | 441.0 | 30.57 | 590.85 | 0.964 | 0.000 | 2208.1 | 27.2 | 0.0 | 72.3% | 0 |
| `go-stdlib-cgo_sqlite_loopback_500m` | go-stdlib-cgo | sqlite | durable | loopback | 500m | 432.3 | 22.49 | 502.66 | 0.495 | 0.000 | 1157.5 | 49.7 | 0.0 | 36.3% | 0 |
| `node-express_postgres_k8s-gke-sim_500m+500m` | node-express | postgres | durable | k8s-gke-sim | 500m+500m | 384.7 | 61.19 | 714.48 | 0.215 | 0.494 | 1885.0 | 76.3 | 298.8 | 52.4% | 0 |
| `rust-poem_postgres_k8s-pod_500m+500m` | rust-poem | postgres | durable | k8s-pod | 500m+500m | 372.1 | 35.66 | 993.14 | 0.058 | 0.501 | 1522.7 | 6.2 | 362.3 | 44.7% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | durable | loopback | 500m | 371.8 | 85.22 | 403.70 | 0.499 | 0.000 | 1352.7 | 21.9 | 0.0 | 34.9% | 0 |
| `node-express_postgres_k8s-pod_500m+500m` | node-express | postgres | durable | k8s-pod | 500m+500m | 367.3 | 47.85 | 902.29 | 0.199 | 0.492 | 1927.0 | 71.6 | 289.3 | 51.8% | 0 |
| `java-spring_postgres_loopback_1000m` | java-spring | postgres | durable | loopback | 1000m | 367.2 | 56.68 | 509.87 | 0.514 | 0.489 | 2769.6 | 510.2 | 292.6 | 69.2% | 0 |
| `go-stdlib_postgres_k8s-pod_500m+500m` | go-stdlib | postgres | durable | k8s-pod | 500m+500m | 360.3 | 39.84 | 935.64 | 0.102 | 0.492 | 1696.3 | 9.3 | 276.1 | 46.0% | 0 |
| `go-stdlib_postgres_k8s-gke-sim_500m+500m` | go-stdlib | postgres | durable | k8s-gke-sim | 500m+500m | 326.8 | 63.13 | 1264.10 | 0.094 | 0.496 | 1859.9 | 11.9 | 239.0 | 45.9% | 0 |
| `rust-poem_mysql-async_loopback_1000m` | rust-poem | mysql | async | loopback | 1000m | 322.9 | 13.80 | 2248.44 | 0.058 | 0.951 | 3146.3 | 4.5 | 715.1 | 65.2% | 0 |
| `go-stdlib_mysql-async_loopback_1000m` | go-stdlib | mysql | async | loopback | 1000m | 312.4 | 18.18 | 2044.63 | 0.082 | 0.901 | 3197.5 | 8.1 | 710.4 | 66.1% | 0 |
| `rust-poem_postgres_k8s-gke-sim_500m+500m` | rust-poem | postgres | durable | k8s-gke-sim | 500m+500m | 310.0 | 51.10 | 1366.30 | 0.058 | 0.498 | 1825.4 | 9.6 | 394.4 | 43.4% | 0 |
| `go-stdlib_mysql_loopback_1000m` | go-stdlib | mysql | durable | loopback | 1000m | 303.1 | 34.02 | 1856.69 | 0.085 | 0.915 | 3319.8 | 8.1 | 696.7 | 66.9% | 0 |
| `rust-poem_mysql_loopback_1000m` | rust-poem | mysql | durable | loopback | 1000m | 300.8 | 24.50 | 2053.13 | 0.058 | 0.934 | 3331.9 | 5.0 | 1011.1 | 69.3% | 0 |
| `rust-poem_postgres-async_k8s-gke-sim_500m+500m` | rust-poem | postgres | async | k8s-gke-sim | 500m+500m | 296.1 | 13.96 | 1719.12 | 0.058 | 0.501 | 1922.0 | 8.0 | 354.3 | 42.5% | 0 |
| `go-gin_mysql_loopback_1000m` | go-gin | mysql | durable | loopback | 1000m | 289.8 | 29.52 | 2000.39 | 0.087 | 0.908 | 3469.9 | 8.6 | 851.8 | 68.4% | 0 |
| `node-express_mysql-async_loopback_1000m` | node-express | mysql | async | loopback | 1000m | 282.6 | 21.61 | 1963.20 | 0.162 | 0.838 | 3564.1 | 98.0 | 749.0 | 66.2% | 0 |
| `node-express_mysql_loopback_1000m` | node-express | mysql | durable | loopback | 1000m | 281.1 | 35.99 | 1908.49 | 0.162 | 0.836 | 3582.2 | 96.9 | 722.2 | 69.5% | 0 |
| `node-nestjs_mysql_loopback_1000m` | node-nestjs | mysql | durable | loopback | 1000m | 256.8 | 43.01 | 2090.93 | 0.193 | 0.804 | 3912.7 | 120.5 | 662.3 | 69.7% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | durable | loopback | 500m | 248.1 | 76.67 | 931.75 | 0.498 | 0.000 | 2019.9 | 29.1 | 0.0 | 34.7% | 0 |
| `go-stdlib_mysql_k8s-gke-sim_500m+500m` | go-stdlib | mysql | durable | k8s-gke-sim | 500m+500m | 169.1 | 80.82 | 2808.46 | 0.053 | 0.500 | 3311.8 | 8.7 | 575.2 | 44.2% | 0 |
| `go-stdlib_mysql_k8s-pod_500m+500m` | go-stdlib | mysql | durable | k8s-pod | 500m+500m | 166.4 | 81.39 | 2978.05 | 0.049 | 0.517 | 3447.6 | 7.9 | 609.1 | 41.7% | 0 |
| `java-spring_mysql_loopback_1000m` | java-spring | mysql | durable | loopback | 1000m | 165.4 | 103.53 | 1945.03 | 0.488 | 0.508 | 6106.9 | 483.9 | 581.2 | 67.7% | 0 |
| `rust-poem_mysql_k8s-pod_500m+500m` | rust-poem | mysql | durable | k8s-pod | 500m+500m | 165.3 | 62.83 | 3030.17 | 0.033 | 0.504 | 3326.6 | 5.2 | 665.9 | 42.1% | 0 |
| `rust-poem_mysql_k8s-gke-sim_500m+500m` | rust-poem | mysql | durable | k8s-gke-sim | 500m+500m | 147.1 | 85.98 | 3009.62 | 0.034 | 0.502 | 3713.3 | 7.3 | 629.2 | 42.6% | 0 |
| `node-express-mongo_mongodb_loopback_1000m` | node-express-mongo | mongodb | durable | loopback | 1000m | 72.7 | 110.72 | 1622.04 | 0.102 | 0.898 | 13888.6 | 115.7 | 588.6 | 62.4% | 0 |

## Scenario: `crud_read`

| Run | Stack | DB | Mode | Net | Pod Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Anon (MB) | DB Mem (MB) | VM CPU % | Errs |
|---|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `rust-poem-rusqlite_sqlite_loopback_1000m` | rust-poem-rusqlite | sqlite | durable | loopback | 1000m | 15773.6 | 1.76 | 6.36 | 0.638 | 0.000 | 41.2 | 4.1 | 0.0 | 90.4% | 0 |
| `go-stdlib-cgo_sqlite_loopback_1000m` | go-stdlib-cgo | sqlite | durable | loopback | 1000m | 11235.6 | 2.10 | 15.12 | 0.762 | 0.000 | 69.1 | 8.1 | 0.0 | 90.0% | 0 |
| `rust-poem-rusqlite_sqlite_loopback_500m` | rust-poem-rusqlite | sqlite | durable | loopback | 500m | 10681.4 | 2.07 | 31.88 | 0.490 | 0.000 | 46.5 | 3.7 | 0.0 | 70.3% | 0 |
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | durable | loopback | 1000m | 10328.6 | 2.87 | 7.41 | 0.691 | 0.000 | 68.1 | 3.5 | 0.0 | 88.0% | 0 |
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | durable | loopback | 1000m | 9922.2 | 2.68 | 12.05 | 0.843 | 0.000 | 86.6 | 9.5 | 0.0 | 90.1% | 0 |
| `go-gin_sqlite_loopback_1000m` | go-gin | sqlite | durable | loopback | 1000m | 9688.1 | 2.73 | 12.43 | 0.840 | 0.000 | 88.6 | 10.0 | 0.0 | 89.5% | 0 |
| `go-stdlib-cgo_sqlite_loopback_500m` | go-stdlib-cgo | sqlite | durable | loopback | 500m | 7245.4 | 2.31 | 39.51 | 0.490 | 0.000 | 68.8 | 8.4 | 0.0 | 62.2% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | durable | loopback | 500m | 6896.6 | 2.94 | 30.77 | 0.492 | 0.000 | 72.3 | 3.7 | 0.0 | 62.8% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | durable | loopback | 500m | 5726.6 | 2.77 | 50.32 | 0.487 | 0.000 | 87.5 | 9.2 | 0.0 | 54.6% | 0 |
| `rust-poem_mysql_loopback_1000m` | rust-poem | mysql | durable | loopback | 1000m | 4518.4 | 6.33 | 19.37 | 0.398 | 0.559 | 216.0 | 3.0 | 321.7 | 93.2% | 0 |
| `go-stdlib_mysql_loopback_1000m` | go-stdlib | mysql | durable | loopback | 1000m | 4477.0 | 6.13 | 23.69 | 0.484 | 0.483 | 221.3 | 7.8 | 330.9 | 86.4% | 0 |
| `node-express_sqlite_loopback_1000m` | node-express | sqlite | durable | loopback | 1000m | 4422.4 | 6.55 | 15.01 | 0.733 | 0.000 | 171.8 | 41.4 | 0.0 | 72.2% | 0 |
| `go-gin_mysql_loopback_1000m` | go-gin | mysql | durable | loopback | 1000m | 4299.5 | 6.44 | 24.23 | 0.494 | 0.484 | 231.4 | 7.9 | 320.5 | 86.6% | 0 |
| `go-stdlib_postgres_loopback_1000m` | go-stdlib | postgres | durable | loopback | 1000m | 4059.3 | 6.59 | 27.34 | 0.502 | 0.460 | 245.5 | 8.1 | 208.4 | 85.2% | 0 |
| `go-stdlib_mysql_k8s-pod_500m+500m` | go-stdlib | mysql | durable | k8s-pod | 500m+500m | 4009.9 | 6.93 | 24.99 | 0.478 | 0.475 | 237.7 | 8.2 | 338.6 | 86.6% | 0 |
| `go-gin_postgres_loopback_1000m` | go-gin | postgres | durable | loopback | 1000m | 3971.6 | 6.67 | 27.64 | 0.519 | 0.461 | 251.6 | 9.1 | 221.6 | 86.2% | 0 |
| `rust-poem_postgres_loopback_1000m` | rust-poem | postgres | durable | loopback | 1000m | 3909.7 | 6.75 | 27.28 | 0.332 | 0.625 | 252.0 | 3.2 | 252.0 | 90.1% | 0 |
| `go-stdlib_postgres_k8s-pod_500m+500m` | go-stdlib | postgres | durable | k8s-pod | 500m+500m | 3652.0 | 7.11 | 33.45 | 0.483 | 0.418 | 253.5 | 8.0 | 219.0 | 83.4% | 0 |
| `rust-poem_mysql_k8s-pod_500m+500m` | rust-poem | mysql | durable | k8s-pod | 500m+500m | 3611.6 | 7.52 | 29.35 | 0.332 | 0.492 | 228.0 | 3.9 | 339.9 | 83.0% | 0 |
| `go-stdlib_postgres-tls_loopback-tls_1000m` | go-stdlib | postgres | tls | loopback-tls | 1000m | 3447.5 | 7.60 | 32.64 | 0.471 | 0.518 | 291.8 | 9.4 | 210.9 | 83.3% | 0 |
| `go-stdlib_mysql_k8s-gke-sim_500m+500m` | go-stdlib | mysql | durable | k8s-gke-sim | 500m+500m | 3300.2 | 8.01 | 33.87 | 0.442 | 0.480 | 290.4 | 8.4 | 339.9 | 82.9% | 0 |
| `go-stdlib_postgres_k8s-gke-sim_500m+500m` | go-stdlib | postgres | durable | k8s-gke-sim | 500m+500m | 3106.0 | 8.37 | 39.51 | 0.462 | 0.490 | 306.3 | 9.4 | 221.7 | 82.3% | 0 |
| `rust-poem_postgres_k8s-pod_500m+500m` | rust-poem | postgres | durable | k8s-pod | 500m+500m | 2813.6 | 8.48 | 39.37 | 0.266 | 0.500 | 272.3 | 4.0 | 260.0 | 75.4% | 0 |
| `node-express_postgres_loopback_1000m` | node-express | postgres | durable | loopback | 1000m | 2771.5 | 10.54 | 28.95 | 0.681 | 0.294 | 356.9 | 74.5 | 221.6 | 77.3% | 0 |
| `node-express_sqlite_loopback_500m` | node-express | sqlite | durable | loopback | 500m | 2718.5 | 6.74 | 44.93 | 0.501 | 0.000 | 184.4 | 48.4 | 0.0 | 47.6% | 0 |
| `rust-poem_mysql_k8s-gke-sim_500m+500m` | rust-poem | mysql | durable | k8s-gke-sim | 500m+500m | 2686.4 | 9.16 | 43.51 | 0.301 | 0.483 | 301.2 | 5.0 | 335.6 | 78.5% | 0 |
| `node-express_mysql_loopback_1000m` | node-express | mysql | durable | loopback | 1000m | 2542.6 | 11.16 | 36.42 | 0.696 | 0.273 | 381.2 | 123.0 | 337.4 | 72.4% | 0 |
| `node-nestjs_sqlite_loopback_1000m` | node-nestjs | sqlite | durable | loopback | 1000m | 2265.9 | 12.64 | 35.88 | 0.875 | 0.000 | 391.2 | 138.9 | 0.0 | 67.5% | 0 |
| `rust-poem_postgres_k8s-gke-sim_500m+500m` | rust-poem | postgres | durable | k8s-gke-sim | 500m+500m | 2015.4 | 9.90 | 58.93 | 0.226 | 0.492 | 365.1 | 5.0 | 268.6 | 68.5% | 0 |
| `node-nestjs_mysql_loopback_1000m` | node-nestjs | mysql | durable | loopback | 1000m | 1909.9 | 15.03 | 44.27 | 0.771 | 0.203 | 520.4 | 151.6 | 330.2 | 72.5% | 0 |
| `node-express_postgres_k8s-pod_500m+500m` | node-express | postgres | durable | k8s-pod | 500m+500m | 1696.5 | 12.01 | 67.10 | 0.490 | 0.206 | 420.1 | 48.5 | 227.6 | 60.0% | 0 |
| `node-express_postgres_k8s-gke-sim_500m+500m` | node-express | postgres | durable | k8s-gke-sim | 500m+500m | 1402.7 | 14.71 | 78.85 | 0.501 | 0.222 | 515.2 | 53.8 | 232.5 | 56.4% | 0 |
| `node-nestjs_postgres_loopback_1000m` | node-nestjs | postgres | durable | loopback | 1000m | 1377.0 | 19.23 | 69.89 | 0.654 | 0.327 | 725.3 | 161.5 | 221.5 | 68.9% | 0 |
| `java-spring_postgres_loopback_1000m` | java-spring | postgres | durable | loopback | 1000m | 1063.6 | 20.33 | 92.81 | 0.835 | 0.153 | 948.3 | 449.1 | 230.6 | 67.4% | 0 |
| `java-spring_mysql_loopback_1000m` | java-spring | mysql | durable | loopback | 1000m | 1049.9 | 20.05 | 95.18 | 0.880 | 0.115 | 964.3 | 487.1 | 331.4 | 66.6% | 0 |
| `node-express-mongo_mongodb_loopback_1000m` | node-express-mongo | mongodb | durable | loopback | 1000m | 779.8 | 30.17 | 107.03 | 0.514 | 0.503 | 1330.2 | 126.5 | 239.2 | 66.4% | 0 |

## Scenario: `fts_search`

| Run | Stack | DB | Mode | Net | Pod Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Anon (MB) | DB Mem (MB) | VM CPU % | Errs |
|---|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `rust-poem-rusqlite_sqlite_loopback_1000m` | rust-poem-rusqlite | sqlite | durable | loopback | 1000m | 1399.0 | 12.64 | 37.57 | 0.985 | 0.000 | 713.0 | 7.4 | 0.0 | 66.2% | 0 |
| `go-stdlib-cgo_sqlite_loopback_1000m` | go-stdlib-cgo | sqlite | durable | loopback | 1000m | 1374.3 | 9.72 | 122.62 | 0.959 | 0.000 | 730.4 | 10.2 | 0.0 | 67.6% | 0 |
| `rust-poem_postgres_loopback_1000m` | rust-poem | postgres | durable | loopback | 1000m | 1315.0 | 12.41 | 67.20 | 0.201 | 0.760 | 762.0 | 3.3 | 288.3 | 71.7% | 0 |
| `go-stdlib_postgres_loopback_1000m` | go-stdlib | postgres | durable | loopback | 1000m | 1286.0 | 12.85 | 65.16 | 0.344 | 0.637 | 791.0 | 8.2 | 172.2 | 72.9% | 0 |
| `go-gin_postgres_loopback_1000m` | go-gin | postgres | durable | loopback | 1000m | 1239.3 | 13.31 | 64.12 | 0.368 | 0.595 | 810.4 | 9.1 | 209.7 | 70.8% | 0 |
| `go-stdlib_postgres-tls_loopback-tls_1000m` | go-stdlib | postgres | tls | loopback-tls | 1000m | 1192.4 | 13.50 | 66.65 | 0.341 | 0.645 | 853.8 | 8.9 | 181.3 | 71.8% | 0 |
| `node-express_sqlite_loopback_1000m` | node-express | sqlite | durable | loopback | 1000m | 1144.1 | 20.26 | 40.58 | 0.898 | 0.000 | 811.7 | 41.6 | 0.0 | 61.9% | 0 |
| `node-nestjs_sqlite_loopback_1000m` | node-nestjs | sqlite | durable | loopback | 1000m | 1063.2 | 21.34 | 43.10 | 0.890 | 0.000 | 867.7 | 138.7 | 0.0 | 63.0% | 0 |
| `node-express_postgres_k8s-pod_500m+500m` | node-express | postgres | durable | k8s-pod | 500m+500m | 1059.9 | 18.99 | 61.03 | 0.474 | 0.480 | 929.2 | 53.1 | 232.0 | 69.7% | 0 |
| `node-express_postgres_loopback_1000m` | node-express | postgres | durable | loopback | 1000m | 1018.7 | 15.84 | 78.28 | 0.394 | 0.592 | 987.6 | 75.8 | 226.0 | 68.1% | 0 |
| `go-stdlib_postgres_k8s-pod_500m+500m` | go-stdlib | postgres | durable | k8s-pod | 500m+500m | 995.3 | 15.00 | 84.29 | 0.276 | 0.499 | 800.1 | 8.6 | 195.0 | 61.0% | 0 |
| `node-express_postgres_k8s-gke-sim_500m+500m` | node-express | postgres | durable | k8s-gke-sim | 500m+500m | 939.8 | 19.40 | 73.97 | 0.467 | 0.476 | 1044.6 | 59.8 | 235.6 | 68.5% | 0 |
| `go-stdlib_postgres_k8s-gke-sim_500m+500m` | go-stdlib | postgres | durable | k8s-gke-sim | 500m+500m | 899.4 | 14.55 | 87.82 | 0.268 | 0.499 | 877.4 | 9.4 | 202.0 | 60.3% | 0 |
| `rust-poem_postgres_k8s-pod_500m+500m` | rust-poem | postgres | durable | k8s-pod | 500m+500m | 882.6 | 15.06 | 99.63 | 0.147 | 0.490 | 738.6 | 4.1 | 296.0 | 53.8% | 0 |
| `node-nestjs_postgres_loopback_1000m` | node-nestjs | postgres | durable | loopback | 1000m | 881.5 | 19.75 | 78.07 | 0.446 | 0.520 | 1130.3 | 160.4 | 224.9 | 68.1% | 0 |
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | durable | loopback | 1000m | 867.2 | 23.79 | 54.44 | 0.983 | 0.000 | 1147.9 | 4.2 | 0.0 | 64.5% | 0 |
| `rust-poem_postgres_k8s-gke-sim_500m+500m` | rust-poem | postgres | durable | k8s-gke-sim | 500m+500m | 756.2 | 15.90 | 97.17 | 0.144 | 0.490 | 863.4 | 5.5 | 303.5 | 52.0% | 0 |
| `rust-poem-rusqlite_sqlite_loopback_500m` | rust-poem-rusqlite | sqlite | durable | loopback | 500m | 688.1 | 13.06 | 83.87 | 0.493 | 0.000 | 725.5 | 6.9 | 0.0 | 36.4% | 0 |
| `go-stdlib-cgo_sqlite_loopback_500m` | go-stdlib-cgo | sqlite | durable | loopback | 500m | 684.2 | 10.76 | 213.86 | 0.496 | 0.000 | 733.9 | 9.6 | 0.0 | 38.5% | 0 |
| `java-spring_postgres_loopback_1000m` | java-spring | postgres | durable | loopback | 1000m | 589.7 | 30.07 | 118.42 | 0.733 | 0.273 | 1734.6 | 483.3 | 237.8 | 64.3% | 0 |
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | durable | loopback | 1000m | 560.2 | 30.23 | 174.04 | 0.961 | 0.000 | 1785.0 | 9.6 | 0.0 | 61.7% | 0 |
| `go-gin_sqlite_loopback_1000m` | go-gin | sqlite | durable | loopback | 1000m | 544.1 | 33.76 | 169.77 | 0.983 | 0.000 | 1838.0 | 9.6 | 0.0 | 63.0% | 0 |
| `node-express_sqlite_loopback_500m` | node-express | sqlite | durable | loopback | 500m | 524.4 | 29.87 | 93.87 | 0.486 | 0.000 | 959.5 | 48.4 | 0.0 | 38.2% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | durable | loopback | 500m | 437.9 | 61.78 | 90.42 | 0.488 | 0.000 | 1131.9 | 4.3 | 0.0 | 35.5% | 0 |
| `rust-poem_mysql_loopback_1000m` | rust-poem | mysql | durable | loopback | 1000m | 331.5 | 69.62 | 245.62 | 0.065 | 0.925 | 3042.9 | 3.1 | 359.0 | 62.8% | 0 |
| `go-stdlib_mysql_loopback_1000m` | go-stdlib | mysql | durable | loopback | 1000m | 316.3 | 75.06 | 203.51 | 0.099 | 0.888 | 3176.1 | 7.9 | 353.7 | 63.0% | 0 |
| `go-gin_mysql_loopback_1000m` | go-gin | mysql | durable | loopback | 1000m | 311.6 | 76.48 | 212.18 | 0.106 | 0.872 | 3230.3 | 8.1 | 348.4 | 61.5% | 0 |
| `node-nestjs_mysql_loopback_1000m` | node-nestjs | mysql | durable | loopback | 1000m | 307.7 | 75.59 | 236.70 | 0.143 | 0.848 | 3268.7 | 152.8 | 350.7 | 63.2% | 0 |
| `node-express_mysql_loopback_1000m` | node-express | mysql | durable | loopback | 1000m | 300.7 | 78.68 | 223.63 | 0.144 | 0.837 | 3338.5 | 124.9 | 355.6 | 63.5% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | durable | loopback | 500m | 281.1 | 84.75 | 322.70 | 0.495 | 0.000 | 1795.6 | 8.6 | 0.0 | 35.0% | 0 |
| `java-spring_mysql_loopback_1000m` | java-spring | mysql | durable | loopback | 1000m | 187.1 | 108.92 | 314.94 | 0.459 | 0.533 | 5465.3 | 491.4 | 353.3 | 60.6% | 0 |
| `rust-poem_mysql_k8s-pod_500m+500m` | rust-poem | mysql | durable | k8s-pod | 500m+500m | 173.0 | 109.16 | 465.22 | 0.036 | 0.505 | 3128.4 | 3.9 | 370.0 | 41.7% | 0 |
| `go-stdlib_mysql_k8s-pod_500m+500m` | go-stdlib | mysql | durable | k8s-pod | 500m+500m | 170.9 | 111.71 | 390.26 | 0.056 | 0.494 | 3301.9 | 8.2 | 358.4 | 40.6% | 0 |
| `go-stdlib_mysql_k8s-gke-sim_500m+500m` | go-stdlib | mysql | durable | k8s-gke-sim | 500m+500m | 163.2 | 110.34 | 428.38 | 0.061 | 0.510 | 3499.7 | 8.6 | 359.1 | 38.2% | 0 |
| `rust-poem_mysql_k8s-gke-sim_500m+500m` | rust-poem | mysql | durable | k8s-gke-sim | 500m+500m | 162.5 | 109.43 | 488.94 | 0.037 | 0.493 | 3351.1 | 5.7 | 370.1 | 39.9% | 0 |
| `node-express-mongo_mongodb_loopback_1000m` | node-express-mongo | mongodb | durable | loopback | 1000m | 108.1 | 196.94 | 490.31 | 0.124 | 0.893 | 9596.8 | 132.4 | 391.1 | 60.3% | 0 |

## Scenario: `join_report`

| Run | Stack | DB | Mode | Net | Pod Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Anon (MB) | DB Mem (MB) | VM CPU % | Errs |
|---|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `rust-poem-rusqlite_sqlite_loopback_1000m` | rust-poem-rusqlite | sqlite | durable | loopback | 1000m | 1340.4 | 8.74 | 34.44 | 0.979 | 0.000 | 745.5 | 8.3 | 0.0 | 65.9% | 0 |
| `go-stdlib-cgo_sqlite_loopback_1000m` | go-stdlib-cgo | sqlite | durable | loopback | 1000m | 997.4 | 10.14 | 72.89 | 0.988 | 0.000 | 1005.1 | 9.7 | 0.0 | 66.4% | 0 |
| `node-express_sqlite_loopback_1000m` | node-express | sqlite | durable | loopback | 1000m | 992.8 | 15.15 | 31.12 | 0.902 | 0.000 | 945.1 | 41.8 | 0.0 | 60.9% | 0 |
| `node-nestjs_sqlite_loopback_1000m` | node-nestjs | sqlite | durable | loopback | 1000m | 834.4 | 17.85 | 36.76 | 0.933 | 0.000 | 1132.7 | 142.6 | 0.0 | 62.8% | 0 |
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | durable | loopback | 1000m | 677.8 | 20.53 | 44.47 | 0.976 | 0.000 | 1458.8 | 5.3 | 0.0 | 64.9% | 0 |
| `rust-poem-rusqlite_sqlite_loopback_500m` | rust-poem-rusqlite | sqlite | durable | loopback | 500m | 642.7 | 9.01 | 80.03 | 0.484 | 0.000 | 777.6 | 7.4 | 0.0 | 35.5% | 0 |
| `go-gin_sqlite_loopback_1000m` | go-gin | sqlite | durable | loopback | 1000m | 639.9 | 15.02 | 86.51 | 0.990 | 0.000 | 1564.3 | 9.9 | 0.0 | 63.5% | 0 |
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | durable | loopback | 1000m | 637.4 | 14.61 | 91.05 | 0.972 | 0.000 | 1566.9 | 9.8 | 0.0 | 63.2% | 0 |
| `go-stdlib-cgo_sqlite_loopback_500m` | go-stdlib-cgo | sqlite | durable | loopback | 500m | 496.6 | 12.48 | 168.24 | 0.492 | 0.000 | 1009.3 | 10.2 | 0.0 | 37.0% | 0 |
| `node-express_sqlite_loopback_500m` | node-express | sqlite | durable | loopback | 500m | 493.2 | 24.99 | 79.72 | 0.487 | 0.000 | 1016.8 | 45.1 | 0.0 | 38.9% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | durable | loopback | 500m | 338.5 | 45.35 | 87.41 | 0.490 | 0.000 | 1473.7 | 5.4 | 0.0 | 34.8% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | durable | loopback | 500m | 319.8 | 24.98 | 180.94 | 0.496 | 0.000 | 1568.5 | 9.5 | 0.0 | 34.7% | 0 |
| `rust-poem_postgres_loopback_1000m` | rust-poem | postgres | durable | loopback | 1000m | 261.6 | 67.35 | 152.91 | 0.088 | 0.904 | 3845.0 | 3.5 | 306.7 | 61.1% | 0 |
| `go-stdlib_postgres_loopback_1000m` | go-stdlib | postgres | durable | loopback | 1000m | 241.3 | 72.68 | 158.91 | 0.135 | 0.879 | 4199.9 | 8.0 | 179.4 | 60.3% | 0 |
| `go-gin_postgres_loopback_1000m` | go-gin | postgres | durable | loopback | 1000m | 239.1 | 74.49 | 155.52 | 0.142 | 0.835 | 4234.5 | 9.1 | 172.4 | 60.7% | 0 |
| `node-express_postgres_loopback_1000m` | node-express | postgres | durable | loopback | 1000m | 238.1 | 73.59 | 168.25 | 0.177 | 0.814 | 4227.3 | 100.9 | 215.1 | 61.3% | 0 |
| `go-stdlib_postgres-tls_loopback-tls_1000m` | go-stdlib | postgres | tls | loopback-tls | 1000m | 237.7 | 74.06 | 161.83 | 0.140 | 0.878 | 4281.2 | 9.0 | 177.1 | 58.0% | 0 |
| `node-nestjs_postgres_loopback_1000m` | node-nestjs | postgres | durable | loopback | 1000m | 213.8 | 80.28 | 183.15 | 0.251 | 0.723 | 4708.1 | 161.4 | 213.4 | 59.4% | 0 |
| `java-spring_postgres_loopback_1000m` | java-spring | postgres | durable | loopback | 1000m | 196.5 | 84.76 | 185.64 | 0.336 | 0.651 | 5148.9 | 485.0 | 240.9 | 62.8% | 0 |
| `rust-poem_mysql_loopback_1000m` | rust-poem | mysql | durable | loopback | 1000m | 169.6 | 97.57 | 194.23 | 0.054 | 0.927 | 5941.7 | 3.2 | 385.2 | 58.5% | 0 |
| `go-stdlib_mysql_loopback_1000m` | go-stdlib | mysql | durable | loopback | 1000m | 160.4 | 97.98 | 195.10 | 0.081 | 0.889 | 6299.9 | 7.9 | 353.8 | 58.6% | 0 |
| `node-express_mysql_loopback_1000m` | node-express | mysql | durable | loopback | 1000m | 159.9 | 98.85 | 206.74 | 0.117 | 0.874 | 6317.4 | 126.5 | 355.8 | 59.1% | 0 |
| `go-gin_mysql_loopback_1000m` | go-gin | mysql | durable | loopback | 1000m | 158.9 | 98.40 | 203.77 | 0.089 | 0.908 | 6360.2 | 8.2 | 345.1 | 59.2% | 0 |
| `node-nestjs_mysql_loopback_1000m` | node-nestjs | mysql | durable | loopback | 1000m | 155.4 | 99.05 | 203.87 | 0.125 | 0.862 | 6477.5 | 152.9 | 350.9 | 59.7% | 0 |
| `node-express_postgres_k8s-gke-sim_500m+500m` | node-express | postgres | durable | k8s-gke-sim | 500m+500m | 144.6 | 100.77 | 288.00 | 0.152 | 0.505 | 4541.6 | 60.4 | 221.4 | 42.0% | 0 |
| `node-express_postgres_k8s-pod_500m+500m` | node-express | postgres | durable | k8s-pod | 500m+500m | 143.7 | 101.73 | 289.33 | 0.145 | 0.504 | 4517.8 | 52.8 | 218.3 | 42.7% | 0 |
| `java-spring_mysql_loopback_1000m` | java-spring | mysql | durable | loopback | 1000m | 138.5 | 105.30 | 288.82 | 0.258 | 0.738 | 7298.6 | 492.5 | 353.3 | 60.0% | 0 |
| `rust-poem_postgres_k8s-pod_500m+500m` | rust-poem | postgres | durable | k8s-pod | 500m+500m | 136.8 | 104.16 | 289.82 | 0.046 | 0.484 | 4037.6 | 4.2 | 313.5 | 37.8% | 0 |
| `rust-poem_postgres_k8s-gke-sim_500m+500m` | rust-poem | postgres | durable | k8s-gke-sim | 500m+500m | 136.3 | 105.28 | 278.99 | 0.050 | 0.489 | 4084.6 | 6.2 | 323.8 | 39.0% | 0 |
| `go-stdlib_postgres_k8s-pod_500m+500m` | go-stdlib | postgres | durable | k8s-pod | 500m+500m | 134.3 | 102.90 | 301.68 | 0.077 | 0.510 | 4372.2 | 8.3 | 173.6 | 40.4% | 0 |
| `go-stdlib_postgres_k8s-gke-sim_500m+500m` | go-stdlib | postgres | durable | k8s-gke-sim | 500m+500m | 129.8 | 103.46 | 519.94 | 0.077 | 0.501 | 4579.2 | 8.9 | 173.7 | 40.9% | 0 |
| `rust-poem_mysql_k8s-pod_500m+500m` | rust-poem | mysql | durable | k8s-pod | 500m+500m | 86.7 | 192.43 | 399.00 | 0.030 | 0.505 | 6170.3 | 3.9 | 370.6 | 35.8% | 0 |
| `go-stdlib_mysql_k8s-pod_500m+500m` | go-stdlib | mysql | durable | k8s-pod | 500m+500m | 85.6 | 188.28 | 394.35 | 0.044 | 0.488 | 6473.1 | 8.4 | 358.5 | 36.7% | 0 |
| `rust-poem_mysql_k8s-gke-sim_500m+500m` | rust-poem | mysql | durable | k8s-gke-sim | 500m+500m | 85.2 | 195.67 | 395.74 | 0.030 | 0.488 | 6346.7 | 6.2 | 370.8 | 35.2% | 0 |
| `go-stdlib_mysql_k8s-gke-sim_500m+500m` | go-stdlib | mysql | durable | k8s-gke-sim | 500m+500m | 83.1 | 195.56 | 383.67 | 0.049 | 0.497 | 6748.3 | 8.9 | 359.5 | 39.1% | 0 |
| `node-express-mongo_mongodb_loopback_1000m` | node-express-mongo | mongodb | durable | loopback | 1000m | 35.8 | 436.19 | 627.49 | 0.274 | 0.733 | 28666.3 | 148.8 | 388.5 | 64.8% | 0 |

## Scenario: `analytics_report`

| Run | Stack | DB | Mode | Net | Pod Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Anon (MB) | DB Mem (MB) | VM CPU % | Errs |
|---|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `go-stdlib-cgo_sqlite_loopback_1000m` | go-stdlib-cgo | sqlite | durable | loopback | 1000m | 65.2 | 196.46 | 853.27 | 0.960 | 0.000 | 15417.8 | 14.0 | 0.0 | 57.5% | 0 |
| `rust-poem-rusqlite_sqlite_loopback_1000m` | rust-poem-rusqlite | sqlite | durable | loopback | 1000m | 63.7 | 250.02 | 307.11 | 0.984 | 0.000 | 15932.4 | 19.5 | 0.0 | 59.6% | 0 |
| `node-express_sqlite_loopback_1000m` | node-express | sqlite | durable | loopback | 1000m | 63.0 | 241.82 | 492.77 | 0.982 | 0.000 | 16057.2 | 40.9 | 0.0 | 56.8% | 0 |
| `node-nestjs_sqlite_loopback_1000m` | node-nestjs | sqlite | durable | loopback | 1000m | 61.9 | 247.22 | 630.99 | 0.990 | 0.000 | 16319.8 | 122.5 | 0.0 | 57.7% | 0 |
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | durable | loopback | 1000m | 49.7 | 315.57 | 365.17 | 0.996 | 0.000 | 20536.5 | 6.7 | 0.0 | 59.5% | 0 |
| `rust-poem_postgres_loopback_1000m` | rust-poem | postgres | durable | loopback | 1000m | 42.8 | 389.15 | 587.87 | 0.011 | 0.979 | 23676.6 | 3.5 | 323.6 | 59.6% | 0 |
| `node-express_postgres_loopback_1000m` | node-express | postgres | durable | loopback | 1000m | 42.6 | 384.63 | 494.05 | 0.022 | 0.958 | 23884.4 | 100.9 | 220.4 | 57.7% | 0 |
| `java-spring_postgres_loopback_1000m` | java-spring | postgres | durable | loopback | 1000m | 42.6 | 393.49 | 666.04 | 0.038 | 0.965 | 23953.0 | 485.4 | 247.9 | 59.0% | 0 |
| `go-gin_postgres_loopback_1000m` | go-gin | postgres | durable | loopback | 1000m | 42.1 | 381.58 | 806.41 | 0.016 | 0.974 | 24161.2 | 8.4 | 173.3 | 58.0% | 0 |
| `go-stdlib_postgres_loopback_1000m` | go-stdlib | postgres | durable | loopback | 1000m | 41.4 | 377.39 | 705.87 | 0.016 | 0.973 | 24390.3 | 7.6 | 173.3 | 62.4% | 0 |
| `go-stdlib_postgres-tls_loopback-tls_1000m` | go-stdlib | postgres | tls | loopback-tls | 1000m | 41.0 | 377.67 | 944.55 | 0.018 | 0.984 | 24968.7 | 8.9 | 173.7 | 58.5% | 0 |
| `node-nestjs_postgres_loopback_1000m` | node-nestjs | postgres | durable | loopback | 1000m | 39.5 | 406.79 | 571.06 | 0.026 | 0.969 | 25725.1 | 161.4 | 216.9 | 58.1% | 0 |
| `go-stdlib-cgo_sqlite_loopback_500m` | go-stdlib-cgo | sqlite | durable | loopback | 500m | 32.2 | 390.16 | 2201.31 | 0.495 | 0.000 | 15565.5 | 14.0 | 0.0 | 32.9% | 0 |
| `rust-poem-rusqlite_sqlite_loopback_500m` | rust-poem-rusqlite | sqlite | durable | loopback | 500m | 30.8 | 502.39 | 690.89 | 0.505 | 0.000 | 16915.2 | 17.8 | 0.0 | 33.4% | 0 |
| `node-express_sqlite_loopback_500m` | node-express | sqlite | durable | loopback | 500m | 30.3 | 492.25 | 2864.77 | 0.501 | 0.000 | 16737.3 | 45.1 | 0.0 | 34.1% | 0 |
| `go-gin_sqlite_loopback_1000m` | go-gin | sqlite | durable | loopback | 1000m | 29.6 | 408.66 | 1758.25 | 0.964 | 0.000 | 33950.7 | 9.1 | 0.0 | 57.3% | 0 |
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | durable | loopback | 1000m | 29.6 | 419.70 | 1638.45 | 1.002 | 0.000 | 33869.0 | 8.7 | 0.0 | 55.0% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | durable | loopback | 500m | 24.4 | 611.02 | 929.63 | 0.501 | 0.000 | 20790.5 | 7.0 | 0.0 | 33.8% | 0 |
| `node-express_postgres_k8s-pod_500m+500m` | node-express | postgres | durable | k8s-pod | 500m+500m | 21.8 | 732.24 | 1373.61 | 0.031 | 0.515 | 25036.5 | 41.1 | 223.6 | 36.0% | 0 |
| `rust-poem_postgres_k8s-pod_500m+500m` | rust-poem | postgres | durable | k8s-pod | 500m+500m | 20.3 | 795.50 | 1281.96 | 0.005 | 0.496 | 25730.0 | 4.2 | 329.5 | 36.1% | 0 |
| `go-stdlib_postgres_k8s-pod_500m+500m` | go-stdlib | postgres | durable | k8s-pod | 500m+500m | 20.2 | 497.99 | 1833.80 | 0.010 | 0.515 | 26043.6 | 8.0 | 191.7 | 33.7% | 0 |
| `rust-poem_postgres_k8s-gke-sim_500m+500m` | rust-poem | postgres | durable | k8s-gke-sim | 500m+500m | 19.7 | 795.97 | 1298.42 | 0.005 | 0.515 | 26471.2 | 6.2 | 337.2 | 32.6% | 0 |
| `node-express_postgres_k8s-gke-sim_500m+500m` | node-express | postgres | durable | k8s-gke-sim | 500m+500m | 19.1 | 921.75 | 2053.96 | 0.032 | 0.501 | 28975.3 | 48.3 | 216.2 | 36.6% | 0 |
| `go-stdlib_postgres_k8s-gke-sim_500m+500m` | go-stdlib | postgres | durable | k8s-gke-sim | 500m+500m | 18.4 | 795.31 | 2112.69 | 0.012 | 0.500 | 28603.8 | 9.1 | 178.6 | 35.7% | 0 |
| `go-stdlib_mysql_loopback_1000m` | go-stdlib | mysql | durable | loopback | 1000m | 15.1 | 1038.68 | 1671.05 | 0.005 | 0.993 | 67235.1 | 7.9 | 369.5 | 59.6% | 0 |
| `rust-poem_mysql_loopback_1000m` | rust-poem | mysql | durable | loopback | 1000m | 14.9 | 1003.27 | 1615.84 | 0.004 | 0.994 | 68639.7 | 3.2 | 395.3 | 58.8% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | durable | loopback | 500m | 14.8 | 796.74 | 3515.32 | 0.495 | 0.000 | 33997.7 | 8.4 | 0.0 | 33.8% | 0 |
| `go-gin_mysql_loopback_1000m` | go-gin | mysql | durable | loopback | 1000m | 14.8 | 1016.71 | 1369.74 | 0.006 | 1.005 | 70482.1 | 8.5 | 363.2 | 58.5% | 0 |
| `node-nestjs_mysql_loopback_1000m` | node-nestjs | mysql | durable | loopback | 1000m | 14.2 | 1088.92 | 1495.88 | 0.027 | 0.960 | 71619.6 | 93.0 | 376.0 | 60.9% | 0 |
| `node-express_mysql_loopback_1000m` | node-express | mysql | durable | loopback | 1000m | 14.1 | 1036.45 | 2084.27 | 0.022 | 0.984 | 72710.2 | 55.0 | 385.7 | 58.5% | 0 |
| `java-spring_mysql_loopback_1000m` | java-spring | mysql | durable | loopback | 1000m | 13.7 | 1173.56 | 2213.53 | 0.128 | 0.881 | 75905.4 | 493.1 | 371.6 | 60.1% | 0 |
| `rust-poem_mysql_k8s-pod_500m+500m` | rust-poem | mysql | durable | k8s-pod | 500m+500m | 7.2 | 2096.65 | 2705.35 | 0.002 | 0.543 | 75160.3 | 3.9 | 407.1 | 34.5% | 0 |
| `go-stdlib_mysql_k8s-gke-sim_500m+500m` | go-stdlib | mysql | durable | k8s-gke-sim | 500m+500m | 7.2 | 2353.47 | 3290.53 | 0.006 | 0.514 | 73804.4 | 8.9 | 380.4 | 32.7% | 0 |
| `rust-poem_mysql_k8s-gke-sim_500m+500m` | rust-poem | mysql | durable | k8s-gke-sim | 500m+500m | 6.8 | 2196.14 | 3717.68 | 0.002 | 0.495 | 75751.4 | 6.2 | 407.6 | 34.3% | 0 |
| `go-stdlib_mysql_k8s-pod_500m+500m` | go-stdlib | mysql | durable | k8s-pod | 500m+500m | 6.3 | 2809.42 | 4633.62 | 0.002 | 0.499 | 82780.3 | 7.9 | 384.4 | 33.2% | 0 |
| `node-express-mongo_mongodb_loopback_1000m` | node-express-mongo | mongodb | durable | loopback | 1000m | 1.3 | 8746.76 | 9058.98 | 0.016 | 0.987 | 765900.5 | 148.8 | 407.9 | 58.0% | 0 |

## Scenario: `top_products`

| Run | Stack | DB | Mode | Net | Pod Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Anon (MB) | DB Mem (MB) | VM CPU % | Errs |
|---|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `node-nestjs_postgres_loopback_1000m` | node-nestjs | postgres | durable | loopback | 1000m | 17.8 | 880.54 | 1267.98 | 0.035 | 0.964 | 57417.4 | 87.6 | 254.1 | 57.8% | 0 |
| `node-express_postgres_loopback_1000m` | node-express | postgres | durable | loopback | 1000m | 17.2 | 886.90 | 1792.97 | 0.028 | 0.986 | 60243.8 | 47.8 | 240.3 | 58.7% | 0 |
| `rust-poem_postgres_loopback_1000m` | rust-poem | postgres | durable | loopback | 1000m | 17.1 | 915.84 | 1367.04 | 0.005 | 0.976 | 59917.6 | 3.6 | 368.7 | 60.3% | 0 |
| `go-gin_postgres_loopback_1000m` | go-gin | postgres | durable | loopback | 1000m | 16.6 | 925.73 | 1321.95 | 0.010 | 0.988 | 61299.8 | 8.6 | 173.4 | 58.5% | 0 |
| `go-stdlib_postgres_loopback_1000m` | go-stdlib | postgres | durable | loopback | 1000m | 16.3 | 938.63 | 1234.04 | 0.009 | 0.987 | 62254.3 | 7.9 | 173.4 | 57.9% | 0 |
| `go-stdlib_postgres-tls_loopback-tls_1000m` | go-stdlib | postgres | tls | loopback-tls | 1000m | 16.2 | 927.46 | 1653.72 | 0.011 | 0.981 | 62745.5 | 8.6 | 173.8 | 58.0% | 0 |
| `node-express_sqlite_loopback_1000m` | node-express | sqlite | durable | loopback | 1000m | 16.2 | 823.50 | 6975.93 | 0.976 | 0.000 | 62292.4 | 41.6 | 0.0 | 56.2% | 0 |
| `go-stdlib-cgo_sqlite_loopback_1000m` | go-stdlib-cgo | sqlite | durable | loopback | 1000m | 15.9 | 757.12 | 3713.88 | 0.974 | 0.000 | 62981.0 | 23.1 | 0.0 | 55.6% | 0 |
| `node-nestjs_sqlite_loopback_1000m` | node-nestjs | sqlite | durable | loopback | 1000m | 15.8 | 832.08 | 7125.57 | 1.008 | 0.000 | 64517.5 | 122.1 | 0.0 | 56.8% | 0 |
| `java-spring_postgres_loopback_1000m` | java-spring | postgres | durable | loopback | 1000m | 15.8 | 998.04 | 1677.14 | 0.078 | 0.923 | 65246.3 | 486.0 | 277.1 | 58.4% | 0 |
| `rust-poem-rusqlite_sqlite_loopback_1000m` | rust-poem-rusqlite | sqlite | durable | loopback | 1000m | 15.6 | 1000.01 | 1331.38 | 0.975 | 0.000 | 65535.3 | 41.5 | 0.0 | 59.9% | 0 |
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | durable | loopback | 1000m | 10.5 | 1434.13 | 2163.41 | 0.965 | 0.000 | 96447.5 | 11.1 | 0.0 | 58.6% | 0 |
| `node-express_postgres_k8s-pod_500m+500m` | node-express | postgres | durable | k8s-pod | 500m+500m | 8.4 | 2004.11 | 2890.73 | 0.013 | 0.499 | 63885.5 | 41.9 | 253.8 | 36.8% | 0 |
| `node-express_postgres_k8s-gke-sim_500m+500m` | node-express | postgres | durable | k8s-gke-sim | 500m+500m | 8.2 | 1796.21 | 3146.13 | 0.013 | 0.508 | 66000.0 | 49.1 | 237.9 | 34.6% | 0 |
| `rust-poem_postgres_k8s-pod_500m+500m` | rust-poem | postgres | durable | k8s-pod | 500m+500m | 8.1 | 1814.81 | 2588.66 | 0.003 | 0.515 | 64098.7 | 4.2 | 380.6 | 34.6% | 0 |
| `go-stdlib-cgo_sqlite_loopback_500m` | go-stdlib-cgo | sqlite | durable | loopback | 500m | 7.8 | 1489.98 | 6230.48 | 0.493 | 0.000 | 64189.2 | 23.0 | 0.0 | 32.4% | 0 |
| `go-stdlib_postgres_k8s-pod_500m+500m` | go-stdlib | postgres | durable | k8s-pod | 500m+500m | 7.6 | 1909.04 | 3437.15 | 0.006 | 0.503 | 69025.2 | 7.9 | 173.2 | 34.0% | 0 |
| `rust-poem_postgres_k8s-gke-sim_500m+500m` | rust-poem | postgres | durable | k8s-gke-sim | 500m+500m | 7.4 | 2182.23 | 3617.72 | 0.003 | 0.512 | 71726.5 | 6.2 | 385.8 | 33.6% | 0 |
| `node-express_sqlite_loopback_500m` | node-express | sqlite | durable | loopback | 500m | 7.2 | 1094.19 | 11273.91 | 0.491 | 0.000 | 69971.9 | 45.1 | 0.0 | 34.0% | 0 |
| `go-stdlib_postgres_k8s-gke-sim_500m+500m` | go-stdlib | postgres | durable | k8s-gke-sim | 500m+500m | 7.2 | 2102.84 | 2767.01 | 0.009 | 0.502 | 73734.1 | 8.7 | 173.7 | 35.3% | 0 |
| `rust-poem-rusqlite_sqlite_loopback_500m` | rust-poem-rusqlite | sqlite | durable | loopback | 500m | 7.0 | 2011.45 | 3637.28 | 0.486 | 0.000 | 72740.8 | 32.9 | 0.0 | 32.5% | 0 |
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | durable | loopback | 1000m | 6.5 | 1506.01 | 10179.92 | 0.995 | 0.000 | 153060.7 | 8.4 | 0.0 | 55.9% | 0 |
| `go-gin_sqlite_loopback_1000m` | go-gin | sqlite | durable | loopback | 1000m | 6.4 | 1645.44 | 6961.48 | 0.968 | 0.000 | 156206.9 | 8.8 | 0.0 | 58.0% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | durable | loopback | 500m | 4.7 | 2846.42 | 4741.61 | 0.508 | 0.000 | 108804.4 | 11.3 | 0.0 | 31.7% | 0 |
| `go-stdlib_mysql_loopback_1000m` | go-stdlib | mysql | durable | loopback | 1000m | 4.3 | 3522.34 | 4378.03 | 0.002 | 1.024 | 236924.4 | 7.9 | 761.6 | 62.7% | 0 |
| `node-nestjs_mysql_loopback_1000m` | node-nestjs | mysql | durable | loopback | 1000m | 4.0 | 3509.57 | 4518.06 | 0.005 | 1.020 | 256388.0 | 93.2 | 716.2 | 59.8% | 0 |
| `rust-poem_mysql_loopback_1000m` | rust-poem | mysql | durable | loopback | 1000m | 3.9 | 3636.44 | 5339.22 | 0.002 | 0.998 | 261397.6 | 3.4 | 858.1 | 63.9% | 0 |
| `node-express_mysql_loopback_1000m` | node-express | mysql | durable | loopback | 1000m | 3.8 | 3616.14 | 5355.24 | 0.011 | 0.988 | 266808.3 | 53.6 | 809.1 | 65.1% | 0 |
| `go-gin_mysql_loopback_1000m` | go-gin | mysql | durable | loopback | 1000m | 3.8 | 3098.20 | 6939.26 | 0.003 | 1.040 | 283029.3 | 8.2 | 753.9 | 59.1% | 0 |
| `java-spring_mysql_loopback_1000m` | java-spring | mysql | durable | loopback | 1000m | 3.6 | 3659.13 | 7898.80 | 0.012 | 1.007 | 289781.2 | 493.4 | 862.2 | 57.4% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | durable | loopback | 500m | 3.1 | 3696.91 | 9814.86 | 0.490 | 0.000 | 163593.7 | 8.4 | 0.0 | 31.6% | 0 |
| `rust-poem_mysql_k8s-gke-sim_500m+500m` | rust-poem | mysql | durable | k8s-gke-sim | 500m+500m | 1.1 | 10525.62 | 11634.92 | 0.001 | 0.517 | 478019.8 | 6.2 | 728.9 | 34.8% | 0 |
| `rust-poem_mysql_k8s-pod_500m+500m` | rust-poem | mysql | durable | k8s-pod | 500m+500m | 0.6 | 10893.90 | 11265.62 | 0.001 | 0.549 | 973991.6 | 4.2 | 714.1 | 36.2% | 0 |
| `go-stdlib_mysql_k8s-gke-sim_500m+500m` | go-stdlib | mysql | durable | k8s-gke-sim | 500m+500m | 0.5 | 8851.64 | 11656.10 | 0.004 | 0.519 | 1074300.5 | 8.7 | 693.4 | 32.8% | 0 |
| `go-stdlib_mysql_k8s-pod_500m+500m` | go-stdlib | mysql | durable | k8s-pod | 500m+500m | 0.5 | 10829.50 | 11730.86 | 0.001 | 0.501 | 1050944.2 | 7.9 | 649.6 | 35.6% | 0 |
| `node-express-mongo_mongodb_loopback_1000m` | node-express-mongo | mongodb | durable | loopback | 1000m | 0.0 | 0.00 | 0.00 | 0.018 | 1.006 | N/A | 59.6 | 592.5 | 58.1% | 16 |

## Scenario: `csv_export`

| Run | Stack | DB | Mode | Net | Pod Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Anon (MB) | DB Mem (MB) | VM CPU % | Errs |
|---|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `rust-poem-rusqlite_sqlite_loopback_1000m` | rust-poem-rusqlite | sqlite | durable | loopback | 1000m | 11.2 | 352.06 | 528.03 | 0.995 | 0.000 | 89041.7 | 41.7 | 0.0 | 61.7% | 0 |
| `rust-poem-rusqlite_sqlite_loopback_500m` | rust-poem-rusqlite | sqlite | durable | loopback | 500m | 5.6 | 719.94 | 1002.68 | 0.499 | 0.000 | 89828.9 | 36.6 | 0.0 | 33.5% | 0 |
| `rust-poem_postgres_loopback_1000m` | rust-poem | postgres | durable | loopback | 1000m | 5.1 | 772.32 | 1337.66 | 0.411 | 0.576 | 199237.3 | 6.2 | 381.5 | 59.5% | 0 |
| `rust-poem_postgres_k8s-pod_500m+500m` | rust-poem | postgres | durable | k8s-pod | 500m+500m | 4.0 | 972.29 | 1387.16 | 0.334 | 0.465 | 207108.2 | 5.8 | 343.0 | 49.7% | 0 |
| `go-stdlib-cgo_sqlite_loopback_1000m` | go-stdlib-cgo | sqlite | durable | loopback | 1000m | 3.9 | 973.44 | 1489.53 | 0.994 | 0.000 | 256700.0 | 24.1 | 0.0 | 59.5% | 0 |
| `rust-poem_postgres_k8s-gke-sim_500m+500m` | rust-poem | postgres | durable | k8s-gke-sim | 500m+500m | 3.8 | 1044.71 | 1428.76 | 0.336 | 0.495 | 226727.2 | 9.5 | 377.7 | 53.0% | 0 |
| `java-spring_postgres_loopback_1000m` | java-spring | postgres | durable | loopback | 1000m | 3.4 | 1183.82 | 1558.88 | 0.433 | 0.540 | 299893.4 | 494.8 | 254.0 | 62.6% | 0 |
| `go-stdlib_postgres_loopback_1000m` | go-stdlib | postgres | durable | loopback | 1000m | 3.3 | 1173.83 | 1781.16 | 0.520 | 0.458 | 304845.8 | 8.7 | 173.3 | 59.5% | 0 |
| `go-gin_postgres_loopback_1000m` | go-gin | postgres | durable | loopback | 1000m | 3.2 | 1165.75 | 1671.40 | 0.538 | 0.454 | 313643.7 | 9.0 | 173.3 | 60.3% | 0 |
| `go-stdlib_postgres_k8s-pod_500m+500m` | go-stdlib | postgres | durable | k8s-pod | 500m+500m | 3.0 | 1270.02 | 1876.92 | 0.476 | 0.403 | 298816.9 | 9.2 | 173.4 | 54.7% | 0 |
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | durable | loopback | 1000m | 2.9 | 1345.22 | 2087.96 | 0.987 | 0.000 | 350228.0 | 10.3 | 0.0 | 59.2% | 0 |
| `go-gin_sqlite_loopback_1000m` | go-gin | sqlite | durable | loopback | 1000m | 2.8 | 1365.64 | 1698.31 | 0.988 | 0.000 | 357202.9 | 9.6 | 0.0 | 59.0% | 0 |
| `go-stdlib_postgres_k8s-gke-sim_500m+500m` | go-stdlib | postgres | durable | k8s-gke-sim | 500m+500m | 2.7 | 1493.04 | 2016.04 | 0.446 | 0.440 | 333805.3 | 8.9 | 173.8 | 56.5% | 0 |
| `node-nestjs_sqlite_loopback_1000m` | node-nestjs | sqlite | durable | loopback | 1000m | 2.4 | 1637.23 | 2927.04 | 1.000 | 0.000 | 420924.0 | 155.7 | 0.0 | 59.0% | 0 |
| `node-express_sqlite_loopback_1000m` | node-express | sqlite | durable | loopback | 1000m | 2.2 | 1777.09 | 3159.51 | 0.990 | 0.000 | 455499.4 | 60.0 | 0.0 | 58.2% | 0 |
| `rust-poem_mysql_loopback_1000m` | rust-poem | mysql | durable | loopback | 1000m | 2.1 | 1710.08 | 2543.59 | 0.144 | 0.851 | 480261.7 | 6.9 | 920.7 | 67.5% | 0 |
| `node-express_postgres_loopback_1000m` | node-express | postgres | durable | loopback | 1000m | 2.0 | 1948.58 | 2238.69 | 0.697 | 0.269 | 503316.1 | 134.7 | 183.0 | 57.2% | 0 |
| `go-stdlib-cgo_sqlite_loopback_500m` | go-stdlib-cgo | sqlite | durable | loopback | 500m | 1.9 | 1888.27 | 3384.34 | 0.492 | 0.000 | 263288.9 | 23.3 | 0.0 | 32.5% | 0 |
| `go-stdlib_mysql_loopback_1000m` | go-stdlib | mysql | durable | loopback | 1000m | 1.9 | 2089.47 | 3046.11 | 0.295 | 0.711 | 536471.6 | 7.8 | 793.7 | 58.4% | 0 |
| `node-nestjs_postgres_loopback_1000m` | node-nestjs | postgres | durable | loopback | 1000m | 1.9 | 2017.51 | 2309.56 | 0.703 | 0.282 | 537959.2 | 155.8 | 184.1 | 60.7% | 0 |
| `go-gin_mysql_loopback_1000m` | go-gin | mysql | durable | loopback | 1000m | 1.9 | 2115.28 | 2979.57 | 0.308 | 0.690 | 547552.6 | 8.3 | 742.1 | 59.1% | 0 |
| `java-spring_mysql_loopback_1000m` | java-spring | mysql | durable | loopback | 1000m | 1.8 | 2075.12 | 2816.45 | 0.302 | 0.674 | 577549.5 | 518.4 | 906.9 | 67.7% | 0 |
| `node-express_mysql_loopback_1000m` | node-express | mysql | durable | loopback | 1000m | 1.6 | 2286.85 | 3275.68 | 0.345 | 0.649 | 632775.6 | 124.1 | 851.2 | 65.3% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | durable | loopback | 500m | 1.4 | 2692.89 | 3578.51 | 0.491 | 0.000 | 357748.7 | 9.0 | 0.0 | 32.1% | 0 |
| `node-nestjs_mysql_loopback_1000m` | node-nestjs | mysql | durable | loopback | 1000m | 1.4 | 2702.70 | 4071.59 | 0.449 | 0.552 | 761563.4 | 175.2 | 755.0 | 65.4% | 0 |
| `rust-poem_mysql_k8s-pod_500m+500m` | rust-poem | mysql | durable | k8s-pod | 500m+500m | 1.2 | 2999.35 | 4970.37 | 0.084 | 0.512 | 476893.2 | 7.4 | 752.3 | 45.3% | 0 |
| `go-stdlib_mysql_k8s-pod_500m+500m` | go-stdlib | mysql | durable | k8s-pod | 500m+500m | 1.2 | 3098.31 | 4166.27 | 0.184 | 0.507 | 563294.7 | 7.6 | 735.0 | 43.4% | 0 |
| `rust-poem_mysql_k8s-gke-sim_500m+500m` | rust-poem | mysql | durable | k8s-gke-sim | 500m+500m | 1.1 | 3041.96 | 4607.28 | 0.082 | 0.496 | 513411.0 | 9.6 | 803.3 | 42.2% | 0 |
| `go-stdlib_mysql_k8s-gke-sim_500m+500m` | go-stdlib | mysql | durable | k8s-gke-sim | 500m+500m | 1.1 | 3364.40 | 4408.80 | 0.177 | 0.494 | 595668.9 | 8.3 | 720.8 | 43.3% | 0 |
| `node-express_sqlite_loopback_500m` | node-express | sqlite | durable | loopback | 500m | 1.1 | 3681.54 | 6485.35 | 0.497 | 0.000 | 478814.8 | 63.3 | 0.0 | 33.9% | 0 |
| `node-express_postgres_k8s-pod_500m+500m` | node-express | postgres | durable | k8s-pod | 500m+500m | 1.0 | 3874.49 | 4231.37 | 0.462 | 0.143 | 626226.3 | 70.3 | 183.2 | 41.9% | 0 |
| `node-express_postgres_k8s-gke-sim_500m+500m` | node-express | postgres | durable | k8s-gke-sim | 500m+500m | 0.8 | 4013.93 | 4214.15 | 0.482 | 0.151 | 765691.9 | 75.2 | 184.8 | 41.1% | 0 |
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | durable | loopback | 1000m | 0.8 | 4175.04 | 5878.24 | 0.982 | 0.000 | 1179963.3 | 11.0 | 0.0 | 61.5% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | durable | loopback | 500m | 0.4 | 8598.87 | 9332.37 | 0.491 | 0.000 | 1252117.1 | 11.3 | 0.0 | 31.7% | 0 |
| `node-express-mongo_mongodb_loopback_1000m` | node-express-mongo | mongodb | durable | loopback | 1000m | 0.0 | 0.00 | 0.00 | 0.113 | 0.880 | 56202.2 | 152.8 | 585.6 | 59.1% | 358 |

## Scenario: `crud_write`

| Run | Stack | DB | Mode | Net | Pod Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Anon (MB) | DB Mem (MB) | VM CPU % | Errs |
|---|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `rust-poem-rusqlite_sqlite-batch_loopback_1000m` | rust-poem-rusqlite | sqlite | batch | loopback | 1000m | 3160.6 | 4.09 | 9.42 | 0.396 | 0.000 | 127.2 | 62.3 | 0.0 | 41.4% | 0 |
| `go-stdlib_sqlite-batch_loopback_1000m` | go-stdlib | sqlite | batch | loopback | 1000m | 2507.0 | 5.41 | 14.63 | 0.673 | 0.000 | 277.1 | 36.6 | 0.0 | 54.3% | 0 |
| `go-stdlib-cgo_sqlite-batch_loopback_1000m` | go-stdlib-cgo | sqlite | batch | loopback | 1000m | 2488.0 | 4.78 | 12.65 | 0.558 | 0.000 | 231.0 | 62.3 | 0.0 | 50.0% | 0 |
| `rust-poem_sqlite-batch_loopback_1000m` | rust-poem | sqlite | batch | loopback | 1000m | 2386.0 | 5.02 | 16.93 | 0.423 | 0.000 | 179.9 | 30.5 | 0.0 | 40.7% | 0 |
| `go-stdlib_postgres-async_loopback_1000m` | go-stdlib | postgres | async | loopback | 1000m | 2306.8 | 4.88 | 34.36 | 0.370 | 0.608 | 431.9 | 8.6 | 206.9 | 79.6% | 0 |
| `rust-poem_postgres-async_loopback_1000m` | rust-poem | postgres | async | loopback | 1000m | 2138.1 | 5.25 | 35.79 | 0.240 | 0.740 | 466.0 | 5.1 | 369.1 | 80.4% | 0 |
| `node-express_postgres-async_loopback_1000m` | node-express | postgres | async | loopback | 1000m | 1872.8 | 6.88 | 33.97 | 0.534 | 0.448 | 533.4 | 92.0 | 245.4 | 74.8% | 0 |
| `rust-poem-rusqlite_sqlite-batch-full_loopback_1000m` | rust-poem-rusqlite | sqlite | batch-full | loopback | 1000m | 1622.6 | 9.62 | 16.21 | 0.269 | 0.000 | 165.7 | 55.2 | 0.0 | 36.0% | 0 |
| `go-stdlib_mysql-async_loopback_1000m` | go-stdlib | mysql | async | loopback | 1000m | 1602.6 | 5.47 | 106.76 | 0.270 | 0.543 | 516.2 | 8.0 | 869.8 | 72.3% | 0 |
| `go-stdlib-cgo_sqlite_loopback_1000m` | go-stdlib-cgo | sqlite | durable | loopback | 1000m | 1541.4 | 5.01 | 34.57 | 0.581 | 0.000 | 385.3 | 52.8 | 0.0 | 52.1% | 0 |
| `go-stdlib-cgo_sqlite-batch-full_loopback_1000m` | go-stdlib-cgo | sqlite | batch-full | loopback | 1000m | 1509.8 | 10.14 | 18.65 | 0.398 | 0.000 | 268.0 | 58.4 | 0.0 | 43.8% | 0 |
| `rust-poem_sqlite-batch-full_loopback_1000m` | rust-poem | sqlite | batch-full | loopback | 1000m | 1461.3 | 10.52 | 19.19 | 0.318 | 0.000 | 221.0 | 27.7 | 0.0 | 40.4% | 0 |
| `go-stdlib_sqlite-batch-full_loopback_1000m` | go-stdlib | sqlite | batch-full | loopback | 1000m | 1431.5 | 10.66 | 20.34 | 0.441 | 0.000 | 312.6 | 33.5 | 0.0 | 44.3% | 0 |
| `rust-poem-rusqlite_sqlite_loopback_1000m` | rust-poem-rusqlite | sqlite | durable | loopback | 1000m | 1427.8 | 6.30 | 21.13 | 0.458 | 0.000 | 324.8 | 86.7 | 0.0 | 45.3% | 0 |
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | durable | loopback | 1000m | 1392.7 | 7.17 | 31.71 | 0.434 | 0.000 | 321.2 | 30.7 | 0.0 | 46.4% | 0 |
| `go-gin_postgres_loopback_1000m` | go-gin | postgres | durable | loopback | 1000m | 1352.0 | 11.21 | 22.67 | 0.265 | 0.540 | 605.3 | 9.3 | 213.0 | 79.7% | 0 |
| `go-stdlib_postgres_loopback_1000m` | go-stdlib | postgres | durable | loopback | 1000m | 1334.6 | 11.31 | 22.67 | 0.239 | 0.525 | 583.6 | 8.6 | 210.8 | 78.6% | 0 |
| `node-express_sqlite_loopback_1000m` | node-express | sqlite | durable | loopback | 1000m | 1332.2 | 6.83 | 30.78 | 0.551 | 0.000 | 433.6 | 52.6 | 0.0 | 47.7% | 0 |
| `go-stdlib_postgres-tls_loopback-tls_1000m` | go-stdlib | postgres | tls | loopback-tls | 1000m | 1327.2 | 11.31 | 23.76 | 0.259 | 0.579 | 643.1 | 9.2 | 183.1 | 78.8% | 0 |
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | durable | loopback | 1000m | 1324.8 | 5.57 | 36.42 | 0.569 | 0.000 | 434.1 | 30.9 | 0.0 | 50.5% | 0 |
| `rust-poem_postgres_loopback_1000m` | rust-poem | postgres | durable | loopback | 1000m | 1298.9 | 11.67 | 22.48 | 0.164 | 0.583 | 588.0 | 6.3 | 372.8 | 75.0% | 0 |
| `go-gin_sqlite_loopback_1000m` | go-gin | sqlite | durable | loopback | 1000m | 1240.9 | 5.59 | 37.98 | 0.558 | 0.000 | 457.1 | 16.3 | 0.0 | 48.2% | 0 |
| `rust-poem-rusqlite_sqlite_loopback_500m` | rust-poem-rusqlite | sqlite | durable | loopback | 500m | 1234.0 | 6.90 | 49.27 | 0.408 | 0.000 | 342.0 | 62.1 | 0.0 | 44.8% | 0 |
| `rust-poem_mysql-async_loopback_1000m` | rust-poem | mysql | async | loopback | 1000m | 1228.0 | 6.64 | 106.23 | 0.180 | 0.541 | 587.2 | 5.0 | 953.4 | 66.7% | 0 |
| `go-stdlib_postgres_k8s-pod_500m+500m` | go-stdlib | postgres | durable | k8s-pod | 500m+500m | 1177.2 | 12.18 | 35.36 | 0.233 | 0.495 | 618.6 | 8.8 | 184.0 | 71.2% | 0 |
| `node-express_postgres_loopback_1000m` | node-express | postgres | durable | loopback | 1000m | 1156.2 | 13.18 | 26.59 | 0.408 | 0.476 | 786.8 | 136.2 | 240.6 | 80.6% | 0 |
| `rust-poem_postgres-async_k8s-gke-sim_500m+500m` | rust-poem | postgres | async | k8s-gke-sim | 500m+500m | 1137.3 | 7.45 | 64.11 | 0.154 | 0.480 | 581.2 | 8.0 | 364.5 | 57.3% | 0 |
| `rust-poem_postgres_k8s-pod_500m+500m` | rust-poem | postgres | durable | k8s-pod | 500m+500m | 1108.2 | 13.00 | 31.95 | 0.139 | 0.489 | 566.7 | 6.2 | 370.4 | 68.1% | 0 |
| `node-express_mysql-async_loopback_1000m` | node-express | mysql | async | loopback | 1000m | 1094.1 | 9.40 | 93.28 | 0.476 | 0.383 | 815.8 | 98.7 | 894.5 | 67.0% | 0 |
| `node-express_postgres_k8s-pod_500m+500m` | node-express | postgres | durable | k8s-pod | 500m+500m | 1075.1 | 13.62 | 36.63 | 0.434 | 0.423 | 820.7 | 49.1 | 239.6 | 81.9% | 0 |
| `go-stdlib_postgres_k8s-gke-sim_500m+500m` | go-stdlib | postgres | durable | k8s-gke-sim | 500m+500m | 1036.7 | 13.07 | 45.45 | 0.228 | 0.475 | 709.6 | 9.2 | 202.8 | 73.0% | 0 |
| `go-stdlib-cgo_sqlite_loopback_500m` | go-stdlib-cgo | sqlite | durable | loopback | 500m | 948.0 | 5.75 | 74.19 | 0.363 | 0.000 | 389.2 | 49.6 | 0.0 | 36.6% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | durable | loopback | 500m | 929.5 | 5.85 | 81.45 | 0.394 | 0.000 | 428.9 | 29.0 | 0.0 | 37.0% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | durable | loopback | 500m | 929.3 | 7.58 | 37.65 | 0.308 | 0.000 | 332.0 | 24.4 | 0.0 | 32.8% | 0 |
| `node-express_postgres_k8s-gke-sim_500m+500m` | node-express | postgres | durable | k8s-gke-sim | 500m+500m | 929.1 | 15.54 | 44.69 | 0.422 | 0.446 | 958.1 | 76.6 | 242.0 | 82.3% | 0 |
| `go-gin_mysql_loopback_1000m` | go-gin | mysql | durable | loopback | 1000m | 929.0 | 13.16 | 85.64 | 0.191 | 0.493 | 748.7 | 8.6 | 817.6 | 69.8% | 0 |
| `go-stdlib_mysql_loopback_1000m` | go-stdlib | mysql | durable | loopback | 1000m | 922.4 | 13.07 | 84.99 | 0.183 | 0.472 | 719.4 | 8.1 | 895.6 | 68.6% | 0 |
| `node-express_sqlite_loopback_500m` | node-express | sqlite | durable | loopback | 500m | 906.0 | 8.31 | 56.24 | 0.426 | 0.000 | 482.6 | 50.3 | 0.0 | 41.1% | 0 |
| `rust-poem_mysql_loopback_1000m` | rust-poem | mysql | durable | loopback | 1000m | 905.0 | 13.83 | 103.84 | 0.156 | 0.528 | 770.9 | 5.7 | 1036.1 | 70.8% | 0 |
| `rust-poem_postgres_k8s-gke-sim_500m+500m` | rust-poem | postgres | durable | k8s-gke-sim | 500m+500m | 880.9 | 15.53 | 52.98 | 0.137 | 0.493 | 715.4 | 9.6 | 377.8 | 65.6% | 0 |
| `node-nestjs_sqlite_loopback_1000m` | node-nestjs | sqlite | durable | loopback | 1000m | 826.0 | 11.04 | 41.72 | 0.586 | 0.000 | 719.2 | 162.0 | 0.0 | 47.0% | 0 |
| `go-stdlib_mysql_k8s-pod_500m+500m` | go-stdlib | mysql | durable | k8s-pod | 500m+500m | 819.0 | 15.05 | 103.56 | 0.176 | 0.436 | 764.0 | 8.1 | 873.0 | 66.6% | 0 |
| `node-nestjs_postgres_loopback_1000m` | node-nestjs | postgres | durable | loopback | 1000m | 777.0 | 18.31 | 44.78 | 0.501 | 0.476 | 1273.6 | 166.7 | 231.3 | 80.2% | 0 |
| `go-stdlib_mysql_k8s-gke-sim_500m+500m` | go-stdlib | mysql | durable | k8s-gke-sim | 500m+500m | 764.4 | 16.15 | 114.93 | 0.191 | 0.456 | 845.9 | 8.3 | 794.6 | 68.7% | 0 |
| `node-express_mysql_loopback_1000m` | node-express | mysql | durable | loopback | 1000m | 678.0 | 17.14 | 116.14 | 0.327 | 0.395 | 1085.0 | 124.4 | 1059.9 | 67.5% | 0 |
| `rust-poem_mysql_k8s-pod_500m+500m` | rust-poem | mysql | durable | k8s-pod | 500m+500m | 643.4 | 17.61 | 161.35 | 0.111 | 0.424 | 832.5 | 5.9 | 947.0 | 59.6% | 0 |
| `node-nestjs_mysql_loopback_1000m` | node-nestjs | mysql | durable | loopback | 1000m | 549.5 | 25.17 | 121.71 | 0.453 | 0.447 | 1671.3 | 183.0 | 1025.5 | 76.4% | 0 |
| `rust-poem_mysql_k8s-gke-sim_500m+500m` | rust-poem | mysql | durable | k8s-gke-sim | 500m+500m | 520.9 | 20.83 | 150.63 | 0.109 | 0.395 | 1009.6 | 9.8 | 967.2 | 58.3% | 0 |
| `java-spring_postgres_loopback_1000m` | java-spring | postgres | durable | loopback | 1000m | 489.5 | 29.34 | 78.96 | 0.709 | 0.304 | 2068.0 | 513.0 | 296.0 | 79.9% | 0 |
| `java-spring_mysql_loopback_1000m` | java-spring | mysql | durable | loopback | 1000m | 404.6 | 32.90 | 144.45 | 0.619 | 0.335 | 2402.3 | 537.1 | 1040.2 | 80.7% | 0 |
| `rust-poem-rusqlite_sqlite-full_loopback_1000m` | rust-poem-rusqlite | sqlite | full | loopback | 1000m | 221.6 | 71.20 | 96.63 | 0.156 | 0.000 | 705.4 | 44.2 | 0.0 | 21.1% | 0 |
| `go-stdlib_sqlite-full_loopback_1000m` | go-stdlib | sqlite | full | loopback | 1000m | 217.9 | 53.09 | 313.64 | 0.196 | 0.000 | 908.5 | 27.0 | 0.0 | 24.4% | 0 |
| `go-stdlib-cgo_sqlite-full_loopback_1000m` | go-stdlib-cgo | sqlite | full | loopback | 1000m | 214.0 | 53.66 | 305.26 | 0.175 | 0.000 | 829.6 | 48.4 | 0.0 | 22.4% | 0 |
| `rust-poem_sqlite-full_loopback_1000m` | rust-poem | sqlite | full | loopback | 1000m | 212.0 | 73.73 | 115.31 | 0.158 | 0.000 | 742.9 | 24.8 | 0.0 | 23.1% | 0 |
| `node-express-mongo_mongodb_loopback_1000m` | node-express-mongo | mongodb | durable | loopback | 1000m | 94.4 | 51.07 | 1294.52 | 0.122 | 0.862 | 10780.8 | 77.8 | 591.2 | 64.3% | 387 |

## Scenario: `tx_orders`

| Run | Stack | DB | Mode | Net | Pod Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Anon (MB) | DB Mem (MB) | VM CPU % | Errs |
|---|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `rust-poem-rusqlite_sqlite-batch_loopback_1000m` | rust-poem-rusqlite | sqlite | batch | loopback | 1000m | 3099.0 | 4.62 | 41.98 | 0.327 | 0.000 | 109.3 | 62.3 | 0.0 | 42.1% | 0 |
| `go-stdlib-cgo_sqlite-batch_loopback_1000m` | go-stdlib-cgo | sqlite | batch | loopback | 1000m | 2632.7 | 6.05 | 15.01 | 0.549 | 0.000 | 212.3 | 64.4 | 0.0 | 48.1% | 0 |
| `rust-poem-rusqlite_sqlite-batch-full_loopback_1000m` | rust-poem-rusqlite | sqlite | batch-full | loopback | 1000m | 2159.6 | 10.78 | 18.77 | 0.275 | 0.000 | 130.1 | 55.7 | 0.0 | 39.3% | 0 |
| `rust-poem_sqlite-batch_loopback_1000m` | rust-poem | sqlite | batch | loopback | 1000m | 2108.0 | 6.46 | 18.97 | 0.378 | 0.000 | 182.7 | 38.0 | 0.0 | 37.9% | 0 |
| `go-stdlib_sqlite-batch_loopback_1000m` | go-stdlib | sqlite | batch | loopback | 1000m | 1969.1 | 6.79 | 58.50 | 0.473 | 0.000 | 245.9 | 43.3 | 0.0 | 47.6% | 0 |
| `rust-poem_sqlite-batch-full_loopback_1000m` | rust-poem | sqlite | batch-full | loopback | 1000m | 1845.0 | 12.67 | 22.08 | 0.369 | 0.000 | 204.5 | 34.0 | 0.0 | 41.0% | 0 |
| `go-stdlib-cgo_sqlite-batch-full_loopback_1000m` | go-stdlib-cgo | sqlite | batch-full | loopback | 1000m | 1827.1 | 12.27 | 21.96 | 0.429 | 0.000 | 238.8 | 58.7 | 0.0 | 45.2% | 0 |
| `go-stdlib_sqlite-batch-full_loopback_1000m` | go-stdlib | sqlite | batch-full | loopback | 1000m | 1812.0 | 12.43 | 22.08 | 0.450 | 0.000 | 252.6 | 37.4 | 0.0 | 45.0% | 0 |
| `node-express_sqlite_loopback_1000m` | node-express | sqlite | durable | loopback | 1000m | 1728.6 | 9.67 | 34.44 | 0.629 | 0.000 | 376.8 | 76.0 | 0.0 | 53.9% | 0 |
| `go-gin_sqlite_loopback_1000m` | go-gin | sqlite | durable | loopback | 1000m | 1500.5 | 8.05 | 60.02 | 0.641 | 0.000 | 441.1 | 36.4 | 0.0 | 54.4% | 0 |
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | durable | loopback | 1000m | 1482.0 | 12.53 | 66.02 | 0.541 | 0.000 | 378.7 | 36.0 | 0.0 | 54.5% | 0 |
| `rust-poem_mysql-async_loopback_1000m` | rust-poem | mysql | async | loopback | 1000m | 1417.3 | 11.40 | 124.31 | 0.247 | 0.626 | 629.3 | 5.0 | 967.4 | 76.2% | 0 |
| `rust-poem-rusqlite_sqlite_loopback_1000m` | rust-poem-rusqlite | sqlite | durable | loopback | 1000m | 1357.0 | 9.85 | 36.39 | 0.423 | 0.000 | 319.8 | 82.8 | 0.0 | 44.4% | 0 |
| `go-stdlib-cgo_sqlite_loopback_1000m` | go-stdlib-cgo | sqlite | durable | loopback | 1000m | 1355.6 | 8.31 | 54.87 | 0.598 | 0.000 | 445.7 | 52.4 | 0.0 | 51.4% | 0 |
| `rust-poem-rusqlite_sqlite_loopback_500m` | rust-poem-rusqlite | sqlite | durable | loopback | 500m | 1280.7 | 9.32 | 48.24 | 0.364 | 0.000 | 293.8 | 62.1 | 0.0 | 42.1% | 0 |
| `rust-poem_postgres-async_loopback_1000m` | rust-poem | postgres | async | loopback | 1000m | 1222.8 | 15.28 | 54.84 | 0.231 | 0.740 | 818.2 | 5.1 | 377.5 | 74.3% | 0 |
| `go-stdlib_mysql-async_loopback_1000m` | go-stdlib | mysql | async | loopback | 1000m | 1209.6 | 12.96 | 122.98 | 0.299 | 0.590 | 751.6 | 8.1 | 879.4 | 73.7% | 0 |
| `node-nestjs_sqlite_loopback_1000m` | node-nestjs | sqlite | durable | loopback | 1000m | 1180.9 | 11.73 | 76.83 | 0.541 | 0.000 | 473.7 | 162.2 | 0.0 | 46.3% | 0 |
| `node-express_sqlite_loopback_500m` | node-express | sqlite | durable | loopback | 500m | 1153.6 | 10.36 | 65.89 | 0.435 | 0.000 | 388.4 | 57.3 | 0.0 | 40.6% | 0 |
| `go-stdlib_postgres-async_loopback_1000m` | go-stdlib | postgres | async | loopback | 1000m | 1077.8 | 15.65 | 65.53 | 0.324 | 0.668 | 940.6 | 8.9 | 209.1 | 73.0% | 0 |
| `rust-poem_mysql_loopback_1000m` | rust-poem | mysql | durable | loopback | 1000m | 1060.8 | 18.97 | 112.96 | 0.195 | 0.577 | 739.6 | 5.7 | 1042.8 | 75.7% | 0 |
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | durable | loopback | 1000m | 1035.0 | 10.65 | 231.25 | 0.534 | 0.000 | 515.8 | 29.4 | 0.0 | 50.0% | 0 |
| `rust-poem_postgres_loopback_1000m` | rust-poem | postgres | durable | loopback | 1000m | 994.7 | 22.77 | 54.78 | 0.198 | 0.708 | 941.9 | 7.7 | 376.2 | 82.2% | 0 |
| `go-gin_mysql_loopback_1000m` | go-gin | mysql | durable | loopback | 1000m | 984.7 | 20.21 | 115.03 | 0.255 | 0.575 | 862.5 | 8.8 | 824.7 | 76.7% | 0 |
| `node-express_postgres-async_loopback_1000m` | node-express | postgres | async | loopback | 1000m | 973.8 | 19.06 | 57.97 | 0.452 | 0.536 | 1030.1 | 91.9 | 284.9 | 71.5% | 0 |
| `go-stdlib_mysql_loopback_1000m` | go-stdlib | mysql | durable | loopback | 1000m | 971.1 | 20.69 | 126.96 | 0.255 | 0.577 | 869.0 | 8.4 | 903.1 | 77.0% | 0 |
| `node-express_mysql-async_loopback_1000m` | node-express | mysql | async | loopback | 1000m | 924.9 | 20.92 | 123.22 | 0.495 | 0.460 | 1047.3 | 99.1 | 903.5 | 73.4% | 0 |
| `go-gin_postgres_loopback_1000m` | go-gin | postgres | durable | loopback | 1000m | 920.3 | 24.35 | 52.08 | 0.306 | 0.655 | 1070.0 | 9.8 | 218.3 | 82.7% | 0 |
| `go-stdlib_postgres_loopback_1000m` | go-stdlib | postgres | durable | loopback | 1000m | 919.6 | 24.50 | 53.90 | 0.300 | 0.657 | 1075.8 | 9.1 | 192.5 | 83.0% | 0 |
| `rust-poem_mysql_k8s-pod_500m+500m` | rust-poem | mysql | durable | k8s-pod | 500m+500m | 797.3 | 26.50 | 98.23 | 0.159 | 0.488 | 811.6 | 5.9 | 956.6 | 68.6% | 0 |
| `node-express_postgres_loopback_1000m` | node-express | postgres | durable | loopback | 1000m | 797.0 | 28.26 | 57.71 | 0.405 | 0.552 | 1229.0 | 135.9 | 262.3 | 79.2% | 0 |
| `go-stdlib_postgres-tls_loopback-tls_1000m` | go-stdlib | postgres | tls | loopback-tls | 1000m | 773.5 | 28.05 | 61.59 | 0.288 | 0.687 | 1295.3 | 9.3 | 219.2 | 81.1% | 0 |
| `go-stdlib_mysql_k8s-pod_500m+500m` | go-stdlib | mysql | durable | k8s-pod | 500m+500m | 733.4 | 28.89 | 127.88 | 0.212 | 0.478 | 967.8 | 8.4 | 878.8 | 70.0% | 0 |
| `node-nestjs_mysql_loopback_1000m` | node-nestjs | mysql | durable | loopback | 1000m | 712.8 | 30.12 | 117.07 | 0.440 | 0.483 | 1329.3 | 183.3 | 1028.5 | 77.8% | 0 |
| `go-stdlib-cgo_sqlite_loopback_500m` | go-stdlib-cgo | sqlite | durable | loopback | 500m | 703.1 | 11.26 | 265.04 | 0.333 | 0.000 | 488.2 | 49.7 | 0.0 | 33.0% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | durable | loopback | 500m | 684.7 | 14.17 | 139.92 | 0.279 | 0.000 | 416.6 | 25.0 | 0.0 | 32.6% | 0 |
| `rust-poem_postgres_k8s-pod_500m+500m` | rust-poem | postgres | durable | k8s-pod | 500m+500m | 649.3 | 33.91 | 78.77 | 0.128 | 0.478 | 976.5 | 6.2 | 374.4 | 63.9% | 0 |
| `go-stdlib_postgres_k8s-pod_500m+500m` | go-stdlib | postgres | durable | k8s-pod | 500m+500m | 630.7 | 31.54 | 94.07 | 0.223 | 0.513 | 1166.7 | 9.0 | 190.8 | 64.4% | 0 |
| `rust-poem_mysql_k8s-gke-sim_500m+500m` | rust-poem | mysql | durable | k8s-gke-sim | 500m+500m | 626.4 | 31.19 | 94.50 | 0.151 | 0.476 | 1041.3 | 9.8 | 975.2 | 66.9% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | durable | loopback | 500m | 612.7 | 15.39 | 340.81 | 0.314 | 0.000 | 532.2 | 29.5 | 0.0 | 36.7% | 0 |
| `node-express_postgres_k8s-pod_500m+500m` | node-express | postgres | durable | k8s-pod | 500m+500m | 611.7 | 37.84 | 89.87 | 0.371 | 0.472 | 1427.4 | 50.5 | 260.8 | 74.4% | 0 |
| `go-stdlib_mysql_k8s-gke-sim_500m+500m` | go-stdlib | mysql | durable | k8s-gke-sim | 500m+500m | 602.2 | 30.18 | 145.82 | 0.205 | 0.501 | 1171.1 | 8.9 | 799.2 | 64.1% | 0 |
| `node-express_mysql_loopback_1000m` | node-express | mysql | durable | loopback | 1000m | 598.8 | 35.25 | 148.71 | 0.412 | 0.525 | 1600.8 | 124.9 | 1064.1 | 79.0% | 0 |
| `node-nestjs_postgres_loopback_1000m` | node-nestjs | postgres | durable | loopback | 1000m | 589.1 | 38.02 | 87.86 | 0.395 | 0.562 | 1659.4 | 166.0 | 250.5 | 77.3% | 0 |
| `rust-poem_postgres-async_k8s-gke-sim_500m+500m` | rust-poem | postgres | async | k8s-gke-sim | 500m+500m | 563.4 | 26.58 | 94.73 | 0.146 | 0.508 | 1160.7 | 8.0 | 377.1 | 52.7% | 0 |
| `go-stdlib_postgres_k8s-gke-sim_500m+500m` | go-stdlib | postgres | durable | k8s-gke-sim | 500m+500m | 473.2 | 44.16 | 105.84 | 0.196 | 0.508 | 1487.5 | 9.6 | 199.0 | 61.5% | 0 |
| `rust-poem_postgres_k8s-gke-sim_500m+500m` | rust-poem | postgres | durable | k8s-gke-sim | 500m+500m | 470.9 | 48.45 | 108.43 | 0.118 | 0.478 | 1327.5 | 9.6 | 380.6 | 59.0% | 0 |
| `node-express_postgres_k8s-gke-sim_500m+500m` | node-express | postgres | durable | k8s-gke-sim | 500m+500m | 461.6 | 48.74 | 102.22 | 0.392 | 0.480 | 1949.5 | 76.4 | 263.8 | 75.3% | 0 |
| `java-spring_postgres_loopback_1000m` | java-spring | postgres | durable | loopback | 1000m | 391.9 | 59.76 | 132.01 | 0.671 | 0.326 | 2598.1 | 514.3 | 298.6 | 82.5% | 0 |
| `java-spring_mysql_loopback_1000m` | java-spring | mysql | durable | loopback | 1000m | 345.9 | 66.53 | 178.74 | 0.671 | 0.323 | 2934.2 | 538.8 | 1044.2 | 84.6% | 0 |
| `node-express-mongo_mongodb_loopback_1000m` | node-express-mongo | mongodb | durable | loopback | 1000m | 253.2 | 91.60 | 193.15 | 0.374 | 0.675 | 4142.1 | 117.4 | 538.1 | 71.8% | 0 |
| `rust-poem-rusqlite_sqlite-full_loopback_1000m` | rust-poem-rusqlite | sqlite | full | loopback | 1000m | 230.1 | 101.95 | 150.13 | 0.138 | 0.000 | 617.9 | 44.2 | 0.0 | 22.8% | 0 |
| `go-stdlib_sqlite-full_loopback_1000m` | go-stdlib | sqlite | full | loopback | 1000m | 225.5 | 71.99 | 460.62 | 0.198 | 0.000 | 908.1 | 27.4 | 0.0 | 23.5% | 0 |
| `go-stdlib-cgo_sqlite-full_loopback_1000m` | go-stdlib-cgo | sqlite | full | loopback | 1000m | 220.1 | 75.73 | 468.77 | 0.194 | 0.000 | 893.5 | 48.3 | 0.0 | 26.2% | 0 |
| `rust-poem_sqlite-full_loopback_1000m` | rust-poem | sqlite | full | loopback | 1000m | 215.6 | 109.69 | 140.16 | 0.160 | 0.000 | 756.9 | 24.8 | 0.0 | 22.2% | 0 |

## Scenario: `io_in_tx`

| Run | Stack | DB | Mode | Net | Pod Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Anon (MB) | DB Mem (MB) | VM CPU % | Errs |
|---|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `rust-poem_postgres-async_loopback_1000m` | rust-poem | postgres | async | loopback | 1000m | 773.4 | 29.49 | 57.08 | 0.229 | 0.523 | 988.9 | 6.0 | 382.8 | 68.0% | 0 |
| `go-stdlib_postgres-async_loopback_1000m` | go-stdlib | postgres | async | loopback | 1000m | 751.7 | 30.30 | 54.16 | 0.367 | 0.489 | 1175.0 | 8.8 | 209.6 | 73.4% | 0 |
| `go-stdlib_mysql-async_loopback_1000m` | go-stdlib | mysql | async | loopback | 1000m | 716.9 | 29.73 | 121.99 | 0.306 | 0.416 | 1025.2 | 8.2 | 885.6 | 69.8% | 0 |
| `rust-poem_mysql-async_loopback_1000m` | rust-poem | mysql | async | loopback | 1000m | 709.5 | 29.64 | 130.51 | 0.210 | 0.395 | 880.6 | 5.8 | 974.6 | 65.2% | 0 |
| `rust-poem_postgres_loopback_1000m` | rust-poem | postgres | durable | loopback | 1000m | 554.0 | 41.95 | 67.70 | 0.183 | 0.545 | 1336.6 | 7.0 | 382.3 | 76.0% | 0 |
| `node-express_postgres-async_loopback_1000m` | node-express | postgres | async | loopback | 1000m | 544.2 | 41.51 | 99.36 | 0.517 | 0.351 | 1646.7 | 126.5 | 273.4 | 65.7% | 0 |
| `rust-poem_mysql_loopback_1000m` | rust-poem | mysql | durable | loopback | 1000m | 543.8 | 40.77 | 121.20 | 0.176 | 0.436 | 1147.2 | 6.5 | 1047.2 | 71.7% | 0 |
| `go-gin_postgres_loopback_1000m` | go-gin | postgres | durable | loopback | 1000m | 537.8 | 42.71 | 77.19 | 0.273 | 0.525 | 1516.4 | 10.6 | 197.2 | 79.2% | 0 |
| `go-stdlib_postgres_loopback_1000m` | go-stdlib | postgres | durable | loopback | 1000m | 534.7 | 43.00 | 70.14 | 0.268 | 0.523 | 1525.2 | 9.2 | 196.7 | 77.2% | 0 |
| `go-gin_mysql_loopback_1000m` | go-gin | mysql | durable | loopback | 1000m | 530.2 | 41.38 | 124.22 | 0.240 | 0.437 | 1301.3 | 8.8 | 829.7 | 75.0% | 0 |
| `rust-poem_postgres_k8s-pod_500m+500m` | rust-poem | postgres | durable | k8s-pod | 500m+500m | 526.0 | 44.09 | 71.73 | 0.162 | 0.461 | 1233.1 | 6.2 | 378.2 | 75.1% | 0 |
| `go-stdlib_mysql_loopback_1000m` | go-stdlib | mysql | durable | loopback | 1000m | 525.9 | 41.70 | 146.03 | 0.244 | 0.439 | 1318.7 | 8.5 | 907.3 | 73.4% | 0 |
| `rust-poem_postgres-async_k8s-gke-sim_500m+500m` | rust-poem | postgres | async | k8s-gke-sim | 500m+500m | 522.4 | 43.10 | 96.78 | 0.198 | 0.479 | 1359.3 | 8.0 | 372.2 | 63.8% | 0 |
| `node-express_mysql-async_loopback_1000m` | node-express | mysql | async | loopback | 1000m | 522.3 | 41.14 | 158.81 | 0.536 | 0.299 | 1622.7 | 125.4 | 908.8 | 69.6% | 0 |
| `go-stdlib_mysql_k8s-pod_500m+500m` | go-stdlib | mysql | durable | k8s-pod | 500m+500m | 514.2 | 43.24 | 138.23 | 0.237 | 0.429 | 1333.9 | 8.4 | 882.6 | 78.0% | 0 |
| `go-stdlib_postgres_k8s-pod_500m+500m` | go-stdlib | postgres | durable | k8s-pod | 500m+500m | 513.5 | 43.49 | 98.78 | 0.260 | 0.444 | 1405.1 | 9.0 | 191.4 | 75.6% | 0 |
| `rust-poem_mysql_k8s-pod_500m+500m` | rust-poem | mysql | durable | k8s-pod | 500m+500m | 504.4 | 43.22 | 146.18 | 0.163 | 0.420 | 1155.3 | 5.9 | 961.2 | 72.9% | 0 |
| `go-stdlib_mysql_k8s-gke-sim_500m+500m` | go-stdlib | mysql | durable | k8s-gke-sim | 500m+500m | 468.1 | 46.74 | 144.67 | 0.237 | 0.449 | 1536.9 | 9.0 | 803.0 | 76.8% | 0 |
| `go-stdlib_postgres_k8s-gke-sim_500m+500m` | go-stdlib | postgres | durable | k8s-gke-sim | 500m+500m | 445.4 | 48.75 | 101.87 | 0.260 | 0.506 | 1721.4 | 10.4 | 190.2 | 74.2% | 0 |
| `rust-poem_mysql_k8s-gke-sim_500m+500m` | rust-poem | mysql | durable | k8s-gke-sim | 500m+500m | 432.6 | 48.88 | 187.90 | 0.160 | 0.422 | 1386.6 | 9.8 | 978.7 | 72.4% | 0 |
| `rust-poem_postgres_k8s-gke-sim_500m+500m` | rust-poem | postgres | durable | k8s-gke-sim | 500m+500m | 432.1 | 51.97 | 101.41 | 0.162 | 0.475 | 1521.7 | 9.6 | 383.8 | 73.1% | 0 |
| `node-express_postgres_loopback_1000m` | node-express | postgres | durable | loopback | 1000m | 428.3 | 53.24 | 109.36 | 0.474 | 0.409 | 2107.4 | 151.1 | 265.0 | 78.5% | 0 |
| `node-express_mysql_loopback_1000m` | node-express | mysql | durable | loopback | 1000m | 373.8 | 55.81 | 198.69 | 0.460 | 0.348 | 2161.6 | 145.2 | 1066.0 | 69.9% | 0 |
| `node-nestjs_mysql_loopback_1000m` | node-nestjs | mysql | durable | loopback | 1000m | 373.7 | 58.99 | 171.84 | 0.486 | 0.360 | 2298.8 | 195.8 | 1030.3 | 75.4% | 0 |
| `node-nestjs_postgres_loopback_1000m` | node-nestjs | postgres | durable | loopback | 1000m | 368.6 | 60.96 | 142.76 | 0.485 | 0.457 | 2644.0 | 188.5 | 252.5 | 79.2% | 0 |
| `node-express_postgres_k8s-pod_500m+500m` | node-express | postgres | durable | k8s-pod | 500m+500m | 360.3 | 60.41 | 152.80 | 0.475 | 0.317 | 2264.3 | 80.4 | 263.2 | 70.8% | 0 |
| `node-express_postgres_k8s-gke-sim_500m+500m` | node-express | postgres | durable | k8s-gke-sim | 500m+500m | 296.6 | 74.84 | 164.52 | 0.492 | 0.334 | 2785.6 | 97.5 | 265.8 | 72.6% | 0 |
| `java-spring_postgres_loopback_1000m` | java-spring | postgres | durable | loopback | 1000m | 242.0 | 94.97 | 196.32 | 0.747 | 0.230 | 4156.0 | 522.1 | 300.2 | 79.7% | 0 |
| `java-spring_mysql_loopback_1000m` | java-spring | mysql | durable | loopback | 1000m | 224.6 | 98.42 | 255.93 | 0.707 | 0.272 | 4464.9 | 530.6 | 1047.1 | 85.3% | 0 |
| `node-express-mongo_mongodb_loopback_1000m` | node-express-mongo | mongodb | durable | loopback | 1000m | 177.1 | 125.85 | 229.77 | 0.352 | 0.618 | 5673.7 | 138.3 | 543.1 | 75.5% | 0 |
| `go-stdlib-cgo_sqlite_loopback_500m` | go-stdlib-cgo | sqlite | durable | loopback | 500m | 37.8 | 421.28 | 2502.44 | 0.036 | 0.000 | 975.9 | 49.6 | 0.0 | 10.3% | 0 |
| `go-stdlib-cgo_sqlite_loopback_1000m` | go-stdlib-cgo | sqlite | durable | loopback | 1000m | 37.8 | 447.52 | 3009.76 | 0.036 | 0.000 | 978.2 | 60.2 | 0.0 | 11.8% | 0 |
| `go-stdlib_sqlite-batch_loopback_1000m` | go-stdlib | sqlite | batch | loopback | 1000m | 37.8 | 421.82 | 2747.03 | 0.038 | 0.000 | 1042.4 | 43.1 | 0.0 | 11.4% | 0 |
| `go-stdlib-cgo_sqlite-batch_loopback_1000m` | go-stdlib-cgo | sqlite | batch | loopback | 1000m | 37.8 | 424.28 | 2764.93 | 0.038 | 0.000 | 1023.5 | 64.4 | 0.0 | 11.4% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | durable | loopback | 500m | 37.7 | 447.12 | 2628.07 | 0.039 | 0.000 | 1059.6 | 29.3 | 0.0 | 10.0% | 0 |
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | durable | loopback | 1000m | 37.6 | 421.44 | 2884.52 | 0.038 | 0.000 | 1035.2 | 31.2 | 0.0 | 16.4% | 0 |
| `rust-poem-rusqlite_sqlite_loopback_1000m` | rust-poem-rusqlite | sqlite | durable | loopback | 1000m | 36.7 | 627.59 | 967.21 | 0.021 | 0.000 | 589.9 | 80.1 | 0.0 | 10.9% | 0 |
| `rust-poem_sqlite-batch_loopback_1000m` | rust-poem | sqlite | batch | loopback | 1000m | 36.7 | 636.21 | 815.90 | 0.029 | 0.000 | 814.9 | 38.5 | 0.0 | 10.5% | 0 |
| `rust-poem-rusqlite_sqlite_loopback_500m` | rust-poem-rusqlite | sqlite | durable | loopback | 500m | 36.6 | 628.85 | 988.15 | 0.024 | 0.000 | 670.7 | 62.2 | 0.0 | 10.1% | 0 |
| `rust-poem-rusqlite_sqlite-batch_loopback_1000m` | rust-poem-rusqlite | sqlite | batch | loopback | 1000m | 36.5 | 629.96 | 938.67 | 0.024 | 0.000 | 669.9 | 62.4 | 0.0 | 11.7% | 0 |
| `node-express_sqlite_loopback_1000m` | node-express | sqlite | durable | loopback | 1000m | 36.1 | 645.89 | 808.33 | 0.076 | 0.000 | 2160.6 | 77.9 | 0.0 | 12.5% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | durable | loopback | 500m | 35.9 | 636.64 | 1020.23 | 0.028 | 0.000 | 792.1 | 25.2 | 0.0 | 10.9% | 0 |
| `node-express_sqlite_loopback_500m` | node-express | sqlite | durable | loopback | 500m | 35.8 | 647.51 | 837.27 | 0.084 | 0.000 | 2419.1 | 74.2 | 0.0 | 13.1% | 0 |
| `node-nestjs_sqlite_loopback_1000m` | node-nestjs | sqlite | durable | loopback | 1000m | 35.3 | 647.16 | 999.61 | 0.094 | 0.000 | 2704.1 | 171.8 | 0.0 | 13.0% | 0 |
| `go-gin_sqlite_loopback_1000m` | go-gin | sqlite | durable | loopback | 1000m | 33.4 | 475.96 | 2701.10 | 0.044 | 0.000 | 1339.7 | 36.6 | 0.0 | 13.0% | 0 |
| `go-stdlib-cgo_sqlite-batch-full_loopback_1000m` | go-stdlib-cgo | sqlite | batch-full | loopback | 1000m | 32.9 | 452.98 | 3300.53 | 0.050 | 0.000 | 1546.2 | 58.6 | 0.0 | 13.8% | 0 |
| `go-stdlib_sqlite-batch-full_loopback_1000m` | go-stdlib | sqlite | batch-full | loopback | 1000m | 32.9 | 481.53 | 3177.76 | 0.051 | 0.000 | 1565.3 | 37.5 | 0.0 | 14.1% | 0 |
| `go-stdlib_sqlite-full_loopback_1000m` | go-stdlib | sqlite | full | loopback | 1000m | 32.8 | 485.64 | 3120.52 | 0.051 | 0.000 | 1582.8 | 27.3 | 0.0 | 15.4% | 0 |
| `go-stdlib-cgo_sqlite-full_loopback_1000m` | go-stdlib-cgo | sqlite | full | loopback | 1000m | 32.7 | 513.87 | 3240.43 | 0.051 | 0.000 | 1586.3 | 48.2 | 0.0 | 14.9% | 0 |
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | durable | loopback | 1000m | 32.3 | 717.92 | 950.16 | 0.032 | 0.000 | 1034.4 | 34.5 | 0.0 | 11.8% | 0 |
| `rust-poem-rusqlite_sqlite-full_loopback_1000m` | rust-poem-rusqlite | sqlite | full | loopback | 1000m | 31.7 | 721.52 | 1167.38 | 0.036 | 0.000 | 1141.4 | 44.2 | 0.0 | 13.2% | 0 |
| `rust-poem_sqlite-batch-full_loopback_1000m` | rust-poem | sqlite | batch-full | loopback | 1000m | 31.7 | 733.14 | 985.14 | 0.040 | 0.000 | 1294.1 | 34.3 | 0.0 | 13.1% | 0 |
| `rust-poem_sqlite-full_loopback_1000m` | rust-poem | sqlite | full | loopback | 1000m | 31.2 | 730.92 | 1195.53 | 0.040 | 0.000 | 1314.0 | 25.0 | 0.0 | 14.6% | 0 |
| `rust-poem-rusqlite_sqlite-batch-full_loopback_1000m` | rust-poem-rusqlite | sqlite | batch-full | loopback | 1000m | 29.2 | 792.30 | 1112.34 | 0.038 | 0.000 | 1347.8 | 55.8 | 0.0 | 14.7% | 0 |

## Scenario: `image_upload`

| Run | Stack | DB | Mode | Net | Pod Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Anon (MB) | DB Mem (MB) | VM CPU % | Errs |
|---|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `go-stdlib_postgres-async_loopback_1000m` | go-stdlib | postgres | async | loopback | 1000m | 466.5 | 5.77 | 34.41 | 0.350 | 0.066 | 909.5 | 8.8 | 202.9 | 43.9% | 0 |
| `node-express_postgres-async_loopback_1000m` | node-express | postgres | async | loopback | 1000m | 290.4 | 11.70 | 47.92 | 0.403 | 0.053 | 1598.2 | 192.0 | 217.6 | 48.1% | 0 |
| `go-stdlib_postgres_k8s-gke-sim_500m+500m` | go-stdlib | postgres | durable | k8s-gke-sim | 500m+500m | 273.7 | 12.77 | 362.56 | 0.244 | 0.107 | 1280.5 | 9.9 | 206.5 | 45.0% | 0 |
| `rust-poem_mysql-async_loopback_1000m` | rust-poem | mysql | async | loopback | 1000m | 268.1 | 12.99 | 230.14 | 0.397 | 0.089 | 1814.3 | 5.8 | 943.9 | 41.8% | 0 |
| `go-gin_sqlite_loopback_1000m` | go-gin | sqlite | durable | loopback | 1000m | 264.1 | 13.81 | 204.51 | 0.418 | 0.000 | 1646.3 | 17.5 | 0.0 | 46.5% | 0 |
| `go-stdlib-cgo_sqlite_loopback_500m` | go-stdlib-cgo | sqlite | durable | loopback | 500m | 264.1 | 9.54 | 136.84 | 0.245 | 0.000 | 941.0 | 50.2 | 0.0 | 35.6% | 0 |
| `node-express_postgres_loopback_1000m` | node-express | postgres | durable | loopback | 1000m | 253.1 | 15.35 | 398.36 | 0.387 | 0.086 | 1902.4 | 168.9 | 215.2 | 50.6% | 0 |
| `go-stdlib_mysql_loopback_1000m` | go-stdlib | mysql | durable | loopback | 1000m | 250.6 | 11.77 | 188.41 | 0.195 | 0.110 | 1259.1 | 9.2 | 885.0 | 39.2% | 0 |
| `go-stdlib_postgres_k8s-pod_500m+500m` | go-stdlib | postgres | durable | k8s-pod | 500m+500m | 250.2 | 12.35 | 444.45 | 0.221 | 0.086 | 1260.7 | 9.4 | 196.9 | 43.4% | 0 |
| `rust-poem_postgres-async_loopback_1000m` | rust-poem | postgres | async | loopback | 1000m | 249.7 | 12.59 | 417.67 | 0.356 | 0.057 | 1688.2 | 6.1 | 382.6 | 43.0% | 0 |
| `node-express_mysql-async_loopback_1000m` | node-express | mysql | async | loopback | 1000m | 249.5 | 11.02 | 783.13 | 0.371 | 0.066 | 1808.7 | 197.8 | 865.0 | 40.6% | 0 |
| `go-stdlib_mysql-async_loopback_1000m` | go-stdlib | mysql | async | loopback | 1000m | 245.6 | 6.64 | 355.92 | 0.186 | 0.066 | 1043.4 | 8.7 | 855.0 | 33.0% | 0 |
| `go-stdlib_postgres_loopback_1000m` | go-stdlib | postgres | durable | loopback | 1000m | 242.1 | 10.52 | 333.89 | 0.191 | 0.081 | 1161.0 | 9.2 | 203.9 | 37.7% | 0 |
| `rust-poem-rusqlite_sqlite_loopback_1000m` | rust-poem-rusqlite | sqlite | durable | loopback | 1000m | 239.4 | 12.56 | 621.49 | 0.366 | 0.000 | 1568.9 | 92.4 | 0.0 | 42.1% | 0 |
| `node-express_sqlite_loopback_1000m` | node-express | sqlite | durable | loopback | 1000m | 239.2 | 10.74 | 509.54 | 0.447 | 0.000 | 1890.7 | 110.9 | 0.0 | 39.3% | 0 |
| `rust-poem_postgres-async_k8s-gke-sim_500m+500m` | rust-poem | postgres | async | k8s-gke-sim | 500m+500m | 229.7 | 13.19 | 103.69 | 0.338 | 0.075 | 1842.9 | 8.3 | 374.9 | 39.5% | 0 |
| `rust-poem_postgres_loopback_1000m` | rust-poem | postgres | durable | loopback | 1000m | 226.2 | 16.81 | 354.97 | 0.332 | 0.098 | 1954.6 | 14.8 | 383.3 | 47.7% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | durable | loopback | 500m | 220.6 | 12.91 | 456.04 | 0.232 | 0.000 | 1067.5 | 30.2 | 0.0 | 35.7% | 0 |
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | durable | loopback | 1000m | 218.5 | 11.26 | 477.43 | 0.239 | 0.000 | 1116.7 | 31.3 | 0.0 | 35.0% | 0 |
| `go-stdlib_mysql_k8s-pod_500m+500m` | go-stdlib | mysql | durable | k8s-pod | 500m+500m | 216.3 | 13.01 | 300.02 | 0.183 | 0.108 | 1344.7 | 9.4 | 883.8 | 37.2% | 0 |
| `rust-poem_postgres_k8s-pod_500m+500m` | rust-poem | postgres | durable | k8s-pod | 500m+500m | 214.8 | 20.79 | 308.70 | 0.319 | 0.088 | 1987.4 | 8.7 | 380.9 | 50.1% | 0 |
| `go-stdlib-cgo_sqlite_loopback_1000m` | go-stdlib-cgo | sqlite | durable | loopback | 1000m | 214.6 | 9.62 | 610.21 | 0.208 | 0.000 | 994.8 | 60.7 | 0.0 | 31.8% | 0 |
| `rust-poem_mysql_loopback_1000m` | rust-poem | mysql | durable | loopback | 1000m | 208.5 | 17.77 | 707.16 | 0.316 | 0.130 | 2204.8 | 6.3 | 1012.6 | 46.9% | 0 |
| `node-nestjs_sqlite_loopback_1000m` | node-nestjs | sqlite | durable | loopback | 1000m | 208.3 | 21.91 | 532.02 | 0.328 | 0.000 | 1613.1 | 180.9 | 0.0 | 38.9% | 0 |
| `rust-poem_postgres_k8s-gke-sim_500m+500m` | rust-poem | postgres | durable | k8s-gke-sim | 500m+500m | 207.1 | 21.69 | 325.43 | 0.323 | 0.121 | 2214.5 | 13.1 | 386.5 | 49.7% | 0 |
| `go-gin_postgres_loopback_1000m` | go-gin | postgres | durable | loopback | 1000m | 205.4 | 14.68 | 498.29 | 0.262 | 0.082 | 1716.7 | 9.3 | 221.4 | 43.2% | 0 |
| `rust-poem-rusqlite_sqlite_loopback_500m` | rust-poem-rusqlite | sqlite | durable | loopback | 500m | 205.2 | 20.18 | 294.51 | 0.345 | 0.000 | 1723.2 | 65.7 | 0.0 | 40.3% | 0 |
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | durable | loopback | 1000m | 200.5 | 22.21 | 845.13 | 0.346 | 0.000 | 1791.2 | 35.1 | 0.0 | 40.5% | 0 |
| `java-spring_postgres_loopback_1000m` | java-spring | postgres | durable | loopback | 1000m | 198.3 | 17.66 | 318.95 | 0.579 | 0.086 | 3412.9 | 526.2 | 303.1 | 60.6% | 0 |
| `node-express_mysql_loopback_1000m` | node-express | mysql | durable | loopback | 1000m | 197.7 | 17.44 | 969.43 | 0.381 | 0.101 | 2488.1 | 175.8 | 1034.0 | 48.0% | 0 |
| `go-stdlib_mysql_k8s-gke-sim_500m+500m` | go-stdlib | mysql | durable | k8s-gke-sim | 500m+500m | 197.0 | 13.22 | 1282.10 | 0.163 | 0.097 | 1382.9 | 9.8 | 803.7 | 37.1% | 0 |
| `node-nestjs_postgres_loopback_1000m` | node-nestjs | postgres | durable | loopback | 1000m | 194.7 | 23.27 | 262.48 | 0.583 | 0.110 | 3647.0 | 248.1 | 209.5 | 58.8% | 0 |
| `node-express_sqlite_loopback_500m` | node-express | sqlite | durable | loopback | 500m | 193.7 | 16.35 | 93.18 | 0.370 | 0.000 | 1975.2 | 97.9 | 0.0 | 34.2% | 0 |
| `java-spring_mysql_loopback_1000m` | java-spring | mysql | durable | loopback | 1000m | 192.7 | 24.81 | 118.18 | 0.785 | 0.140 | 4800.8 | 533.0 | 1012.0 | 71.6% | 0 |
| `rust-poem_mysql_k8s-gke-sim_500m+500m` | rust-poem | mysql | durable | k8s-gke-sim | 500m+500m | 192.7 | 21.99 | 392.51 | 0.297 | 0.130 | 2291.7 | 17.6 | 980.5 | 49.3% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | durable | loopback | 500m | 178.9 | 22.45 | 954.58 | 0.305 | 0.000 | 1762.1 | 25.9 | 0.0 | 32.6% | 0 |
| `go-gin_mysql_loopback_1000m` | go-gin | mysql | durable | loopback | 1000m | 178.2 | 15.44 | 503.93 | 0.227 | 0.092 | 1830.6 | 11.3 | 822.9 | 38.5% | 0 |
| `node-nestjs_mysql_loopback_1000m` | node-nestjs | mysql | durable | loopback | 1000m | 173.9 | 22.89 | 801.39 | 0.474 | 0.115 | 3492.6 | 254.2 | 994.9 | 55.1% | 0 |
| `node-express_postgres_k8s-gke-sim_500m+500m` | node-express | postgres | durable | k8s-gke-sim | 500m+500m | 171.2 | 28.00 | 132.00 | 0.443 | 0.088 | 3105.4 | 111.1 | 213.1 | 47.8% | 0 |
| `rust-poem_mysql_k8s-pod_500m+500m` | rust-poem | mysql | durable | k8s-pod | 500m+500m | 165.4 | 21.21 | 1222.00 | 0.256 | 0.110 | 2260.9 | 7.3 | 962.8 | 44.9% | 0 |
| `go-stdlib_sqlite-full_loopback_1000m` | go-stdlib | sqlite | full | loopback | 1000m | 152.1 | 31.53 | 524.25 | 0.210 | 0.000 | 1420.0 | 27.4 | 0.0 | 27.9% | 0 |
| `rust-poem_sqlite-full_loopback_1000m` | rust-poem | sqlite | full | loopback | 1000m | 143.4 | 42.30 | 322.57 | 0.318 | 0.000 | 2217.2 | 30.5 | 0.0 | 38.8% | 0 |
| `node-express_postgres_k8s-pod_500m+500m` | node-express | postgres | durable | k8s-pod | 500m+500m | 135.6 | 23.97 | 948.64 | 0.318 | 0.063 | 2883.4 | 99.2 | 217.0 | 39.5% | 0 |
| `go-stdlib-cgo_sqlite-full_loopback_1000m` | go-stdlib-cgo | sqlite | full | loopback | 1000m | 134.7 | 31.45 | 547.21 | 0.187 | 0.000 | 1410.7 | 49.0 | 0.0 | 27.5% | 0 |
| `node-express-mongo_mongodb_loopback_1000m` | node-express-mongo | mongodb | durable | loopback | 1000m | 134.7 | 49.10 | 229.28 | 0.463 | 0.498 | 7128.2 | 165.8 | 702.5 | 69.4% | 0 |
| `rust-poem-rusqlite_sqlite-full_loopback_1000m` | rust-poem-rusqlite | sqlite | full | loopback | 1000m | 130.1 | 35.34 | 2035.54 | 0.275 | 0.000 | 2157.9 | 50.9 | 0.0 | 37.1% | 0 |
