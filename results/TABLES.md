# ManyBench Aggregated Results


## Scenario: `mixed_workload`

| Run | Stack | DB | Mode | Net | Pod Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Anon (MB) | DB Mem (MB) | VM CPU % | Errs |
|---|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `rust-poem-rusqlite_sqlite-batch-full_loopback_1000m` | rust-poem-rusqlite | sqlite | batch-full | loopback | 1000m | 960.3 | 24.87 | 169.51 | 0.983 | 0.000 | 1044.4 | 55.1 | 0.0 | 70.4% | 0 |
| `rust-poem-rusqlite_sqlite-batch_loopback_1000m` | rust-poem-rusqlite | sqlite | batch | loopback | 1000m | 955.0 | 21.06 | 204.78 | 0.994 | 0.000 | 1048.6 | 62.3 | 0.0 | 64.6% | 0 |
| `go-stdlib-cgo_sqlite-batch-full_loopback_1000m` | go-stdlib-cgo | sqlite | batch-full | loopback | 1000m | 917.1 | 22.12 | 207.16 | 0.990 | 0.000 | 1087.1 | 59.0 | 0.0 | 71.7% | 0 |
| `go-stdlib-cgo_sqlite-batch_loopback_1000m` | go-stdlib-cgo | sqlite | batch | loopback | 1000m | 878.4 | 16.31 | 241.38 | 0.987 | 0.000 | 1138.6 | 62.5 | 0.0 | 64.6% | 0 |
| `go-stdlib-cgo_sqlite_loopback_1000m` | go-stdlib-cgo | sqlite | durable | loopback | 1000m | 856.5 | 14.40 | 272.63 | 0.994 | 0.000 | 1167.7 | 60.4 | 0.0 | 64.9% | 0 |
| `node-express_sqlite_loopback_1000m` | node-express | sqlite | durable | loopback | 1000m | 846.9 | 19.98 | 173.54 | 0.895 | 0.000 | 1065.9 | 67.7 | 0.0 | 60.4% | 0 |
| `rust-poem-rusqlite_sqlite_loopback_1000m` | rust-poem-rusqlite | sqlite | durable | loopback | 1000m | 833.0 | 22.00 | 220.28 | 0.986 | 0.000 | 1198.1 | 79.5 | 0.0 | 63.6% | 0 |
| `node-nestjs_sqlite_loopback_1000m` | node-nestjs | sqlite | durable | loopback | 1000m | 815.8 | 22.15 | 168.77 | 0.899 | 0.000 | 1110.3 | 92.7 | 0.0 | 59.2% | 0 |
| `rust-poem_sqlite-batch-full_loopback_1000m` | rust-poem | sqlite | batch-full | loopback | 1000m | 805.7 | 27.27 | 215.13 | 0.991 | 0.000 | 1240.9 | 25.9 | 0.0 | 68.9% | 0 |
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | durable | loopback | 1000m | 756.2 | 31.87 | 204.56 | 0.976 | 0.000 | 1333.9 | 27.6 | 0.0 | 63.5% | 0 |
| `rust-poem_postgres_loopback_1000m` | rust-poem | postgres | durable | loopback | 1000m | 687.8 | 12.38 | 590.87 | 0.101 | 0.898 | 1461.6 | 6.9 | 371.5 | 69.2% | 0 |
| `rust-poem_sqlite-batch_loopback_1000m` | rust-poem | sqlite | batch | loopback | 1000m | 678.2 | 35.27 | 254.66 | 0.994 | 0.000 | 1476.8 | 27.0 | 0.0 | 64.0% | 0 |
| `rust-poem-rusqlite_sqlite-full_loopback_1000m` | rust-poem-rusqlite | sqlite | full | loopback | 1000m | 674.4 | 2.07 | 245.77 | 0.765 | 0.000 | 1156.8 | 44.2 | 0.0 | 67.4% | 0 |
| `go-stdlib-cgo_sqlite-full_loopback_1000m` | go-stdlib-cgo | sqlite | full | loopback | 1000m | 654.1 | 1.95 | 567.03 | 0.860 | 0.000 | 1323.1 | 48.0 | 0.0 | 73.0% | 0 |
| `rust-poem_postgres-async_loopback_1000m` | rust-poem | postgres | async | loopback | 1000m | 618.4 | 8.00 | 1046.22 | 0.095 | 0.904 | 1634.8 | 5.1 | 376.0 | 65.8% | 0 |
| `go-gin_postgres_loopback_1000m` | go-gin | postgres | durable | loopback | 1000m | 616.7 | 19.05 | 584.58 | 0.174 | 0.822 | 1636.3 | 11.2 | 188.0 | 69.4% | 0 |
| `go-stdlib_postgres-async_loopback_1000m` | go-stdlib | postgres | async | loopback | 1000m | 616.0 | 9.04 | 983.41 | 0.159 | 0.838 | 1632.6 | 9.6 | 273.9 | 65.3% | 0 |
| `go-stdlib_postgres_loopback_1000m` | go-stdlib | postgres | durable | loopback | 1000m | 608.8 | 17.09 | 688.92 | 0.154 | 0.838 | 1659.3 | 9.1 | 181.2 | 68.3% | 0 |
| `rust-poem_sqlite-full_loopback_1000m` | rust-poem | sqlite | full | loopback | 1000m | 589.6 | 4.51 | 270.73 | 0.873 | 0.000 | 1514.7 | 24.8 | 0.0 | 70.9% | 0 |
| `node-express_postgres_loopback_1000m` | node-express | postgres | durable | loopback | 1000m | 589.5 | 22.25 | 684.37 | 0.248 | 0.752 | 1709.1 | 135.8 | 288.9 | 68.7% | 0 |
| `go-stdlib_postgres-tls_loopback-tls_1000m` | go-stdlib | postgres | tls | loopback-tls | 1000m | 567.5 | 19.60 | 740.92 | 0.154 | 0.840 | 1772.6 | 11.8 | 233.5 | 68.5% | 0 |
| `node-express_postgres-async_loopback_1000m` | node-express | postgres | async | loopback | 1000m | 553.9 | 12.98 | 1017.63 | 0.238 | 0.760 | 1825.4 | 91.1 | 285.4 | 64.5% | 0 |
| `go-gin_sqlite_loopback_1000m` | go-gin | sqlite | durable | loopback | 1000m | 534.0 | 24.73 | 440.73 | 0.985 | 0.000 | 1875.9 | 31.9 | 0.0 | 62.3% | 0 |
| `node-express_sqlite_loopback_500m` | node-express | sqlite | durable | loopback | 500m | 504.4 | 55.72 | 273.93 | 0.489 | 0.000 | 976.0 | 46.0 | 0.0 | 36.4% | 0 |
| `node-nestjs_postgres_loopback_1000m` | node-nestjs | postgres | durable | loopback | 1000m | 473.6 | 41.93 | 727.22 | 0.310 | 0.690 | 2125.2 | 186.1 | 278.1 | 66.8% | 0 |
| `java-spring_postgres_loopback_1000m` | java-spring | postgres | durable | loopback | 1000m | 472.1 | 26.41 | 834.54 | 0.360 | 0.636 | 2137.5 | 491.8 | 330.0 | 66.0% | 0 |
| `rust-poem-rusqlite_sqlite_loopback_500m` | rust-poem-rusqlite | sqlite | durable | loopback | 500m | 471.9 | 74.14 | 391.38 | 0.499 | 0.000 | 1065.1 | 62.1 | 0.0 | 36.8% | 0 |
| `go-stdlib_sqlite-batch_loopback_1000m` | go-stdlib | sqlite | batch | loopback | 1000m | 470.1 | 24.98 | 550.91 | 0.984 | 0.000 | 2126.9 | 37.0 | 0.0 | 60.5% | 0 |
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | durable | loopback | 1000m | 469.6 | 31.33 | 598.51 | 0.988 | 0.000 | 2131.7 | 12.7 | 0.0 | 61.6% | 0 |
| `go-stdlib_sqlite-batch-full_loopback_1000m` | go-stdlib | sqlite | batch-full | loopback | 1000m | 449.5 | 33.75 | 610.16 | 0.991 | 0.000 | 2224.2 | 33.5 | 0.0 | 65.8% | 0 |
| `go-stdlib_sqlite-full_loopback_1000m` | go-stdlib | sqlite | full | loopback | 1000m | 441.0 | 30.57 | 590.85 | 0.964 | 0.000 | 2208.1 | 27.2 | 0.0 | 72.3% | 0 |
| `go-stdlib-cgo_sqlite_loopback_500m` | go-stdlib-cgo | sqlite | durable | loopback | 500m | 432.3 | 22.49 | 502.66 | 0.495 | 0.000 | 1157.5 | 49.7 | 0.0 | 36.3% | 0 |
| `rust-poem_postgres_k8s-pod_500m+500m` | rust-poem | postgres | durable | k8s-pod | 500m+500m | 372.1 | 35.66 | 993.14 | 0.058 | 0.501 | 1522.7 | 6.2 | 362.3 | 44.7% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | durable | loopback | 500m | 371.8 | 85.22 | 403.70 | 0.499 | 0.000 | 1352.7 | 21.9 | 0.0 | 34.9% | 0 |
| `node-express_postgres_k8s-pod_500m+500m` | node-express | postgres | durable | k8s-pod | 500m+500m | 367.3 | 47.85 | 902.29 | 0.199 | 0.492 | 1927.0 | 71.6 | 289.3 | 51.8% | 0 |
| `go-stdlib_postgres_k8s-pod_500m+500m` | go-stdlib | postgres | durable | k8s-pod | 500m+500m | 360.3 | 39.84 | 935.64 | 0.102 | 0.492 | 1696.3 | 9.3 | 276.1 | 46.0% | 0 |
| `go-stdlib_postgres_k8s-gke-sim_500m+500m` | go-stdlib | postgres | durable | k8s-gke-sim | 500m+500m | 351.0 | 59.90 | 940.79 | 0.103 | 0.501 | 1744.1 | 11.9 | 286.6 | 46.7% | 0 |
| `node-express_postgres_k8s-gke-sim_500m+500m` | node-express | postgres | durable | k8s-gke-sim | 500m+500m | 350.4 | 64.45 | 927.36 | 0.191 | 0.491 | 2005.0 | 70.5 | 293.9 | 50.5% | 0 |
| `rust-poem_postgres_k8s-gke-sim_500m+500m` | rust-poem | postgres | durable | k8s-gke-sim | 500m+500m | 338.5 | 18.56 | 1207.26 | 0.054 | 0.501 | 1659.2 | 8.0 | 388.2 | 44.4% | 0 |
| `rust-poem_mysql-async_loopback_1000m` | rust-poem | mysql | async | loopback | 1000m | 322.9 | 13.80 | 2248.44 | 0.058 | 0.951 | 3146.3 | 4.5 | 715.1 | 65.2% | 0 |
| `rust-poem_mysql_loopback_1000m` | rust-poem | mysql | durable | loopback | 1000m | 315.8 | 22.57 | 1717.89 | 0.055 | 0.931 | 3200.2 | 7.8 | 944.5 | 68.3% | 0 |
| `go-stdlib_mysql-async_loopback_1000m` | go-stdlib | mysql | async | loopback | 1000m | 312.4 | 18.18 | 2044.63 | 0.082 | 0.901 | 3197.5 | 8.1 | 710.4 | 66.1% | 0 |
| `go-stdlib_mysql_loopback_1000m` | go-stdlib | mysql | durable | loopback | 1000m | 303.1 | 34.02 | 1856.69 | 0.085 | 0.915 | 3319.8 | 8.1 | 696.7 | 66.9% | 0 |
| `rust-poem_postgres-async_k8s-gke-sim_500m+500m` | rust-poem | postgres | async | k8s-gke-sim | 500m+500m | 296.1 | 13.96 | 1719.12 | 0.058 | 0.501 | 1922.0 | 8.0 | 354.3 | 42.5% | 0 |
| `go-gin_mysql_loopback_1000m` | go-gin | mysql | durable | loopback | 1000m | 289.8 | 29.52 | 2000.39 | 0.087 | 0.908 | 3469.9 | 8.6 | 851.8 | 68.4% | 0 |
| `node-express_mysql-async_loopback_1000m` | node-express | mysql | async | loopback | 1000m | 282.6 | 21.61 | 1963.20 | 0.162 | 0.838 | 3564.1 | 98.0 | 749.0 | 66.2% | 0 |
| `node-express_mysql_loopback_1000m` | node-express | mysql | durable | loopback | 1000m | 281.1 | 35.99 | 1908.49 | 0.162 | 0.836 | 3582.2 | 96.9 | 722.2 | 69.5% | 0 |
| `node-nestjs_mysql_loopback_1000m` | node-nestjs | mysql | durable | loopback | 1000m | 256.8 | 43.01 | 2090.93 | 0.193 | 0.804 | 3912.7 | 120.5 | 662.3 | 69.7% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | durable | loopback | 500m | 248.1 | 76.67 | 931.75 | 0.498 | 0.000 | 2019.9 | 29.1 | 0.0 | 34.7% | 0 |
| `java-spring_mysql_loopback_1000m` | java-spring | mysql | durable | loopback | 1000m | 232.8 | 42.43 | 2298.60 | 0.318 | 0.679 | 4327.9 | 492.5 | 956.4 | 69.2% | 0 |
| `go-stdlib_mysql_k8s-gke-sim_500m+500m` | go-stdlib | mysql | durable | k8s-gke-sim | 500m+500m | 169.1 | 80.82 | 2808.46 | 0.053 | 0.500 | 3311.8 | 8.7 | 575.2 | 44.2% | 0 |
| `go-stdlib_mysql_k8s-pod_500m+500m` | go-stdlib | mysql | durable | k8s-pod | 500m+500m | 166.4 | 81.39 | 2978.05 | 0.049 | 0.517 | 3447.6 | 7.9 | 609.1 | 41.7% | 0 |
| `rust-poem_mysql_k8s-pod_500m+500m` | rust-poem | mysql | durable | k8s-pod | 500m+500m | 165.3 | 62.83 | 3030.17 | 0.033 | 0.504 | 3326.6 | 5.2 | 665.9 | 42.1% | 0 |
| `rust-poem_mysql_k8s-gke-sim_500m+500m` | rust-poem | mysql | durable | k8s-gke-sim | 500m+500m | 154.0 | 81.54 | 3381.50 | 0.028 | 0.502 | 3551.5 | 8.8 | 867.6 | 42.4% | 0 |
| `node-express-mongo_mongodb_loopback_1000m` | node-express-mongo | mongodb | durable | loopback | 1000m | 123.3 | 98.42 | 1397.27 | 0.194 | 0.805 | 8235.2 | 205.7 | 485.7 | 63.0% | 0 |

## Scenario: `crud_read`

| Run | Stack | DB | Mode | Net | Pod Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Anon (MB) | DB Mem (MB) | VM CPU % | Errs |
|---|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `rust-poem-rusqlite_sqlite_loopback_1000m` | rust-poem-rusqlite | sqlite | durable | loopback | 1000m | 15586.2 | 1.81 | 6.09 | 0.649 | 0.000 | 42.3 | 3.8 | 0.0 | 91.0% | 0 |
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | durable | loopback | 1000m | 13004.6 | 2.21 | 6.53 | 0.688 | 0.000 | 54.0 | 3.6 | 0.0 | 89.3% | 0 |
| `go-stdlib-cgo_sqlite_loopback_1000m` | go-stdlib-cgo | sqlite | durable | loopback | 1000m | 11235.6 | 2.10 | 15.12 | 0.762 | 0.000 | 69.1 | 8.1 | 0.0 | 90.0% | 0 |
| `rust-poem-rusqlite_sqlite_loopback_500m` | rust-poem-rusqlite | sqlite | durable | loopback | 500m | 10681.4 | 2.07 | 31.88 | 0.490 | 0.000 | 46.5 | 3.7 | 0.0 | 70.3% | 0 |
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | durable | loopback | 1000m | 9922.2 | 2.68 | 12.05 | 0.843 | 0.000 | 86.6 | 9.5 | 0.0 | 90.1% | 0 |
| `go-gin_sqlite_loopback_1000m` | go-gin | sqlite | durable | loopback | 1000m | 9813.9 | 2.71 | 11.56 | 0.860 | 0.000 | 88.6 | 9.7 | 0.0 | 90.6% | 0 |
| `go-stdlib-cgo_sqlite_loopback_500m` | go-stdlib-cgo | sqlite | durable | loopback | 500m | 7245.4 | 2.31 | 39.51 | 0.490 | 0.000 | 68.8 | 8.4 | 0.0 | 62.2% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | durable | loopback | 500m | 6896.6 | 2.94 | 30.77 | 0.492 | 0.000 | 72.3 | 3.7 | 0.0 | 62.8% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | durable | loopback | 500m | 5726.6 | 2.77 | 50.32 | 0.487 | 0.000 | 87.5 | 9.2 | 0.0 | 54.6% | 0 |
| `rust-poem_mysql_loopback_1000m` | rust-poem | mysql | durable | loopback | 1000m | 5203.8 | 5.18 | 19.92 | 0.367 | 0.522 | 181.9 | 3.1 | 322.4 | 89.9% | 0 |
| `rust-poem_postgres_loopback_1000m` | rust-poem | postgres | durable | loopback | 1000m | 4501.9 | 5.62 | 26.97 | 0.328 | 0.630 | 215.6 | 3.3 | 253.0 | 92.4% | 0 |
| `go-stdlib_mysql_loopback_1000m` | go-stdlib | mysql | durable | loopback | 1000m | 4477.0 | 6.13 | 23.69 | 0.484 | 0.483 | 221.3 | 7.8 | 330.9 | 86.4% | 0 |
| `node-express_sqlite_loopback_1000m` | node-express | sqlite | durable | loopback | 1000m | 4422.4 | 6.55 | 15.01 | 0.733 | 0.000 | 171.8 | 41.4 | 0.0 | 72.2% | 0 |
| `node-nestjs_sqlite_loopback_1000m` | node-nestjs | sqlite | durable | loopback | 1000m | 4387.4 | 6.62 | 14.69 | 0.692 | 0.000 | 169.6 | 57.7 | 0.0 | 69.8% | 0 |
| `go-gin_mysql_loopback_1000m` | go-gin | mysql | durable | loopback | 1000m | 4299.5 | 6.44 | 24.23 | 0.494 | 0.484 | 231.4 | 7.9 | 320.5 | 86.6% | 0 |
| `go-stdlib_postgres_loopback_1000m` | go-stdlib | postgres | durable | loopback | 1000m | 4059.3 | 6.59 | 27.34 | 0.502 | 0.460 | 245.5 | 8.1 | 208.4 | 85.2% | 0 |
| `go-stdlib_mysql_k8s-pod_500m+500m` | go-stdlib | mysql | durable | k8s-pod | 500m+500m | 4009.9 | 6.93 | 24.99 | 0.478 | 0.475 | 237.7 | 8.2 | 338.6 | 86.6% | 0 |
| `go-gin_postgres_loopback_1000m` | go-gin | postgres | durable | loopback | 1000m | 3971.6 | 6.67 | 27.64 | 0.519 | 0.461 | 251.6 | 9.1 | 221.6 | 86.2% | 0 |
| `go-stdlib_postgres_k8s-pod_500m+500m` | go-stdlib | postgres | durable | k8s-pod | 500m+500m | 3652.0 | 7.11 | 33.45 | 0.483 | 0.418 | 253.5 | 8.0 | 219.0 | 83.4% | 0 |
| `rust-poem_mysql_k8s-pod_500m+500m` | rust-poem | mysql | durable | k8s-pod | 500m+500m | 3611.6 | 7.52 | 29.35 | 0.332 | 0.492 | 228.0 | 3.9 | 339.9 | 83.0% | 0 |
| `go-stdlib_postgres-tls_loopback-tls_1000m` | go-stdlib | postgres | tls | loopback-tls | 1000m | 3447.5 | 7.60 | 32.64 | 0.471 | 0.518 | 291.8 | 9.4 | 210.9 | 83.3% | 0 |
| `rust-poem_mysql_k8s-gke-sim_500m+500m` | rust-poem | mysql | durable | k8s-gke-sim | 500m+500m | 3435.8 | 7.22 | 38.75 | 0.299 | 0.463 | 240.1 | 5.1 | 325.5 | 76.5% | 0 |
| `go-stdlib_mysql_k8s-gke-sim_500m+500m` | go-stdlib | mysql | durable | k8s-gke-sim | 500m+500m | 3300.2 | 8.01 | 33.87 | 0.442 | 0.480 | 290.4 | 8.4 | 339.9 | 82.9% | 0 |
| `go-stdlib_postgres_k8s-gke-sim_500m+500m` | go-stdlib | postgres | durable | k8s-gke-sim | 500m+500m | 2930.8 | 8.56 | 44.55 | 0.432 | 0.497 | 327.2 | 9.3 | 203.0 | 81.4% | 0 |
| `rust-poem_postgres_k8s-pod_500m+500m` | rust-poem | postgres | durable | k8s-pod | 500m+500m | 2813.6 | 8.48 | 39.37 | 0.266 | 0.500 | 272.3 | 4.0 | 260.0 | 75.4% | 0 |
| `node-express_postgres_loopback_1000m` | node-express | postgres | durable | loopback | 1000m | 2771.5 | 10.54 | 28.95 | 0.681 | 0.294 | 356.9 | 74.5 | 221.6 | 77.3% | 0 |
| `node-express_sqlite_loopback_500m` | node-express | sqlite | durable | loopback | 500m | 2718.5 | 6.74 | 44.93 | 0.501 | 0.000 | 184.4 | 48.4 | 0.0 | 47.6% | 0 |
| `node-express_mysql_loopback_1000m` | node-express | mysql | durable | loopback | 1000m | 2542.6 | 11.16 | 36.42 | 0.696 | 0.273 | 381.2 | 123.0 | 337.4 | 72.4% | 0 |
| `rust-poem_postgres_k8s-gke-sim_500m+500m` | rust-poem | postgres | durable | k8s-gke-sim | 500m+500m | 2451.8 | 8.20 | 55.05 | 0.224 | 0.494 | 302.0 | 5.0 | 270.2 | 70.2% | 0 |
| `node-nestjs_mysql_loopback_1000m` | node-nestjs | mysql | durable | loopback | 1000m | 1909.9 | 15.03 | 44.27 | 0.771 | 0.203 | 520.4 | 151.6 | 330.2 | 72.5% | 0 |
| `node-express_postgres_k8s-pod_500m+500m` | node-express | postgres | durable | k8s-pod | 500m+500m | 1696.5 | 12.01 | 67.10 | 0.490 | 0.206 | 420.1 | 48.5 | 227.6 | 60.0% | 0 |
| `node-express_postgres_k8s-gke-sim_500m+500m` | node-express | postgres | durable | k8s-gke-sim | 500m+500m | 1481.6 | 14.93 | 72.76 | 0.472 | 0.231 | 504.4 | 52.2 | 232.2 | 60.4% | 0 |
| `java-spring_postgres_loopback_1000m` | java-spring | postgres | durable | loopback | 1000m | 1445.8 | 14.64 | 76.17 | 0.805 | 0.195 | 701.8 | 442.6 | 267.7 | 72.4% | 0 |
| `node-nestjs_postgres_loopback_1000m` | node-nestjs | postgres | durable | loopback | 1000m | 1368.5 | 18.96 | 68.19 | 0.637 | 0.349 | 730.9 | 152.6 | 217.9 | 69.9% | 0 |
| `java-spring_mysql_loopback_1000m` | java-spring | mysql | durable | loopback | 1000m | 1287.2 | 16.56 | 82.13 | 0.862 | 0.139 | 789.1 | 448.4 | 334.6 | 70.0% | 0 |
| `node-express-mongo_mongodb_loopback_1000m` | node-express-mongo | mongodb | durable | loopback | 1000m | 958.0 | 22.92 | 90.16 | 0.508 | 0.487 | 1077.8 | 135.4 | 247.8 | 66.3% | 0 |

## Scenario: `fts_search`

| Run | Stack | DB | Mode | Net | Pod Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Anon (MB) | DB Mem (MB) | VM CPU % | Errs |
|---|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `rust-poem_postgres_loopback_1000m` | rust-poem | postgres | durable | loopback | 1000m | 1408.9 | 10.76 | 71.14 | 0.213 | 0.749 | 713.4 | 3.4 | 287.8 | 69.6% | 0 |
| `rust-poem-rusqlite_sqlite_loopback_1000m` | rust-poem-rusqlite | sqlite | durable | loopback | 1000m | 1401.7 | 12.19 | 47.91 | 0.980 | 0.000 | 710.0 | 7.1 | 0.0 | 67.2% | 0 |
| `go-stdlib-cgo_sqlite_loopback_1000m` | go-stdlib-cgo | sqlite | durable | loopback | 1000m | 1374.3 | 9.72 | 122.62 | 0.959 | 0.000 | 730.4 | 10.2 | 0.0 | 67.6% | 0 |
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | durable | loopback | 1000m | 1294.2 | 14.95 | 35.55 | 0.985 | 0.000 | 769.6 | 4.2 | 0.0 | 67.7% | 0 |
| `go-stdlib_postgres_loopback_1000m` | go-stdlib | postgres | durable | loopback | 1000m | 1286.0 | 12.85 | 65.16 | 0.344 | 0.637 | 791.0 | 8.2 | 172.2 | 72.9% | 0 |
| `go-gin_postgres_loopback_1000m` | go-gin | postgres | durable | loopback | 1000m | 1239.3 | 13.31 | 64.12 | 0.368 | 0.595 | 810.4 | 9.1 | 209.7 | 70.8% | 0 |
| `go-stdlib_postgres-tls_loopback-tls_1000m` | go-stdlib | postgres | tls | loopback-tls | 1000m | 1192.4 | 13.50 | 66.65 | 0.341 | 0.645 | 853.8 | 8.9 | 181.3 | 71.8% | 0 |
| `node-express_sqlite_loopback_1000m` | node-express | sqlite | durable | loopback | 1000m | 1144.1 | 20.26 | 40.58 | 0.898 | 0.000 | 811.7 | 41.6 | 0.0 | 61.9% | 0 |
| `node-nestjs_sqlite_loopback_1000m` | node-nestjs | sqlite | durable | loopback | 1000m | 1111.3 | 20.59 | 41.61 | 0.915 | 0.000 | 839.5 | 59.3 | 0.0 | 63.4% | 0 |
| `node-express_postgres_k8s-pod_500m+500m` | node-express | postgres | durable | k8s-pod | 500m+500m | 1059.9 | 18.99 | 61.03 | 0.474 | 0.480 | 929.2 | 53.1 | 232.0 | 69.7% | 0 |
| `node-express_postgres_loopback_1000m` | node-express | postgres | durable | loopback | 1000m | 1018.7 | 15.84 | 78.28 | 0.394 | 0.592 | 987.6 | 75.8 | 226.0 | 68.1% | 0 |
| `go-stdlib_postgres_k8s-pod_500m+500m` | go-stdlib | postgres | durable | k8s-pod | 500m+500m | 995.3 | 15.00 | 84.29 | 0.276 | 0.499 | 800.1 | 8.6 | 195.0 | 61.0% | 0 |
| `java-spring_postgres_loopback_1000m` | java-spring | postgres | durable | loopback | 1000m | 976.6 | 16.27 | 79.14 | 0.550 | 0.448 | 1040.7 | 448.8 | 274.4 | 69.6% | 0 |
| `node-express_postgres_k8s-gke-sim_500m+500m` | node-express | postgres | durable | k8s-gke-sim | 500m+500m | 903.8 | 19.91 | 75.52 | 0.457 | 0.485 | 1070.2 | 50.8 | 235.8 | 68.9% | 0 |
| `node-nestjs_postgres_loopback_1000m` | node-nestjs | postgres | durable | loopback | 1000m | 894.5 | 19.00 | 76.54 | 0.447 | 0.536 | 1124.3 | 153.5 | 224.5 | 67.3% | 0 |
| `go-stdlib_postgres_k8s-gke-sim_500m+500m` | go-stdlib | postgres | durable | k8s-gke-sim | 500m+500m | 887.0 | 14.98 | 89.20 | 0.261 | 0.492 | 890.2 | 9.9 | 191.1 | 59.6% | 0 |
| `rust-poem_postgres_k8s-pod_500m+500m` | rust-poem | postgres | durable | k8s-pod | 500m+500m | 882.6 | 15.06 | 99.63 | 0.147 | 0.490 | 738.6 | 4.1 | 296.0 | 53.8% | 0 |
| `rust-poem_postgres_k8s-gke-sim_500m+500m` | rust-poem | postgres | durable | k8s-gke-sim | 500m+500m | 822.6 | 13.48 | 101.02 | 0.135 | 0.484 | 793.4 | 5.7 | 303.1 | 53.4% | 0 |
| `rust-poem-rusqlite_sqlite_loopback_500m` | rust-poem-rusqlite | sqlite | durable | loopback | 500m | 688.1 | 13.06 | 83.87 | 0.493 | 0.000 | 725.5 | 6.9 | 0.0 | 36.4% | 0 |
| `go-stdlib-cgo_sqlite_loopback_500m` | go-stdlib-cgo | sqlite | durable | loopback | 500m | 684.2 | 10.76 | 213.86 | 0.496 | 0.000 | 733.9 | 9.6 | 0.0 | 38.5% | 0 |
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | durable | loopback | 1000m | 560.2 | 30.23 | 174.04 | 0.961 | 0.000 | 1785.0 | 9.6 | 0.0 | 61.7% | 0 |
| `go-gin_sqlite_loopback_1000m` | go-gin | sqlite | durable | loopback | 1000m | 548.6 | 32.50 | 168.47 | 0.985 | 0.000 | 1822.6 | 10.1 | 0.0 | 63.0% | 0 |
| `node-express_sqlite_loopback_500m` | node-express | sqlite | durable | loopback | 500m | 524.4 | 29.87 | 93.87 | 0.486 | 0.000 | 959.5 | 48.4 | 0.0 | 38.2% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | durable | loopback | 500m | 437.9 | 61.78 | 90.42 | 0.488 | 0.000 | 1131.9 | 4.3 | 0.0 | 35.5% | 0 |
| `rust-poem_mysql_loopback_1000m` | rust-poem | mysql | durable | loopback | 1000m | 328.4 | 69.78 | 252.95 | 0.056 | 0.904 | 3077.1 | 3.1 | 359.2 | 61.3% | 0 |
| `go-stdlib_mysql_loopback_1000m` | go-stdlib | mysql | durable | loopback | 1000m | 316.3 | 75.06 | 203.51 | 0.099 | 0.888 | 3176.1 | 7.9 | 353.7 | 63.0% | 0 |
| `go-gin_mysql_loopback_1000m` | go-gin | mysql | durable | loopback | 1000m | 311.6 | 76.48 | 212.18 | 0.106 | 0.872 | 3230.3 | 8.1 | 348.4 | 61.5% | 0 |
| `node-nestjs_mysql_loopback_1000m` | node-nestjs | mysql | durable | loopback | 1000m | 307.7 | 75.59 | 236.70 | 0.143 | 0.848 | 3268.7 | 152.8 | 350.7 | 63.2% | 0 |
| `node-express_mysql_loopback_1000m` | node-express | mysql | durable | loopback | 1000m | 300.7 | 78.68 | 223.63 | 0.144 | 0.837 | 3338.5 | 124.9 | 355.6 | 63.5% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | durable | loopback | 500m | 281.1 | 84.75 | 322.70 | 0.495 | 0.000 | 1795.6 | 8.6 | 0.0 | 35.0% | 0 |
| `java-spring_mysql_loopback_1000m` | java-spring | mysql | durable | loopback | 1000m | 205.2 | 101.85 | 323.39 | 0.423 | 0.579 | 4996.9 | 469.3 | 347.2 | 62.5% | 0 |
| `rust-poem_mysql_k8s-pod_500m+500m` | rust-poem | mysql | durable | k8s-pod | 500m+500m | 173.0 | 109.16 | 465.22 | 0.036 | 0.505 | 3128.4 | 3.9 | 370.0 | 41.7% | 0 |
| `rust-poem_mysql_k8s-gke-sim_500m+500m` | rust-poem | mysql | durable | k8s-gke-sim | 500m+500m | 172.1 | 108.43 | 473.77 | 0.035 | 0.496 | 3181.3 | 5.8 | 359.5 | 40.4% | 0 |
| `go-stdlib_mysql_k8s-pod_500m+500m` | go-stdlib | mysql | durable | k8s-pod | 500m+500m | 170.9 | 111.71 | 390.26 | 0.056 | 0.494 | 3301.9 | 8.2 | 358.4 | 40.6% | 0 |
| `go-stdlib_mysql_k8s-gke-sim_500m+500m` | go-stdlib | mysql | durable | k8s-gke-sim | 500m+500m | 163.2 | 110.34 | 428.38 | 0.061 | 0.510 | 3499.7 | 8.6 | 359.1 | 38.2% | 0 |
| `node-express-mongo_mongodb_loopback_1000m` | node-express-mongo | mongodb | durable | loopback | 1000m | 110.7 | 197.72 | 479.25 | 0.121 | 0.879 | 9226.7 | 136.1 | 395.7 | 60.1% | 0 |

## Scenario: `join_report`

| Run | Stack | DB | Mode | Net | Pod Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Anon (MB) | DB Mem (MB) | VM CPU % | Errs |
|---|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `rust-poem-rusqlite_sqlite_loopback_1000m` | rust-poem-rusqlite | sqlite | durable | loopback | 1000m | 1365.9 | 8.39 | 42.81 | 0.984 | 0.000 | 732.4 | 8.2 | 0.0 | 67.0% | 0 |
| `go-stdlib-cgo_sqlite_loopback_1000m` | go-stdlib-cgo | sqlite | durable | loopback | 1000m | 997.4 | 10.14 | 72.89 | 0.988 | 0.000 | 1005.1 | 9.7 | 0.0 | 66.4% | 0 |
| `node-express_sqlite_loopback_1000m` | node-express | sqlite | durable | loopback | 1000m | 992.8 | 15.15 | 31.12 | 0.902 | 0.000 | 945.1 | 41.8 | 0.0 | 60.9% | 0 |
| `node-nestjs_sqlite_loopback_1000m` | node-nestjs | sqlite | durable | loopback | 1000m | 949.3 | 15.64 | 31.86 | 0.897 | 0.000 | 959.0 | 59.9 | 0.0 | 64.8% | 0 |
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | durable | loopback | 1000m | 933.8 | 14.16 | 32.54 | 0.985 | 0.000 | 1069.5 | 5.4 | 0.0 | 65.1% | 0 |
| `rust-poem-rusqlite_sqlite_loopback_500m` | rust-poem-rusqlite | sqlite | durable | loopback | 500m | 642.7 | 9.01 | 80.03 | 0.484 | 0.000 | 777.6 | 7.4 | 0.0 | 35.5% | 0 |
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | durable | loopback | 1000m | 637.4 | 14.61 | 91.05 | 0.972 | 0.000 | 1566.9 | 9.8 | 0.0 | 63.2% | 0 |
| `go-gin_sqlite_loopback_1000m` | go-gin | sqlite | durable | loopback | 1000m | 617.4 | 18.02 | 86.30 | 0.987 | 0.000 | 1621.0 | 10.0 | 0.0 | 63.7% | 0 |
| `go-stdlib-cgo_sqlite_loopback_500m` | go-stdlib-cgo | sqlite | durable | loopback | 500m | 496.6 | 12.48 | 168.24 | 0.492 | 0.000 | 1009.3 | 10.2 | 0.0 | 37.0% | 0 |
| `node-express_sqlite_loopback_500m` | node-express | sqlite | durable | loopback | 500m | 493.2 | 24.99 | 79.72 | 0.487 | 0.000 | 1016.8 | 45.1 | 0.0 | 38.9% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | durable | loopback | 500m | 338.5 | 45.35 | 87.41 | 0.490 | 0.000 | 1473.7 | 5.4 | 0.0 | 34.8% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | durable | loopback | 500m | 319.8 | 24.98 | 180.94 | 0.496 | 0.000 | 1568.5 | 9.5 | 0.0 | 34.7% | 0 |
| `rust-poem_postgres_loopback_1000m` | rust-poem | postgres | durable | loopback | 1000m | 265.9 | 65.31 | 150.13 | 0.081 | 0.852 | 3776.6 | 3.5 | 306.8 | 62.0% | 0 |
| `go-stdlib_postgres_loopback_1000m` | go-stdlib | postgres | durable | loopback | 1000m | 241.3 | 72.68 | 158.91 | 0.135 | 0.879 | 4199.9 | 8.0 | 179.4 | 60.3% | 0 |
| `go-gin_postgres_loopback_1000m` | go-gin | postgres | durable | loopback | 1000m | 239.1 | 74.49 | 155.52 | 0.142 | 0.835 | 4234.5 | 9.1 | 172.4 | 60.7% | 0 |
| `node-express_postgres_loopback_1000m` | node-express | postgres | durable | loopback | 1000m | 238.1 | 73.59 | 168.25 | 0.177 | 0.814 | 4227.3 | 100.9 | 215.1 | 61.3% | 0 |
| `go-stdlib_postgres-tls_loopback-tls_1000m` | go-stdlib | postgres | tls | loopback-tls | 1000m | 237.7 | 74.06 | 161.83 | 0.140 | 0.878 | 4281.2 | 9.0 | 177.1 | 58.0% | 0 |
| `node-nestjs_postgres_loopback_1000m` | node-nestjs | postgres | durable | loopback | 1000m | 209.8 | 81.18 | 185.55 | 0.242 | 0.731 | 4769.6 | 153.4 | 213.6 | 61.8% | 0 |
| `java-spring_postgres_loopback_1000m` | java-spring | postgres | durable | loopback | 1000m | 209.3 | 80.58 | 175.06 | 0.277 | 0.681 | 4803.7 | 465.8 | 277.5 | 60.6% | 0 |
| `rust-poem_mysql_loopback_1000m` | rust-poem | mysql | durable | loopback | 1000m | 171.2 | 96.11 | 191.62 | 0.052 | 0.943 | 5883.8 | 3.1 | 359.9 | 59.3% | 0 |
| `go-stdlib_mysql_loopback_1000m` | go-stdlib | mysql | durable | loopback | 1000m | 160.4 | 97.98 | 195.10 | 0.081 | 0.889 | 6299.9 | 7.9 | 353.8 | 58.6% | 0 |
| `node-express_mysql_loopback_1000m` | node-express | mysql | durable | loopback | 1000m | 159.9 | 98.85 | 206.74 | 0.117 | 0.874 | 6317.4 | 126.5 | 355.8 | 59.1% | 0 |
| `go-gin_mysql_loopback_1000m` | go-gin | mysql | durable | loopback | 1000m | 158.9 | 98.40 | 203.77 | 0.089 | 0.908 | 6360.2 | 8.2 | 345.1 | 59.2% | 0 |
| `node-nestjs_mysql_loopback_1000m` | node-nestjs | mysql | durable | loopback | 1000m | 155.4 | 99.05 | 203.87 | 0.125 | 0.862 | 6477.5 | 152.9 | 350.9 | 59.7% | 0 |
| `java-spring_mysql_loopback_1000m` | java-spring | mysql | durable | loopback | 1000m | 146.5 | 103.34 | 224.86 | 0.187 | 0.807 | 6881.0 | 467.6 | 347.3 | 60.0% | 0 |
| `node-express_postgres_k8s-pod_500m+500m` | node-express | postgres | durable | k8s-pod | 500m+500m | 143.7 | 101.73 | 289.33 | 0.145 | 0.504 | 4517.8 | 52.8 | 218.3 | 42.7% | 0 |
| `node-express_postgres_k8s-gke-sim_500m+500m` | node-express | postgres | durable | k8s-gke-sim | 500m+500m | 142.1 | 102.40 | 286.00 | 0.144 | 0.489 | 4592.8 | 51.4 | 221.7 | 44.1% | 0 |
| `rust-poem_postgres_k8s-gke-sim_500m+500m` | rust-poem | postgres | durable | k8s-gke-sim | 500m+500m | 138.9 | 104.91 | 280.68 | 0.049 | 0.489 | 3992.4 | 6.3 | 323.5 | 38.0% | 0 |
| `rust-poem_postgres_k8s-pod_500m+500m` | rust-poem | postgres | durable | k8s-pod | 500m+500m | 136.8 | 104.16 | 289.82 | 0.046 | 0.484 | 4037.6 | 4.2 | 313.5 | 37.8% | 0 |
| `go-stdlib_postgres_k8s-pod_500m+500m` | go-stdlib | postgres | durable | k8s-pod | 500m+500m | 134.3 | 102.90 | 301.68 | 0.077 | 0.510 | 4372.2 | 8.3 | 173.6 | 40.4% | 0 |
| `go-stdlib_postgres_k8s-gke-sim_500m+500m` | go-stdlib | postgres | durable | k8s-gke-sim | 500m+500m | 126.9 | 106.98 | 534.42 | 0.077 | 0.492 | 4711.6 | 8.9 | 173.7 | 40.0% | 0 |
| `rust-poem_mysql_k8s-gke-sim_500m+500m` | rust-poem | mysql | durable | k8s-gke-sim | 500m+500m | 87.8 | 191.26 | 413.33 | 0.029 | 0.491 | 6150.6 | 6.1 | 360.1 | 38.5% | 0 |
| `rust-poem_mysql_k8s-pod_500m+500m` | rust-poem | mysql | durable | k8s-pod | 500m+500m | 86.7 | 192.43 | 399.00 | 0.030 | 0.505 | 6170.3 | 3.9 | 370.6 | 35.8% | 0 |
| `go-stdlib_mysql_k8s-pod_500m+500m` | go-stdlib | mysql | durable | k8s-pod | 500m+500m | 85.6 | 188.28 | 394.35 | 0.044 | 0.488 | 6473.1 | 8.4 | 358.5 | 36.7% | 0 |
| `go-stdlib_mysql_k8s-gke-sim_500m+500m` | go-stdlib | mysql | durable | k8s-gke-sim | 500m+500m | 83.1 | 195.56 | 383.67 | 0.049 | 0.497 | 6748.3 | 8.9 | 359.5 | 39.1% | 0 |
| `node-express-mongo_mongodb_loopback_1000m` | node-express-mongo | mongodb | durable | loopback | 1000m | 26.9 | 598.82 | 877.90 | 0.202 | 0.796 | 39738.7 | 152.9 | 412.3 | 62.2% | 0 |

## Scenario: `analytics_report`

| Run | Stack | DB | Mode | Net | Pod Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Anon (MB) | DB Mem (MB) | VM CPU % | Errs |
|---|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `go-stdlib-cgo_sqlite_loopback_1000m` | go-stdlib-cgo | sqlite | durable | loopback | 1000m | 65.2 | 196.46 | 853.27 | 0.960 | 0.000 | 15417.8 | 14.0 | 0.0 | 57.5% | 0 |
| `rust-poem-rusqlite_sqlite_loopback_1000m` | rust-poem-rusqlite | sqlite | durable | loopback | 1000m | 64.6 | 239.65 | 304.12 | 1.000 | 0.000 | 15818.5 | 18.8 | 0.0 | 58.4% | 0 |
| `node-express_sqlite_loopback_1000m` | node-express | sqlite | durable | loopback | 1000m | 63.0 | 241.82 | 492.77 | 0.982 | 0.000 | 16057.2 | 40.9 | 0.0 | 56.8% | 0 |
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | durable | loopback | 1000m | 62.7 | 256.56 | 311.81 | 1.000 | 0.000 | 16215.5 | 6.9 | 0.0 | 60.8% | 0 |
| `node-nestjs_sqlite_loopback_1000m` | node-nestjs | sqlite | durable | loopback | 1000m | 60.2 | 248.57 | 649.93 | 0.991 | 0.000 | 16769.7 | 56.9 | 0.0 | 57.3% | 0 |
| `rust-poem_postgres_loopback_1000m` | rust-poem | postgres | durable | loopback | 1000m | 43.2 | 386.15 | 614.16 | 0.010 | 0.977 | 23702.9 | 3.4 | 324.1 | 58.7% | 0 |
| `node-express_postgres_loopback_1000m` | node-express | postgres | durable | loopback | 1000m | 42.6 | 384.63 | 494.05 | 0.022 | 0.958 | 23884.4 | 100.9 | 220.4 | 57.7% | 0 |
| `go-gin_postgres_loopback_1000m` | go-gin | postgres | durable | loopback | 1000m | 42.1 | 381.58 | 806.41 | 0.016 | 0.974 | 24161.2 | 8.4 | 173.3 | 58.0% | 0 |
| `go-stdlib_postgres_loopback_1000m` | go-stdlib | postgres | durable | loopback | 1000m | 41.4 | 377.39 | 705.87 | 0.016 | 0.973 | 24390.3 | 7.6 | 173.3 | 62.4% | 0 |
| `go-stdlib_postgres-tls_loopback-tls_1000m` | go-stdlib | postgres | tls | loopback-tls | 1000m | 41.0 | 377.67 | 944.55 | 0.018 | 0.984 | 24968.7 | 8.9 | 173.7 | 58.5% | 0 |
| `java-spring_postgres_loopback_1000m` | java-spring | postgres | durable | loopback | 1000m | 40.7 | 408.07 | 674.27 | 0.032 | 0.942 | 25078.4 | 466.1 | 284.9 | 58.2% | 0 |
| `node-nestjs_postgres_loopback_1000m` | node-nestjs | postgres | durable | loopback | 1000m | 37.8 | 414.71 | 686.14 | 0.043 | 0.955 | 26884.1 | 85.8 | 224.4 | 59.7% | 0 |
| `go-stdlib-cgo_sqlite_loopback_500m` | go-stdlib-cgo | sqlite | durable | loopback | 500m | 32.2 | 390.16 | 2201.31 | 0.495 | 0.000 | 15565.5 | 14.0 | 0.0 | 32.9% | 0 |
| `rust-poem-rusqlite_sqlite_loopback_500m` | rust-poem-rusqlite | sqlite | durable | loopback | 500m | 30.8 | 502.39 | 690.89 | 0.505 | 0.000 | 16915.2 | 17.8 | 0.0 | 33.4% | 0 |
| `node-express_sqlite_loopback_500m` | node-express | sqlite | durable | loopback | 500m | 30.3 | 492.25 | 2864.77 | 0.501 | 0.000 | 16737.3 | 45.1 | 0.0 | 34.1% | 0 |
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | durable | loopback | 1000m | 29.6 | 419.70 | 1638.45 | 1.002 | 0.000 | 33869.0 | 8.7 | 0.0 | 55.0% | 0 |
| `go-gin_sqlite_loopback_1000m` | go-gin | sqlite | durable | loopback | 1000m | 29.2 | 407.55 | 1876.77 | 0.988 | 0.000 | 34252.0 | 8.9 | 0.0 | 58.4% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | durable | loopback | 500m | 24.4 | 611.02 | 929.63 | 0.501 | 0.000 | 20790.5 | 7.0 | 0.0 | 33.8% | 0 |
| `node-express_postgres_k8s-pod_500m+500m` | node-express | postgres | durable | k8s-pod | 500m+500m | 21.8 | 732.24 | 1373.61 | 0.031 | 0.515 | 25036.5 | 41.1 | 223.6 | 36.0% | 0 |
| `node-express_postgres_k8s-gke-sim_500m+500m` | node-express | postgres | durable | k8s-gke-sim | 500m+500m | 21.6 | 704.88 | 1008.06 | 0.028 | 0.501 | 25285.4 | 41.1 | 236.5 | 36.2% | 0 |
| `rust-poem_postgres_k8s-pod_500m+500m` | rust-poem | postgres | durable | k8s-pod | 500m+500m | 20.3 | 795.50 | 1281.96 | 0.005 | 0.496 | 25730.0 | 4.2 | 329.5 | 36.1% | 0 |
| `go-stdlib_postgres_k8s-pod_500m+500m` | go-stdlib | postgres | durable | k8s-pod | 500m+500m | 20.2 | 497.99 | 1833.80 | 0.010 | 0.515 | 26043.6 | 8.0 | 191.7 | 33.7% | 0 |
| `rust-poem_postgres_k8s-gke-sim_500m+500m` | rust-poem | postgres | durable | k8s-gke-sim | 500m+500m | 19.5 | 804.82 | 1287.35 | 0.004 | 0.481 | 26881.9 | 6.3 | 337.4 | 34.8% | 0 |
| `go-stdlib_postgres_k8s-gke-sim_500m+500m` | go-stdlib | postgres | durable | k8s-gke-sim | 500m+500m | 19.2 | 799.78 | 1838.12 | 0.013 | 0.497 | 27951.0 | 8.8 | 174.1 | 35.5% | 0 |
| `go-stdlib_mysql_loopback_1000m` | go-stdlib | mysql | durable | loopback | 1000m | 15.1 | 1038.68 | 1671.05 | 0.005 | 0.993 | 67235.1 | 7.9 | 369.5 | 59.6% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | durable | loopback | 500m | 14.8 | 796.74 | 3515.32 | 0.495 | 0.000 | 33997.7 | 8.4 | 0.0 | 33.8% | 0 |
| `go-gin_mysql_loopback_1000m` | go-gin | mysql | durable | loopback | 1000m | 14.8 | 1016.71 | 1369.74 | 0.006 | 1.005 | 70482.1 | 8.5 | 363.2 | 58.5% | 0 |
| `java-spring_mysql_loopback_1000m` | java-spring | mysql | durable | loopback | 1000m | 14.8 | 1072.25 | 1598.40 | 0.017 | 0.980 | 68542.0 | 470.0 | 371.0 | 62.0% | 0 |
| `rust-poem_mysql_loopback_1000m` | rust-poem | mysql | durable | loopback | 1000m | 14.8 | 1021.65 | 2062.89 | 0.004 | 0.989 | 70644.0 | 3.3 | 397.6 | 58.0% | 0 |
| `node-nestjs_mysql_loopback_1000m` | node-nestjs | mysql | durable | loopback | 1000m | 14.2 | 1088.92 | 1495.88 | 0.027 | 0.960 | 71619.6 | 93.0 | 376.0 | 60.9% | 0 |
| `node-express_mysql_loopback_1000m` | node-express | mysql | durable | loopback | 1000m | 14.1 | 1036.45 | 2084.27 | 0.022 | 0.984 | 72710.2 | 55.0 | 385.7 | 58.5% | 0 |
| `rust-poem_mysql_k8s-pod_500m+500m` | rust-poem | mysql | durable | k8s-pod | 500m+500m | 7.2 | 2096.65 | 2705.35 | 0.002 | 0.543 | 75160.3 | 3.9 | 407.1 | 34.5% | 0 |
| `go-stdlib_mysql_k8s-gke-sim_500m+500m` | go-stdlib | mysql | durable | k8s-gke-sim | 500m+500m | 7.2 | 2353.47 | 3290.53 | 0.006 | 0.514 | 73804.4 | 8.9 | 380.4 | 32.7% | 0 |
| `rust-poem_mysql_k8s-gke-sim_500m+500m` | rust-poem | mysql | durable | k8s-gke-sim | 500m+500m | 6.7 | 2472.12 | 3365.63 | 0.002 | 0.511 | 80906.7 | 6.1 | 393.3 | 34.0% | 0 |
| `go-stdlib_mysql_k8s-pod_500m+500m` | go-stdlib | mysql | durable | k8s-pod | 500m+500m | 6.3 | 2809.42 | 4633.62 | 0.002 | 0.499 | 82780.3 | 7.9 | 384.4 | 33.2% | 0 |
| `node-express-mongo_mongodb_loopback_1000m` | node-express-mongo | mongodb | durable | loopback | 1000m | 1.3 | 8904.75 | 9378.43 | 0.021 | 0.978 | 765984.5 | 68.7 | 422.2 | 58.5% | 0 |

## Scenario: `top_products`

| Run | Stack | DB | Mode | Net | Pod Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Anon (MB) | DB Mem (MB) | VM CPU % | Errs |
|---|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `node-nestjs_postgres_loopback_1000m` | node-nestjs | postgres | durable | loopback | 1000m | 18.7 | 878.16 | 1298.40 | 0.021 | 0.980 | 54976.3 | 91.3 | 258.2 | 58.5% | 0 |
| `node-express_postgres_loopback_1000m` | node-express | postgres | durable | loopback | 1000m | 17.2 | 886.90 | 1792.97 | 0.028 | 0.986 | 60243.8 | 47.8 | 240.3 | 58.7% | 0 |
| `rust-poem_postgres_loopback_1000m` | rust-poem | postgres | durable | loopback | 1000m | 17.1 | 916.35 | 1273.24 | 0.005 | 0.971 | 60879.6 | 3.5 | 337.1 | 57.4% | 0 |
| `java-spring_postgres_loopback_1000m` | java-spring | postgres | durable | loopback | 1000m | 16.9 | 908.45 | 1503.97 | 0.021 | 0.978 | 61253.3 | 466.6 | 310.0 | 58.4% | 0 |
| `go-gin_postgres_loopback_1000m` | go-gin | postgres | durable | loopback | 1000m | 16.6 | 925.73 | 1321.95 | 0.010 | 0.988 | 61299.8 | 8.6 | 173.4 | 58.5% | 0 |
| `go-stdlib_postgres_loopback_1000m` | go-stdlib | postgres | durable | loopback | 1000m | 16.3 | 938.63 | 1234.04 | 0.009 | 0.987 | 62254.3 | 7.9 | 173.4 | 57.9% | 0 |
| `go-stdlib_postgres-tls_loopback-tls_1000m` | go-stdlib | postgres | tls | loopback-tls | 1000m | 16.2 | 927.46 | 1653.72 | 0.011 | 0.981 | 62745.5 | 8.6 | 173.8 | 58.0% | 0 |
| `node-express_sqlite_loopback_1000m` | node-express | sqlite | durable | loopback | 1000m | 16.2 | 823.50 | 6975.93 | 0.976 | 0.000 | 62292.4 | 41.6 | 0.0 | 56.2% | 0 |
| `go-stdlib-cgo_sqlite_loopback_1000m` | go-stdlib-cgo | sqlite | durable | loopback | 1000m | 15.9 | 757.12 | 3713.88 | 0.974 | 0.000 | 62981.0 | 23.1 | 0.0 | 55.6% | 0 |
| `node-nestjs_sqlite_loopback_1000m` | node-nestjs | sqlite | durable | loopback | 1000m | 15.4 | 836.86 | 7489.31 | 0.986 | 0.000 | 66278.2 | 57.1 | 0.0 | 58.7% | 0 |
| `rust-poem-rusqlite_sqlite_loopback_1000m` | rust-poem-rusqlite | sqlite | durable | loopback | 1000m | 15.3 | 997.07 | 1594.92 | 0.999 | 0.000 | 69751.1 | 35.4 | 0.0 | 57.5% | 0 |
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | durable | loopback | 1000m | 13.8 | 1100.25 | 1636.33 | 0.999 | 0.000 | 73659.5 | 11.2 | 0.0 | 60.2% | 0 |
| `node-express_postgres_k8s-pod_500m+500m` | node-express | postgres | durable | k8s-pod | 500m+500m | 8.4 | 2004.11 | 2890.73 | 0.013 | 0.499 | 63885.5 | 41.9 | 253.8 | 36.8% | 0 |
| `node-express_postgres_k8s-gke-sim_500m+500m` | node-express | postgres | durable | k8s-gke-sim | 500m+500m | 8.2 | 1788.36 | 3570.26 | 0.013 | 0.498 | 63712.1 | 41.5 | 257.7 | 35.5% | 0 |
| `rust-poem_postgres_k8s-pod_500m+500m` | rust-poem | postgres | durable | k8s-pod | 500m+500m | 8.1 | 1814.81 | 2588.66 | 0.003 | 0.515 | 64098.7 | 4.2 | 380.6 | 34.6% | 0 |
| `go-stdlib-cgo_sqlite_loopback_500m` | go-stdlib-cgo | sqlite | durable | loopback | 500m | 7.8 | 1489.98 | 6230.48 | 0.493 | 0.000 | 64189.2 | 23.0 | 0.0 | 32.4% | 0 |
| `go-stdlib_postgres_k8s-pod_500m+500m` | go-stdlib | postgres | durable | k8s-pod | 500m+500m | 7.6 | 1909.04 | 3437.15 | 0.006 | 0.503 | 69025.2 | 7.9 | 173.2 | 34.0% | 0 |
| `node-express_sqlite_loopback_500m` | node-express | sqlite | durable | loopback | 500m | 7.2 | 1094.19 | 11273.91 | 0.491 | 0.000 | 69971.9 | 45.1 | 0.0 | 34.0% | 0 |
| `go-stdlib_postgres_k8s-gke-sim_500m+500m` | go-stdlib | postgres | durable | k8s-gke-sim | 500m+500m | 7.2 | 2082.29 | 3622.22 | 0.009 | 0.496 | 73710.6 | 8.9 | 173.9 | 34.5% | 0 |
| `rust-poem_postgres_k8s-gke-sim_500m+500m` | rust-poem | postgres | durable | k8s-gke-sim | 500m+500m | 7.2 | 2297.03 | 3661.28 | 0.002 | 0.500 | 73596.0 | 6.3 | 381.3 | 36.1% | 0 |
| `rust-poem-rusqlite_sqlite_loopback_500m` | rust-poem-rusqlite | sqlite | durable | loopback | 500m | 7.0 | 2011.45 | 3637.28 | 0.486 | 0.000 | 72740.8 | 32.9 | 0.0 | 32.5% | 0 |
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | durable | loopback | 1000m | 6.5 | 1506.01 | 10179.92 | 0.995 | 0.000 | 153060.7 | 8.4 | 0.0 | 55.9% | 0 |
| `go-gin_sqlite_loopback_1000m` | go-gin | sqlite | durable | loopback | 1000m | 6.3 | 1698.36 | 8142.46 | 0.981 | 0.000 | 157453.8 | 8.8 | 0.0 | 58.5% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | durable | loopback | 500m | 4.7 | 2846.42 | 4741.61 | 0.508 | 0.000 | 108804.4 | 11.3 | 0.0 | 31.7% | 0 |
| `go-stdlib_mysql_loopback_1000m` | go-stdlib | mysql | durable | loopback | 1000m | 4.3 | 3522.34 | 4378.03 | 0.002 | 1.024 | 236924.4 | 7.9 | 761.6 | 62.7% | 0 |
| `node-nestjs_mysql_loopback_1000m` | node-nestjs | mysql | durable | loopback | 1000m | 4.0 | 3509.57 | 4518.06 | 0.005 | 1.020 | 256388.0 | 93.2 | 716.2 | 59.8% | 0 |
| `rust-poem_mysql_loopback_1000m` | rust-poem | mysql | durable | loopback | 1000m | 3.9 | 3640.49 | 5144.51 | 0.002 | 1.001 | 262402.0 | 3.5 | 867.7 | 60.3% | 0 |
| `node-express_mysql_loopback_1000m` | node-express | mysql | durable | loopback | 1000m | 3.8 | 3616.14 | 5355.24 | 0.011 | 0.988 | 266808.3 | 53.6 | 809.1 | 65.1% | 0 |
| `go-gin_mysql_loopback_1000m` | go-gin | mysql | durable | loopback | 1000m | 3.8 | 3098.20 | 6939.26 | 0.003 | 1.040 | 283029.3 | 8.2 | 753.9 | 59.1% | 0 |
| `java-spring_mysql_loopback_1000m` | java-spring | mysql | durable | loopback | 1000m | 3.7 | 3700.15 | 5262.99 | 0.022 | 0.977 | 278846.7 | 470.6 | 852.4 | 63.2% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | durable | loopback | 500m | 3.1 | 3696.91 | 9814.86 | 0.490 | 0.000 | 163593.7 | 8.4 | 0.0 | 31.6% | 0 |
| `node-express-mongo_mongodb_loopback_1000m` | node-express-mongo | mongodb | durable | loopback | 1000m | 1.3 | 9013.24 | 10581.39 | 0.192 | 0.809 | 767895.4 | 204.9 | 435.3 | 61.1% | 0 |
| `rust-poem_mysql_k8s-gke-sim_500m+500m` | rust-poem | mysql | durable | k8s-gke-sim | 500m+500m | 0.9 | 10351.40 | 11741.50 | 0.001 | 0.512 | 582850.4 | 6.2 | 701.5 | 36.6% | 0 |
| `rust-poem_mysql_k8s-pod_500m+500m` | rust-poem | mysql | durable | k8s-pod | 500m+500m | 0.6 | 10893.90 | 11265.62 | 0.001 | 0.549 | 973991.6 | 4.2 | 714.1 | 36.2% | 0 |
| `go-stdlib_mysql_k8s-gke-sim_500m+500m` | go-stdlib | mysql | durable | k8s-gke-sim | 500m+500m | 0.5 | 8851.64 | 11656.10 | 0.004 | 0.519 | 1074300.5 | 8.7 | 693.4 | 32.8% | 0 |
| `go-stdlib_mysql_k8s-pod_500m+500m` | go-stdlib | mysql | durable | k8s-pod | 500m+500m | 0.5 | 10829.50 | 11730.86 | 0.001 | 0.501 | 1050944.2 | 7.9 | 649.6 | 35.6% | 0 |

## Scenario: `csv_export`

| Run | Stack | DB | Mode | Net | Pod Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Anon (MB) | DB Mem (MB) | VM CPU % | Errs |
|---|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `rust-poem-rusqlite_sqlite_loopback_1000m` | rust-poem-rusqlite | sqlite | durable | loopback | 1000m | 11.2 | 375.52 | 517.46 | 0.986 | 0.000 | 90041.4 | 39.4 | 0.0 | 59.8% | 0 |
| `rust-poem-rusqlite_sqlite_loopback_500m` | rust-poem-rusqlite | sqlite | durable | loopback | 500m | 5.6 | 719.94 | 1002.68 | 0.499 | 0.000 | 89828.9 | 36.6 | 0.0 | 33.5% | 0 |
| `rust-poem_postgres_loopback_1000m` | rust-poem | postgres | durable | loopback | 1000m | 5.0 | 753.86 | 1188.49 | 0.407 | 0.584 | 199347.1 | 6.9 | 338.8 | 59.5% | 0 |
| `rust-poem_postgres_k8s-pod_500m+500m` | rust-poem | postgres | durable | k8s-pod | 500m+500m | 4.0 | 972.29 | 1387.16 | 0.334 | 0.465 | 207108.2 | 5.8 | 343.0 | 49.7% | 0 |
| `go-stdlib-cgo_sqlite_loopback_1000m` | go-stdlib-cgo | sqlite | durable | loopback | 1000m | 3.9 | 973.44 | 1489.53 | 0.994 | 0.000 | 256700.0 | 24.1 | 0.0 | 59.5% | 0 |
| `rust-poem_postgres_k8s-gke-sim_500m+500m` | rust-poem | postgres | durable | k8s-gke-sim | 500m+500m | 3.8 | 1039.07 | 1467.47 | 0.330 | 0.506 | 224233.2 | 10.0 | 350.4 | 53.0% | 0 |
| `java-spring_postgres_loopback_1000m` | java-spring | postgres | durable | loopback | 1000m | 3.4 | 1179.88 | 1702.59 | 0.439 | 0.534 | 298981.3 | 483.3 | 291.3 | 61.7% | 0 |
| `go-stdlib_postgres_loopback_1000m` | go-stdlib | postgres | durable | loopback | 1000m | 3.3 | 1173.83 | 1781.16 | 0.520 | 0.458 | 304845.8 | 8.7 | 173.3 | 59.5% | 0 |
| `go-gin_postgres_loopback_1000m` | go-gin | postgres | durable | loopback | 1000m | 3.2 | 1165.75 | 1671.40 | 0.538 | 0.454 | 313643.7 | 9.0 | 173.3 | 60.3% | 0 |
| `go-stdlib_postgres_k8s-pod_500m+500m` | go-stdlib | postgres | durable | k8s-pod | 500m+500m | 3.0 | 1270.02 | 1876.92 | 0.476 | 0.403 | 298816.9 | 9.2 | 173.4 | 54.7% | 0 |
| `node-nestjs_sqlite_loopback_1000m` | node-nestjs | sqlite | durable | loopback | 1000m | 3.0 | 1310.30 | 3015.23 | 0.970 | 0.000 | 326655.3 | 78.5 | 0.0 | 59.2% | 0 |
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | durable | loopback | 1000m | 2.9 | 1345.22 | 2087.96 | 0.987 | 0.000 | 350228.0 | 10.3 | 0.0 | 59.2% | 0 |
| `go-gin_sqlite_loopback_1000m` | go-gin | sqlite | durable | loopback | 1000m | 2.8 | 1334.25 | 1787.74 | 0.965 | 0.000 | 357629.8 | 9.9 | 0.0 | 57.2% | 0 |
| `go-stdlib_postgres_k8s-gke-sim_500m+500m` | go-stdlib | postgres | durable | k8s-gke-sim | 500m+500m | 2.7 | 1336.10 | 2098.23 | 0.471 | 0.408 | 331079.5 | 9.4 | 176.2 | 54.5% | 0 |
| `node-express_sqlite_loopback_1000m` | node-express | sqlite | durable | loopback | 1000m | 2.2 | 1777.09 | 3159.51 | 0.990 | 0.000 | 455499.4 | 60.0 | 0.0 | 58.2% | 0 |
| `rust-poem_mysql_loopback_1000m` | rust-poem | mysql | durable | loopback | 1000m | 2.0 | 1793.65 | 2650.04 | 0.140 | 0.837 | 493823.9 | 7.8 | 905.0 | 67.2% | 0 |
| `node-express_postgres_loopback_1000m` | node-express | postgres | durable | loopback | 1000m | 2.0 | 1948.58 | 2238.69 | 0.697 | 0.269 | 503316.1 | 134.7 | 183.0 | 57.2% | 0 |
| `go-stdlib-cgo_sqlite_loopback_500m` | go-stdlib-cgo | sqlite | durable | loopback | 500m | 1.9 | 1888.27 | 3384.34 | 0.492 | 0.000 | 263288.9 | 23.3 | 0.0 | 32.5% | 0 |
| `node-nestjs_postgres_loopback_1000m` | node-nestjs | postgres | durable | loopback | 1000m | 1.9 | 1991.03 | 2244.33 | 0.731 | 0.260 | 528228.9 | 182.3 | 173.6 | 60.1% | 0 |
| `go-stdlib_mysql_loopback_1000m` | go-stdlib | mysql | durable | loopback | 1000m | 1.9 | 2089.47 | 3046.11 | 0.295 | 0.711 | 536471.6 | 7.8 | 793.7 | 58.4% | 0 |
| `go-gin_mysql_loopback_1000m` | go-gin | mysql | durable | loopback | 1000m | 1.9 | 2115.28 | 2979.57 | 0.308 | 0.690 | 547552.6 | 8.3 | 742.1 | 59.1% | 0 |
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | durable | loopback | 1000m | 1.8 | 2166.87 | 2390.92 | 0.988 | 0.000 | 555041.9 | 11.4 | 0.0 | 58.8% | 0 |
| `java-spring_mysql_loopback_1000m` | java-spring | mysql | durable | loopback | 1000m | 1.8 | 2176.44 | 3044.14 | 0.318 | 0.684 | 562368.3 | 478.9 | 901.3 | 66.7% | 0 |
| `node-express_mysql_loopback_1000m` | node-express | mysql | durable | loopback | 1000m | 1.6 | 2286.85 | 3275.68 | 0.345 | 0.649 | 632775.6 | 124.1 | 851.2 | 65.3% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | durable | loopback | 500m | 1.4 | 2692.89 | 3578.51 | 0.491 | 0.000 | 357748.7 | 9.0 | 0.0 | 32.1% | 0 |
| `node-nestjs_mysql_loopback_1000m` | node-nestjs | mysql | durable | loopback | 1000m | 1.4 | 2702.70 | 4071.59 | 0.449 | 0.552 | 761563.4 | 175.2 | 755.0 | 65.4% | 0 |
| `rust-poem_mysql_k8s-pod_500m+500m` | rust-poem | mysql | durable | k8s-pod | 500m+500m | 1.2 | 2999.35 | 4970.37 | 0.084 | 0.512 | 476893.2 | 7.4 | 752.3 | 45.3% | 0 |
| `go-stdlib_mysql_k8s-pod_500m+500m` | go-stdlib | mysql | durable | k8s-pod | 500m+500m | 1.2 | 3098.31 | 4166.27 | 0.184 | 0.507 | 563294.7 | 7.6 | 735.0 | 43.4% | 0 |
| `go-stdlib_mysql_k8s-gke-sim_500m+500m` | go-stdlib | mysql | durable | k8s-gke-sim | 500m+500m | 1.1 | 3364.40 | 4408.80 | 0.177 | 0.494 | 595668.9 | 8.3 | 720.8 | 43.3% | 0 |
| `rust-poem_mysql_k8s-gke-sim_500m+500m` | rust-poem | mysql | durable | k8s-gke-sim | 500m+500m | 1.1 | 3367.46 | 4581.07 | 0.077 | 0.500 | 524752.6 | 9.3 | 826.2 | 41.0% | 0 |
| `node-express_sqlite_loopback_500m` | node-express | sqlite | durable | loopback | 500m | 1.1 | 3681.54 | 6485.35 | 0.497 | 0.000 | 478814.8 | 63.3 | 0.0 | 33.9% | 0 |
| `node-express_postgres_k8s-pod_500m+500m` | node-express | postgres | durable | k8s-pod | 500m+500m | 1.0 | 3874.49 | 4231.37 | 0.462 | 0.143 | 626226.3 | 70.3 | 183.2 | 41.9% | 0 |
| `node-express_postgres_k8s-gke-sim_500m+500m` | node-express | postgres | durable | k8s-gke-sim | 500m+500m | 0.8 | 4338.43 | 4478.47 | 0.435 | 0.143 | 760812.4 | 67.5 | 173.9 | 39.6% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | durable | loopback | 500m | 0.4 | 8598.87 | 9332.37 | 0.491 | 0.000 | 1252117.1 | 11.3 | 0.0 | 31.7% | 0 |
| `node-express-mongo_mongodb_loopback_1000m` | node-express-mongo | mongodb | durable | loopback | 1000m | 0.0 | 0.00 | 0.00 | 0.111 | 0.888 | N/A | 205.0 | 468.1 | 58.0% | 8 |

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
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | durable | loopback | 1000m | 1563.8 | 7.25 | 34.05 | 0.522 | 0.000 | 339.7 | 30.8 | 0.0 | 54.1% | 0 |
| `go-stdlib-cgo_sqlite_loopback_1000m` | go-stdlib-cgo | sqlite | durable | loopback | 1000m | 1541.4 | 5.01 | 34.57 | 0.581 | 0.000 | 385.3 | 52.8 | 0.0 | 52.1% | 0 |
| `go-stdlib-cgo_sqlite-batch-full_loopback_1000m` | go-stdlib-cgo | sqlite | batch-full | loopback | 1000m | 1509.8 | 10.14 | 18.65 | 0.398 | 0.000 | 268.0 | 58.4 | 0.0 | 43.8% | 0 |
| `go-gin_sqlite_loopback_1000m` | go-gin | sqlite | durable | loopback | 1000m | 1470.9 | 6.12 | 48.35 | 0.679 | 0.000 | 479.3 | 25.5 | 0.0 | 59.0% | 0 |
| `rust-poem_sqlite-batch-full_loopback_1000m` | rust-poem | sqlite | batch-full | loopback | 1000m | 1461.3 | 10.52 | 19.19 | 0.318 | 0.000 | 221.0 | 27.7 | 0.0 | 40.4% | 0 |
| `go-stdlib_sqlite-batch-full_loopback_1000m` | go-stdlib | sqlite | batch-full | loopback | 1000m | 1431.5 | 10.66 | 20.34 | 0.441 | 0.000 | 312.6 | 33.5 | 0.0 | 44.3% | 0 |
| `rust-poem_postgres_loopback_1000m` | rust-poem | postgres | durable | loopback | 1000m | 1388.3 | 10.94 | 21.72 | 0.147 | 0.584 | 533.6 | 6.9 | 372.3 | 75.5% | 0 |
| `go-gin_postgres_loopback_1000m` | go-gin | postgres | durable | loopback | 1000m | 1352.0 | 11.21 | 22.67 | 0.265 | 0.540 | 605.3 | 9.3 | 213.0 | 79.7% | 0 |
| `go-stdlib_postgres_loopback_1000m` | go-stdlib | postgres | durable | loopback | 1000m | 1334.6 | 11.31 | 22.67 | 0.239 | 0.525 | 583.6 | 8.6 | 210.8 | 78.6% | 0 |
| `node-express_sqlite_loopback_1000m` | node-express | sqlite | durable | loopback | 1000m | 1332.2 | 6.83 | 30.78 | 0.551 | 0.000 | 433.6 | 52.6 | 0.0 | 47.7% | 0 |
| `go-stdlib_postgres-tls_loopback-tls_1000m` | go-stdlib | postgres | tls | loopback-tls | 1000m | 1327.2 | 11.31 | 23.76 | 0.259 | 0.579 | 643.1 | 9.2 | 183.1 | 78.8% | 0 |
| `rust-poem-rusqlite_sqlite_loopback_1000m` | rust-poem-rusqlite | sqlite | durable | loopback | 1000m | 1326.2 | 5.51 | 25.23 | 0.481 | 0.000 | 368.2 | 78.6 | 0.0 | 44.3% | 0 |
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | durable | loopback | 1000m | 1324.8 | 5.57 | 36.42 | 0.569 | 0.000 | 434.1 | 30.9 | 0.0 | 50.5% | 0 |
| `rust-poem-rusqlite_sqlite_loopback_500m` | rust-poem-rusqlite | sqlite | durable | loopback | 500m | 1234.0 | 6.90 | 49.27 | 0.408 | 0.000 | 342.0 | 62.1 | 0.0 | 44.8% | 0 |
| `rust-poem_mysql-async_loopback_1000m` | rust-poem | mysql | async | loopback | 1000m | 1228.0 | 6.64 | 106.23 | 0.180 | 0.541 | 587.2 | 5.0 | 953.4 | 66.7% | 0 |
| `go-stdlib_postgres_k8s-pod_500m+500m` | go-stdlib | postgres | durable | k8s-pod | 500m+500m | 1177.2 | 12.18 | 35.36 | 0.233 | 0.495 | 618.6 | 8.8 | 184.0 | 71.2% | 0 |
| `node-express_postgres_loopback_1000m` | node-express | postgres | durable | loopback | 1000m | 1156.2 | 13.18 | 26.59 | 0.408 | 0.476 | 786.8 | 136.2 | 240.6 | 80.6% | 0 |
| `go-stdlib_postgres_k8s-gke-sim_500m+500m` | go-stdlib | postgres | durable | k8s-gke-sim | 500m+500m | 1140.9 | 12.16 | 45.30 | 0.234 | 0.482 | 652.9 | 9.3 | 197.9 | 73.1% | 0 |
| `rust-poem_postgres-async_k8s-gke-sim_500m+500m` | rust-poem | postgres | async | k8s-gke-sim | 500m+500m | 1137.3 | 7.45 | 64.11 | 0.154 | 0.480 | 581.2 | 8.0 | 364.5 | 57.3% | 0 |
| `node-nestjs_sqlite_loopback_1000m` | node-nestjs | sqlite | durable | loopback | 1000m | 1111.7 | 8.31 | 28.21 | 0.563 | 0.000 | 530.1 | 92.8 | 0.0 | 47.2% | 0 |
| `rust-poem_postgres_k8s-pod_500m+500m` | rust-poem | postgres | durable | k8s-pod | 500m+500m | 1108.2 | 13.00 | 31.95 | 0.139 | 0.489 | 566.7 | 6.2 | 370.4 | 68.1% | 0 |
| `node-express_mysql-async_loopback_1000m` | node-express | mysql | async | loopback | 1000m | 1094.1 | 9.40 | 93.28 | 0.476 | 0.383 | 815.8 | 98.7 | 894.5 | 67.0% | 0 |
| `node-express_postgres_k8s-pod_500m+500m` | node-express | postgres | durable | k8s-pod | 500m+500m | 1075.1 | 13.62 | 36.63 | 0.434 | 0.423 | 820.7 | 49.1 | 239.6 | 81.9% | 0 |
| `java-spring_postgres_loopback_1000m` | java-spring | postgres | durable | loopback | 1000m | 1062.5 | 13.57 | 38.44 | 0.434 | 0.445 | 858.5 | 492.3 | 336.0 | 85.5% | 0 |
| `node-express_postgres_k8s-gke-sim_500m+500m` | node-express | postgres | durable | k8s-gke-sim | 500m+500m | 1024.0 | 14.33 | 47.06 | 0.422 | 0.420 | 891.1 | 51.2 | 242.4 | 77.0% | 0 |
| `rust-poem_postgres_k8s-gke-sim_500m+500m` | rust-poem | postgres | durable | k8s-gke-sim | 500m+500m | 992.7 | 13.14 | 48.57 | 0.120 | 0.471 | 629.3 | 8.0 | 378.7 | 64.6% | 0 |
| `go-stdlib-cgo_sqlite_loopback_500m` | go-stdlib-cgo | sqlite | durable | loopback | 500m | 948.0 | 5.75 | 74.19 | 0.363 | 0.000 | 389.2 | 49.6 | 0.0 | 36.6% | 0 |
| `node-nestjs_postgres_loopback_1000m` | node-nestjs | postgres | durable | loopback | 1000m | 943.0 | 15.82 | 37.62 | 0.411 | 0.505 | 988.1 | 186.1 | 231.9 | 83.9% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | durable | loopback | 500m | 929.5 | 5.85 | 81.45 | 0.394 | 0.000 | 428.9 | 29.0 | 0.0 | 37.0% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | durable | loopback | 500m | 929.3 | 7.58 | 37.65 | 0.308 | 0.000 | 332.0 | 24.4 | 0.0 | 32.8% | 0 |
| `go-gin_mysql_loopback_1000m` | go-gin | mysql | durable | loopback | 1000m | 929.0 | 13.16 | 85.64 | 0.191 | 0.493 | 748.7 | 8.6 | 817.6 | 69.8% | 0 |
| `go-stdlib_mysql_loopback_1000m` | go-stdlib | mysql | durable | loopback | 1000m | 922.4 | 13.07 | 84.99 | 0.183 | 0.472 | 719.4 | 8.1 | 895.6 | 68.6% | 0 |
| `node-express_sqlite_loopback_500m` | node-express | sqlite | durable | loopback | 500m | 906.0 | 8.31 | 56.24 | 0.426 | 0.000 | 482.6 | 50.3 | 0.0 | 41.1% | 0 |
| `go-stdlib_mysql_k8s-pod_500m+500m` | go-stdlib | mysql | durable | k8s-pod | 500m+500m | 819.0 | 15.05 | 103.56 | 0.176 | 0.436 | 764.0 | 8.1 | 873.0 | 66.6% | 0 |
| `rust-poem_mysql_loopback_1000m` | rust-poem | mysql | durable | loopback | 1000m | 810.8 | 17.09 | 105.92 | 0.110 | 0.460 | 736.2 | 7.8 | 961.6 | 64.4% | 0 |
| `go-stdlib_mysql_k8s-gke-sim_500m+500m` | go-stdlib | mysql | durable | k8s-gke-sim | 500m+500m | 764.4 | 16.15 | 114.93 | 0.191 | 0.456 | 845.9 | 8.3 | 794.6 | 68.7% | 0 |
| `rust-poem_mysql_k8s-gke-sim_500m+500m` | rust-poem | mysql | durable | k8s-gke-sim | 500m+500m | 730.1 | 19.02 | 124.70 | 0.114 | 0.438 | 793.5 | 8.8 | 911.8 | 63.8% | 0 |
| `node-express_mysql_loopback_1000m` | node-express | mysql | durable | loopback | 1000m | 678.0 | 17.14 | 116.14 | 0.327 | 0.395 | 1085.0 | 124.4 | 1059.9 | 67.5% | 0 |
| `java-spring_mysql_loopback_1000m` | java-spring | mysql | durable | loopback | 1000m | 660.2 | 21.37 | 98.07 | 0.509 | 0.410 | 1412.4 | 493.4 | 965.7 | 82.8% | 0 |
| `rust-poem_mysql_k8s-pod_500m+500m` | rust-poem | mysql | durable | k8s-pod | 500m+500m | 643.4 | 17.61 | 161.35 | 0.111 | 0.424 | 832.5 | 5.9 | 947.0 | 59.6% | 0 |
| `node-nestjs_mysql_loopback_1000m` | node-nestjs | mysql | durable | loopback | 1000m | 549.5 | 25.17 | 121.71 | 0.453 | 0.447 | 1671.3 | 183.0 | 1025.5 | 76.4% | 0 |
| `node-express-mongo_mongodb_loopback_1000m` | node-express-mongo | mongodb | durable | loopback | 1000m | 392.2 | 36.24 | 98.91 | 0.273 | 0.724 | 2749.7 | 206.2 | 358.8 | 73.9% | 0 |
| `rust-poem-rusqlite_sqlite-full_loopback_1000m` | rust-poem-rusqlite | sqlite | full | loopback | 1000m | 221.6 | 71.20 | 96.63 | 0.156 | 0.000 | 705.4 | 44.2 | 0.0 | 21.1% | 0 |
| `go-stdlib_sqlite-full_loopback_1000m` | go-stdlib | sqlite | full | loopback | 1000m | 217.9 | 53.09 | 313.64 | 0.196 | 0.000 | 908.5 | 27.0 | 0.0 | 24.4% | 0 |
| `go-stdlib-cgo_sqlite-full_loopback_1000m` | go-stdlib-cgo | sqlite | full | loopback | 1000m | 214.0 | 53.66 | 305.26 | 0.175 | 0.000 | 829.6 | 48.4 | 0.0 | 22.4% | 0 |
| `rust-poem_sqlite-full_loopback_1000m` | rust-poem | sqlite | full | loopback | 1000m | 212.0 | 73.73 | 115.31 | 0.158 | 0.000 | 742.9 | 24.8 | 0.0 | 23.1% | 0 |

## Scenario: `tx_orders`

| Run | Stack | DB | Mode | Net | Pod Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Anon (MB) | DB Mem (MB) | VM CPU % | Errs |
|---|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `rust-poem-rusqlite_sqlite-batch_loopback_1000m` | rust-poem-rusqlite | sqlite | batch | loopback | 1000m | 3099.0 | 4.62 | 41.98 | 0.327 | 0.000 | 109.3 | 62.3 | 0.0 | 42.1% | 0 |
| `go-stdlib-cgo_sqlite-batch_loopback_1000m` | go-stdlib-cgo | sqlite | batch | loopback | 1000m | 2632.7 | 6.05 | 15.01 | 0.549 | 0.000 | 212.3 | 64.4 | 0.0 | 48.1% | 0 |
| `rust-poem-rusqlite_sqlite-batch-full_loopback_1000m` | rust-poem-rusqlite | sqlite | batch-full | loopback | 1000m | 2159.6 | 10.78 | 18.77 | 0.275 | 0.000 | 130.1 | 55.7 | 0.0 | 39.3% | 0 |
| `rust-poem_sqlite-batch_loopback_1000m` | rust-poem | sqlite | batch | loopback | 1000m | 2108.0 | 6.46 | 18.97 | 0.378 | 0.000 | 182.7 | 38.0 | 0.0 | 37.9% | 0 |
| `go-stdlib_sqlite-batch_loopback_1000m` | go-stdlib | sqlite | batch | loopback | 1000m | 1969.1 | 6.79 | 58.50 | 0.473 | 0.000 | 245.9 | 43.3 | 0.0 | 47.6% | 0 |
| `rust-poem-rusqlite_sqlite_loopback_1000m` | rust-poem-rusqlite | sqlite | durable | loopback | 1000m | 1860.4 | 6.66 | 34.77 | 0.507 | 0.000 | 276.8 | 78.6 | 0.0 | 50.7% | 0 |
| `rust-poem_sqlite-batch-full_loopback_1000m` | rust-poem | sqlite | batch-full | loopback | 1000m | 1845.0 | 12.67 | 22.08 | 0.369 | 0.000 | 204.5 | 34.0 | 0.0 | 41.0% | 0 |
| `go-stdlib-cgo_sqlite-batch-full_loopback_1000m` | go-stdlib-cgo | sqlite | batch-full | loopback | 1000m | 1827.1 | 12.27 | 21.96 | 0.429 | 0.000 | 238.8 | 58.7 | 0.0 | 45.2% | 0 |
| `go-stdlib_sqlite-batch-full_loopback_1000m` | go-stdlib | sqlite | batch-full | loopback | 1000m | 1812.0 | 12.43 | 22.08 | 0.450 | 0.000 | 252.6 | 37.4 | 0.0 | 45.0% | 0 |
| `node-express_sqlite_loopback_1000m` | node-express | sqlite | durable | loopback | 1000m | 1728.6 | 9.67 | 34.44 | 0.629 | 0.000 | 376.8 | 76.0 | 0.0 | 53.9% | 0 |
| `node-nestjs_sqlite_loopback_1000m` | node-nestjs | sqlite | durable | loopback | 1000m | 1496.6 | 11.86 | 39.65 | 0.676 | 0.000 | 468.1 | 97.1 | 0.0 | 58.4% | 0 |
| `rust-poem_mysql-async_loopback_1000m` | rust-poem | mysql | async | loopback | 1000m | 1417.3 | 11.40 | 124.31 | 0.247 | 0.626 | 629.3 | 5.0 | 967.4 | 76.2% | 0 |
| `go-stdlib-cgo_sqlite_loopback_1000m` | go-stdlib-cgo | sqlite | durable | loopback | 1000m | 1355.6 | 8.31 | 54.87 | 0.598 | 0.000 | 445.7 | 52.4 | 0.0 | 51.4% | 0 |
| `rust-poem-rusqlite_sqlite_loopback_500m` | rust-poem-rusqlite | sqlite | durable | loopback | 500m | 1280.7 | 9.32 | 48.24 | 0.364 | 0.000 | 293.8 | 62.1 | 0.0 | 42.1% | 0 |
| `rust-poem_postgres-async_loopback_1000m` | rust-poem | postgres | async | loopback | 1000m | 1222.8 | 15.28 | 54.84 | 0.231 | 0.740 | 818.2 | 5.1 | 377.5 | 74.3% | 0 |
| `go-stdlib_mysql-async_loopback_1000m` | go-stdlib | mysql | async | loopback | 1000m | 1209.6 | 12.96 | 122.98 | 0.299 | 0.590 | 751.6 | 8.1 | 879.4 | 73.7% | 0 |
| `node-express_sqlite_loopback_500m` | node-express | sqlite | durable | loopback | 500m | 1153.6 | 10.36 | 65.89 | 0.435 | 0.000 | 388.4 | 57.3 | 0.0 | 40.6% | 0 |
| `rust-poem_mysql_loopback_1000m` | rust-poem | mysql | durable | loopback | 1000m | 1082.5 | 18.12 | 123.95 | 0.189 | 0.573 | 713.6 | 7.8 | 972.0 | 76.0% | 0 |
| `go-stdlib_postgres-async_loopback_1000m` | go-stdlib | postgres | async | loopback | 1000m | 1077.8 | 15.65 | 65.53 | 0.324 | 0.668 | 940.6 | 8.9 | 209.1 | 73.0% | 0 |
| `rust-poem_postgres_loopback_1000m` | rust-poem | postgres | durable | loopback | 1000m | 1076.2 | 21.19 | 44.93 | 0.187 | 0.693 | 886.3 | 6.9 | 379.1 | 78.8% | 0 |
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | durable | loopback | 1000m | 1035.0 | 10.65 | 231.25 | 0.534 | 0.000 | 515.8 | 29.4 | 0.0 | 50.0% | 0 |
| `go-gin_mysql_loopback_1000m` | go-gin | mysql | durable | loopback | 1000m | 984.7 | 20.21 | 115.03 | 0.255 | 0.575 | 862.5 | 8.8 | 824.7 | 76.7% | 0 |
| `node-express_postgres-async_loopback_1000m` | node-express | postgres | async | loopback | 1000m | 973.8 | 19.06 | 57.97 | 0.452 | 0.536 | 1030.1 | 91.9 | 284.9 | 71.5% | 0 |
| `go-stdlib_mysql_loopback_1000m` | go-stdlib | mysql | durable | loopback | 1000m | 971.1 | 20.69 | 126.96 | 0.255 | 0.577 | 869.0 | 8.4 | 903.1 | 77.0% | 0 |
| `go-gin_sqlite_loopback_1000m` | go-gin | sqlite | durable | loopback | 1000m | 931.0 | 9.76 | 287.44 | 0.447 | 0.000 | 486.4 | 31.1 | 0.0 | 44.4% | 0 |
| `node-express_mysql-async_loopback_1000m` | node-express | mysql | async | loopback | 1000m | 924.9 | 20.92 | 123.22 | 0.495 | 0.460 | 1047.3 | 99.1 | 903.5 | 73.4% | 0 |
| `go-gin_postgres_loopback_1000m` | go-gin | postgres | durable | loopback | 1000m | 920.3 | 24.35 | 52.08 | 0.306 | 0.655 | 1070.0 | 9.8 | 218.3 | 82.7% | 0 |
| `go-stdlib_postgres_loopback_1000m` | go-stdlib | postgres | durable | loopback | 1000m | 919.6 | 24.50 | 53.90 | 0.300 | 0.657 | 1075.8 | 9.1 | 192.5 | 83.0% | 0 |
| `java-spring_postgres_loopback_1000m` | java-spring | postgres | durable | loopback | 1000m | 808.9 | 27.50 | 60.48 | 0.397 | 0.561 | 1213.2 | 492.9 | 340.1 | 84.4% | 0 |
| `rust-poem_mysql_k8s-pod_500m+500m` | rust-poem | mysql | durable | k8s-pod | 500m+500m | 797.3 | 26.50 | 98.23 | 0.159 | 0.488 | 811.6 | 5.9 | 956.6 | 68.6% | 0 |
| `node-express_postgres_loopback_1000m` | node-express | postgres | durable | loopback | 1000m | 797.0 | 28.26 | 57.71 | 0.405 | 0.552 | 1229.0 | 135.9 | 262.3 | 79.2% | 0 |
| `go-stdlib_postgres-tls_loopback-tls_1000m` | go-stdlib | postgres | tls | loopback-tls | 1000m | 773.5 | 28.05 | 61.59 | 0.288 | 0.687 | 1295.3 | 9.3 | 219.2 | 81.1% | 0 |
| `go-stdlib_mysql_k8s-pod_500m+500m` | go-stdlib | mysql | durable | k8s-pod | 500m+500m | 733.4 | 28.89 | 127.88 | 0.212 | 0.478 | 967.8 | 8.4 | 878.8 | 70.0% | 0 |
| `node-nestjs_mysql_loopback_1000m` | node-nestjs | mysql | durable | loopback | 1000m | 712.8 | 30.12 | 117.07 | 0.440 | 0.483 | 1329.3 | 183.3 | 1028.5 | 77.8% | 0 |
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | durable | loopback | 1000m | 706.0 | 11.68 | 119.81 | 0.269 | 0.000 | 388.8 | 32.5 | 0.0 | 37.9% | 0 |
| `go-stdlib-cgo_sqlite_loopback_500m` | go-stdlib-cgo | sqlite | durable | loopback | 500m | 703.1 | 11.26 | 265.04 | 0.333 | 0.000 | 488.2 | 49.7 | 0.0 | 33.0% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | durable | loopback | 500m | 684.7 | 14.17 | 139.92 | 0.279 | 0.000 | 416.6 | 25.0 | 0.0 | 32.6% | 0 |
| `rust-poem_mysql_k8s-gke-sim_500m+500m` | rust-poem | mysql | durable | k8s-gke-sim | 500m+500m | 670.6 | 28.41 | 135.88 | 0.154 | 0.483 | 973.6 | 8.8 | 918.9 | 67.8% | 0 |
| `rust-poem_postgres_k8s-pod_500m+500m` | rust-poem | postgres | durable | k8s-pod | 500m+500m | 649.3 | 33.91 | 78.77 | 0.128 | 0.478 | 976.5 | 6.2 | 374.4 | 63.9% | 0 |
| `java-spring_mysql_loopback_1000m` | java-spring | mysql | durable | loopback | 1000m | 647.0 | 33.05 | 122.55 | 0.509 | 0.461 | 1526.1 | 493.9 | 972.7 | 86.6% | 0 |
| `go-stdlib_postgres_k8s-pod_500m+500m` | go-stdlib | postgres | durable | k8s-pod | 500m+500m | 630.7 | 31.54 | 94.07 | 0.223 | 0.513 | 1166.7 | 9.0 | 190.8 | 64.4% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | durable | loopback | 500m | 612.7 | 15.39 | 340.81 | 0.314 | 0.000 | 532.2 | 29.5 | 0.0 | 36.7% | 0 |
| `node-express_postgres_k8s-pod_500m+500m` | node-express | postgres | durable | k8s-pod | 500m+500m | 611.7 | 37.84 | 89.87 | 0.371 | 0.472 | 1427.4 | 50.5 | 260.8 | 74.4% | 0 |
| `go-stdlib_mysql_k8s-gke-sim_500m+500m` | go-stdlib | mysql | durable | k8s-gke-sim | 500m+500m | 602.2 | 30.18 | 145.82 | 0.205 | 0.501 | 1171.1 | 8.9 | 799.2 | 64.1% | 0 |
| `node-express_mysql_loopback_1000m` | node-express | mysql | durable | loopback | 1000m | 598.8 | 35.25 | 148.71 | 0.412 | 0.525 | 1600.8 | 124.9 | 1064.1 | 79.0% | 0 |
| `rust-poem_postgres-async_k8s-gke-sim_500m+500m` | rust-poem | postgres | async | k8s-gke-sim | 500m+500m | 563.4 | 26.58 | 94.73 | 0.146 | 0.508 | 1160.7 | 8.0 | 377.1 | 52.7% | 0 |
| `node-nestjs_postgres_loopback_1000m` | node-nestjs | postgres | durable | loopback | 1000m | 558.1 | 40.00 | 84.84 | 0.386 | 0.589 | 1769.7 | 185.6 | 251.0 | 76.2% | 0 |
| `node-express_postgres_k8s-gke-sim_500m+500m` | node-express | postgres | durable | k8s-gke-sim | 500m+500m | 480.4 | 45.91 | 108.58 | 0.375 | 0.486 | 1847.6 | 53.9 | 264.8 | 73.2% | 0 |
| `rust-poem_postgres_k8s-gke-sim_500m+500m` | rust-poem | postgres | durable | k8s-gke-sim | 500m+500m | 476.5 | 43.87 | 110.99 | 0.105 | 0.472 | 1291.1 | 8.0 | 382.7 | 54.5% | 0 |
| `go-stdlib_postgres_k8s-gke-sim_500m+500m` | go-stdlib | postgres | durable | k8s-gke-sim | 500m+500m | 461.5 | 42.46 | 101.54 | 0.178 | 0.483 | 1524.6 | 9.7 | 198.8 | 58.8% | 0 |
| `node-express-mongo_mongodb_loopback_1000m` | node-express-mongo | mongodb | durable | loopback | 1000m | 255.2 | 92.79 | 175.93 | 0.311 | 0.686 | 3996.9 | 206.6 | 526.4 | 74.3% | 0 |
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
| `rust-poem_postgres_loopback_1000m` | rust-poem | postgres | durable | loopback | 1000m | 554.0 | 41.58 | 70.76 | 0.168 | 0.524 | 1287.2 | 7.6 | 385.1 | 75.2% | 0 |
| `node-express_postgres-async_loopback_1000m` | node-express | postgres | async | loopback | 1000m | 544.2 | 41.51 | 99.36 | 0.517 | 0.351 | 1646.7 | 126.5 | 273.4 | 65.7% | 0 |
| `rust-poem_mysql_loopback_1000m` | rust-poem | mysql | durable | loopback | 1000m | 543.3 | 40.17 | 154.69 | 0.155 | 0.389 | 1061.5 | 8.5 | 977.5 | 66.2% | 0 |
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
| `rust-poem_mysql_k8s-gke-sim_500m+500m` | rust-poem | mysql | durable | k8s-gke-sim | 500m+500m | 485.5 | 45.76 | 142.25 | 0.164 | 0.418 | 1280.6 | 8.8 | 923.8 | 70.7% | 0 |
| `rust-poem_postgres_k8s-gke-sim_500m+500m` | rust-poem | postgres | durable | k8s-gke-sim | 500m+500m | 480.6 | 47.68 | 96.11 | 0.161 | 0.479 | 1369.1 | 8.0 | 386.1 | 69.8% | 0 |
| `go-stdlib_mysql_k8s-gke-sim_500m+500m` | go-stdlib | mysql | durable | k8s-gke-sim | 500m+500m | 468.1 | 46.74 | 144.67 | 0.237 | 0.449 | 1536.9 | 9.0 | 803.0 | 76.8% | 0 |
| `go-stdlib_postgres_k8s-gke-sim_500m+500m` | go-stdlib | postgres | durable | k8s-gke-sim | 500m+500m | 440.7 | 48.36 | 95.90 | 0.245 | 0.474 | 1694.3 | 10.4 | 201.2 | 75.8% | 0 |
| `node-express_postgres_loopback_1000m` | node-express | postgres | durable | loopback | 1000m | 428.3 | 53.24 | 109.36 | 0.474 | 0.409 | 2107.4 | 151.1 | 265.0 | 78.5% | 0 |
| `node-express_mysql_loopback_1000m` | node-express | mysql | durable | loopback | 1000m | 373.8 | 55.81 | 198.69 | 0.460 | 0.348 | 2161.6 | 145.2 | 1066.0 | 69.9% | 0 |
| `node-nestjs_mysql_loopback_1000m` | node-nestjs | mysql | durable | loopback | 1000m | 373.7 | 58.99 | 171.84 | 0.486 | 0.360 | 2298.8 | 195.8 | 1030.3 | 75.4% | 0 |
| `node-express_postgres_k8s-pod_500m+500m` | node-express | postgres | durable | k8s-pod | 500m+500m | 360.3 | 60.41 | 152.80 | 0.475 | 0.317 | 2264.3 | 80.4 | 263.2 | 70.8% | 0 |
| `node-nestjs_postgres_loopback_1000m` | node-nestjs | postgres | durable | loopback | 1000m | 357.9 | 63.84 | 126.01 | 0.480 | 0.465 | 2680.7 | 202.7 | 253.0 | 79.0% | 0 |
| `java-spring_postgres_loopback_1000m` | java-spring | postgres | durable | loopback | 1000m | 356.9 | 64.16 | 117.56 | 0.671 | 0.320 | 2817.6 | 502.1 | 342.3 | 84.6% | 0 |
| `node-express_postgres_k8s-gke-sim_500m+500m` | node-express | postgres | durable | k8s-gke-sim | 500m+500m | 316.1 | 70.70 | 148.35 | 0.465 | 0.316 | 2641.0 | 76.6 | 267.1 | 70.2% | 0 |
| `java-spring_mysql_loopback_1000m` | java-spring | mysql | durable | loopback | 1000m | 269.6 | 81.68 | 225.17 | 0.672 | 0.312 | 3760.6 | 509.0 | 975.4 | 88.3% | 0 |
| `node-express-mongo_mongodb_loopback_1000m` | node-express-mongo | mongodb | durable | loopback | 1000m | 181.1 | 120.47 | 249.04 | 0.361 | 0.625 | 5579.6 | 225.8 | 376.5 | 74.1% | 5 |
| `go-stdlib-cgo_sqlite_loopback_500m` | go-stdlib-cgo | sqlite | durable | loopback | 500m | 37.8 | 421.28 | 2502.44 | 0.036 | 0.000 | 975.9 | 49.6 | 0.0 | 10.3% | 0 |
| `go-stdlib-cgo_sqlite_loopback_1000m` | go-stdlib-cgo | sqlite | durable | loopback | 1000m | 37.8 | 447.52 | 3009.76 | 0.036 | 0.000 | 978.2 | 60.2 | 0.0 | 11.8% | 0 |
| `go-stdlib_sqlite-batch_loopback_1000m` | go-stdlib | sqlite | batch | loopback | 1000m | 37.8 | 421.82 | 2747.03 | 0.038 | 0.000 | 1042.4 | 43.1 | 0.0 | 11.4% | 0 |
| `go-stdlib-cgo_sqlite-batch_loopback_1000m` | go-stdlib-cgo | sqlite | batch | loopback | 1000m | 37.8 | 424.28 | 2764.93 | 0.038 | 0.000 | 1023.5 | 64.4 | 0.0 | 11.4% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | durable | loopback | 500m | 37.7 | 447.12 | 2628.07 | 0.039 | 0.000 | 1059.6 | 29.3 | 0.0 | 10.0% | 0 |
| `go-gin_sqlite_loopback_1000m` | go-gin | sqlite | durable | loopback | 1000m | 37.7 | 421.06 | 2473.81 | 0.038 | 0.000 | 1008.5 | 31.2 | 0.0 | 10.0% | 0 |
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | durable | loopback | 1000m | 37.6 | 421.44 | 2884.52 | 0.038 | 0.000 | 1035.2 | 31.2 | 0.0 | 16.4% | 0 |
| `rust-poem_sqlite-batch_loopback_1000m` | rust-poem | sqlite | batch | loopback | 1000m | 36.7 | 636.21 | 815.90 | 0.029 | 0.000 | 814.9 | 38.5 | 0.0 | 10.5% | 0 |
| `rust-poem-rusqlite_sqlite_loopback_500m` | rust-poem-rusqlite | sqlite | durable | loopback | 500m | 36.6 | 628.85 | 988.15 | 0.024 | 0.000 | 670.7 | 62.2 | 0.0 | 10.1% | 0 |
| `rust-poem-rusqlite_sqlite_loopback_1000m` | rust-poem-rusqlite | sqlite | durable | loopback | 1000m | 36.6 | 632.03 | 901.70 | 0.025 | 0.000 | 693.9 | 78.6 | 0.0 | 10.7% | 0 |
| `rust-poem-rusqlite_sqlite-batch_loopback_1000m` | rust-poem-rusqlite | sqlite | batch | loopback | 1000m | 36.5 | 629.96 | 938.67 | 0.024 | 0.000 | 669.9 | 62.4 | 0.0 | 11.7% | 0 |
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | durable | loopback | 1000m | 36.2 | 635.35 | 964.39 | 0.027 | 0.000 | 750.8 | 32.8 | 0.0 | 9.4% | 0 |
| `node-express_sqlite_loopback_1000m` | node-express | sqlite | durable | loopback | 1000m | 36.1 | 645.89 | 808.33 | 0.076 | 0.000 | 2160.6 | 77.9 | 0.0 | 12.5% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | durable | loopback | 500m | 35.9 | 636.64 | 1020.23 | 0.028 | 0.000 | 792.1 | 25.2 | 0.0 | 10.9% | 0 |
| `node-express_sqlite_loopback_500m` | node-express | sqlite | durable | loopback | 500m | 35.8 | 647.51 | 837.27 | 0.084 | 0.000 | 2419.1 | 74.2 | 0.0 | 13.1% | 0 |
| `node-nestjs_sqlite_loopback_1000m` | node-nestjs | sqlite | durable | loopback | 1000m | 35.8 | 645.01 | 854.93 | 0.091 | 0.000 | 2568.4 | 108.8 | 0.0 | 12.8% | 0 |
| `go-stdlib-cgo_sqlite-batch-full_loopback_1000m` | go-stdlib-cgo | sqlite | batch-full | loopback | 1000m | 32.9 | 452.98 | 3300.53 | 0.050 | 0.000 | 1546.2 | 58.6 | 0.0 | 13.8% | 0 |
| `go-stdlib_sqlite-batch-full_loopback_1000m` | go-stdlib | sqlite | batch-full | loopback | 1000m | 32.9 | 481.53 | 3177.76 | 0.051 | 0.000 | 1565.3 | 37.5 | 0.0 | 14.1% | 0 |
| `go-stdlib_sqlite-full_loopback_1000m` | go-stdlib | sqlite | full | loopback | 1000m | 32.8 | 485.64 | 3120.52 | 0.051 | 0.000 | 1582.8 | 27.3 | 0.0 | 15.4% | 0 |
| `go-stdlib-cgo_sqlite-full_loopback_1000m` | go-stdlib-cgo | sqlite | full | loopback | 1000m | 32.7 | 513.87 | 3240.43 | 0.051 | 0.000 | 1586.3 | 48.2 | 0.0 | 14.9% | 0 |
| `rust-poem-rusqlite_sqlite-full_loopback_1000m` | rust-poem-rusqlite | sqlite | full | loopback | 1000m | 31.7 | 721.52 | 1167.38 | 0.036 | 0.000 | 1141.4 | 44.2 | 0.0 | 13.2% | 0 |
| `rust-poem_sqlite-batch-full_loopback_1000m` | rust-poem | sqlite | batch-full | loopback | 1000m | 31.7 | 733.14 | 985.14 | 0.040 | 0.000 | 1294.1 | 34.3 | 0.0 | 13.1% | 0 |
| `rust-poem_sqlite-full_loopback_1000m` | rust-poem | sqlite | full | loopback | 1000m | 31.2 | 730.92 | 1195.53 | 0.040 | 0.000 | 1314.0 | 25.0 | 0.0 | 14.6% | 0 |
| `rust-poem-rusqlite_sqlite-batch-full_loopback_1000m` | rust-poem-rusqlite | sqlite | batch-full | loopback | 1000m | 29.2 | 792.30 | 1112.34 | 0.038 | 0.000 | 1347.8 | 55.8 | 0.0 | 14.7% | 0 |

## Scenario: `image_upload`

| Run | Stack | DB | Mode | Net | Pod Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Anon (MB) | DB Mem (MB) | VM CPU % | Errs |
|---|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `go-stdlib_postgres-async_loopback_1000m` | go-stdlib | postgres | async | loopback | 1000m | 466.5 | 5.77 | 34.41 | 0.350 | 0.066 | 909.5 | 8.8 | 202.9 | 43.9% | 0 |
| `go-gin_sqlite_loopback_1000m` | go-gin | sqlite | durable | loopback | 1000m | 349.7 | 5.24 | 42.76 | 0.299 | 0.000 | 873.1 | 33.4 | 0.0 | 38.6% | 0 |
| `node-express_postgres-async_loopback_1000m` | node-express | postgres | async | loopback | 1000m | 290.4 | 11.70 | 47.92 | 0.403 | 0.053 | 1598.2 | 192.0 | 217.6 | 48.1% | 0 |
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | durable | loopback | 1000m | 286.6 | 12.22 | 74.72 | 0.431 | 0.000 | 1521.5 | 42.3 | 0.0 | 39.5% | 0 |
| `rust-poem_postgres_loopback_1000m` | rust-poem | postgres | durable | loopback | 1000m | 271.7 | 14.18 | 337.16 | 0.377 | 0.109 | 1817.3 | 16.4 | 389.0 | 50.0% | 0 |
| `rust-poem_mysql-async_loopback_1000m` | rust-poem | mysql | async | loopback | 1000m | 268.1 | 12.99 | 230.14 | 0.397 | 0.089 | 1814.3 | 5.8 | 943.9 | 41.8% | 0 |
| `go-stdlib-cgo_sqlite_loopback_500m` | go-stdlib-cgo | sqlite | durable | loopback | 500m | 264.1 | 9.54 | 136.84 | 0.245 | 0.000 | 941.0 | 50.2 | 0.0 | 35.6% | 0 |
| `java-spring_postgres_loopback_1000m` | java-spring | postgres | durable | loopback | 1000m | 264.0 | 13.74 | 853.11 | 0.356 | 0.091 | 1718.0 | 503.2 | 333.7 | 49.5% | 0 |
| `node-nestjs_sqlite_loopback_1000m` | node-nestjs | sqlite | durable | loopback | 1000m | 256.0 | 14.95 | 224.94 | 0.608 | 0.000 | 2514.8 | 145.5 | 0.0 | 51.4% | 0 |
| `rust-poem-rusqlite_sqlite_loopback_1000m` | rust-poem-rusqlite | sqlite | durable | loopback | 1000m | 255.6 | 15.86 | 355.19 | 0.420 | 0.000 | 1673.0 | 85.5 | 0.0 | 46.6% | 0 |
| `node-express_postgres_loopback_1000m` | node-express | postgres | durable | loopback | 1000m | 253.1 | 15.35 | 398.36 | 0.387 | 0.086 | 1902.4 | 168.9 | 215.2 | 50.6% | 0 |
| `go-stdlib_mysql_loopback_1000m` | go-stdlib | mysql | durable | loopback | 1000m | 250.6 | 11.77 | 188.41 | 0.195 | 0.110 | 1259.1 | 9.2 | 885.0 | 39.2% | 0 |
| `go-stdlib_postgres_k8s-pod_500m+500m` | go-stdlib | postgres | durable | k8s-pod | 500m+500m | 250.2 | 12.35 | 444.45 | 0.221 | 0.086 | 1260.7 | 9.4 | 196.9 | 43.4% | 0 |
| `rust-poem_postgres-async_loopback_1000m` | rust-poem | postgres | async | loopback | 1000m | 249.7 | 12.59 | 417.67 | 0.356 | 0.057 | 1688.2 | 6.1 | 382.6 | 43.0% | 0 |
| `node-express_mysql-async_loopback_1000m` | node-express | mysql | async | loopback | 1000m | 249.5 | 11.02 | 783.13 | 0.371 | 0.066 | 1808.7 | 197.8 | 865.0 | 40.6% | 0 |
| `go-stdlib_mysql-async_loopback_1000m` | go-stdlib | mysql | async | loopback | 1000m | 245.6 | 6.64 | 355.92 | 0.186 | 0.066 | 1043.4 | 8.7 | 855.0 | 33.0% | 0 |
| `go-stdlib_postgres_loopback_1000m` | go-stdlib | postgres | durable | loopback | 1000m | 242.1 | 10.52 | 333.89 | 0.191 | 0.081 | 1161.0 | 9.2 | 203.9 | 37.7% | 0 |
| `node-express_sqlite_loopback_1000m` | node-express | sqlite | durable | loopback | 1000m | 239.2 | 10.74 | 509.54 | 0.447 | 0.000 | 1890.7 | 110.9 | 0.0 | 39.3% | 0 |
| `rust-poem_postgres-async_k8s-gke-sim_500m+500m` | rust-poem | postgres | async | k8s-gke-sim | 500m+500m | 229.7 | 13.19 | 103.69 | 0.338 | 0.075 | 1842.9 | 8.3 | 374.9 | 39.5% | 0 |
| `node-nestjs_postgres_loopback_1000m` | node-nestjs | postgres | durable | loopback | 1000m | 227.7 | 17.74 | 495.35 | 0.477 | 0.111 | 2620.1 | 208.3 | 211.2 | 53.5% | 0 |
| `java-spring_mysql_loopback_1000m` | java-spring | mysql | durable | loopback | 1000m | 221.3 | 18.43 | 457.24 | 0.435 | 0.126 | 2573.6 | 510.0 | 936.1 | 58.1% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | durable | loopback | 500m | 220.6 | 12.91 | 456.04 | 0.232 | 0.000 | 1067.5 | 30.2 | 0.0 | 35.7% | 0 |
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | durable | loopback | 1000m | 218.5 | 11.26 | 477.43 | 0.239 | 0.000 | 1116.7 | 31.3 | 0.0 | 35.0% | 0 |
| `go-stdlib_mysql_k8s-pod_500m+500m` | go-stdlib | mysql | durable | k8s-pod | 500m+500m | 216.3 | 13.01 | 300.02 | 0.183 | 0.108 | 1344.7 | 9.4 | 883.8 | 37.2% | 0 |
| `rust-poem_postgres_k8s-pod_500m+500m` | rust-poem | postgres | durable | k8s-pod | 500m+500m | 214.8 | 20.79 | 308.70 | 0.319 | 0.088 | 1987.4 | 8.7 | 380.9 | 50.1% | 0 |
| `go-stdlib-cgo_sqlite_loopback_1000m` | go-stdlib-cgo | sqlite | durable | loopback | 1000m | 214.6 | 9.62 | 610.21 | 0.208 | 0.000 | 994.8 | 60.7 | 0.0 | 31.8% | 0 |
| `go-gin_postgres_loopback_1000m` | go-gin | postgres | durable | loopback | 1000m | 205.4 | 14.68 | 498.29 | 0.262 | 0.082 | 1716.7 | 9.3 | 221.4 | 43.2% | 0 |
| `rust-poem-rusqlite_sqlite_loopback_500m` | rust-poem-rusqlite | sqlite | durable | loopback | 500m | 205.2 | 20.18 | 294.51 | 0.345 | 0.000 | 1723.2 | 65.7 | 0.0 | 40.3% | 0 |
| `go-stdlib_postgres_k8s-gke-sim_500m+500m` | go-stdlib | postgres | durable | k8s-gke-sim | 500m+500m | 204.0 | 12.69 | 351.24 | 0.179 | 0.081 | 1311.5 | 10.2 | 193.7 | 38.0% | 0 |
| `rust-poem_postgres_k8s-gke-sim_500m+500m` | rust-poem | postgres | durable | k8s-gke-sim | 500m+500m | 202.2 | 19.05 | 500.27 | 0.297 | 0.107 | 2084.7 | 15.5 | 388.7 | 46.1% | 0 |
| `rust-poem_mysql_loopback_1000m` | rust-poem | mysql | durable | loopback | 1000m | 201.8 | 16.78 | 759.24 | 0.285 | 0.111 | 2073.8 | 8.8 | 955.6 | 41.6% | 0 |
| `node-express_mysql_loopback_1000m` | node-express | mysql | durable | loopback | 1000m | 197.7 | 17.44 | 969.43 | 0.381 | 0.101 | 2488.1 | 175.8 | 1034.0 | 48.0% | 0 |
| `go-stdlib_mysql_k8s-gke-sim_500m+500m` | go-stdlib | mysql | durable | k8s-gke-sim | 500m+500m | 197.0 | 13.22 | 1282.10 | 0.163 | 0.097 | 1382.9 | 9.8 | 803.7 | 37.1% | 0 |
| `node-express_sqlite_loopback_500m` | node-express | sqlite | durable | loopback | 500m | 193.7 | 16.35 | 93.18 | 0.370 | 0.000 | 1975.2 | 97.9 | 0.0 | 34.2% | 0 |
| `rust-poem_mysql_k8s-gke-sim_500m+500m` | rust-poem | mysql | durable | k8s-gke-sim | 500m+500m | 191.3 | 19.84 | 366.44 | 0.280 | 0.120 | 2178.8 | 17.3 | 925.7 | 44.6% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | durable | loopback | 500m | 178.9 | 22.45 | 954.58 | 0.305 | 0.000 | 1762.1 | 25.9 | 0.0 | 32.6% | 0 |
| `go-gin_mysql_loopback_1000m` | go-gin | mysql | durable | loopback | 1000m | 178.2 | 15.44 | 503.93 | 0.227 | 0.092 | 1830.6 | 11.3 | 822.9 | 38.5% | 0 |
| `node-nestjs_mysql_loopback_1000m` | node-nestjs | mysql | durable | loopback | 1000m | 173.9 | 22.89 | 801.39 | 0.474 | 0.115 | 3492.6 | 254.2 | 994.9 | 55.1% | 0 |
| `node-express_postgres_k8s-gke-sim_500m+500m` | node-express | postgres | durable | k8s-gke-sim | 500m+500m | 171.7 | 24.00 | 179.22 | 0.376 | 0.082 | 2817.2 | 102.8 | 214.6 | 45.7% | 0 |
| `rust-poem_mysql_k8s-pod_500m+500m` | rust-poem | mysql | durable | k8s-pod | 500m+500m | 165.4 | 21.21 | 1222.00 | 0.256 | 0.110 | 2260.9 | 7.3 | 962.8 | 44.9% | 0 |
| `go-stdlib_sqlite-full_loopback_1000m` | go-stdlib | sqlite | full | loopback | 1000m | 152.1 | 31.53 | 524.25 | 0.210 | 0.000 | 1420.0 | 27.4 | 0.0 | 27.9% | 0 |
| `node-express-mongo_mongodb_loopback_1000m` | node-express-mongo | mongodb | durable | loopback | 1000m | 151.1 | 39.31 | 286.23 | 0.401 | 0.524 | 6233.2 | 266.5 | 523.8 | 70.9% | 0 |
| `rust-poem_sqlite-full_loopback_1000m` | rust-poem | sqlite | full | loopback | 1000m | 143.4 | 42.30 | 322.57 | 0.318 | 0.000 | 2217.2 | 30.5 | 0.0 | 38.8% | 0 |
| `node-express_postgres_k8s-pod_500m+500m` | node-express | postgres | durable | k8s-pod | 500m+500m | 135.6 | 23.97 | 948.64 | 0.318 | 0.063 | 2883.4 | 99.2 | 217.0 | 39.5% | 0 |
| `go-stdlib-cgo_sqlite-full_loopback_1000m` | go-stdlib-cgo | sqlite | full | loopback | 1000m | 134.7 | 31.45 | 547.21 | 0.187 | 0.000 | 1410.7 | 49.0 | 0.0 | 27.5% | 0 |
| `rust-poem-rusqlite_sqlite-full_loopback_1000m` | rust-poem-rusqlite | sqlite | full | loopback | 1000m | 130.1 | 35.34 | 2035.54 | 0.275 | 0.000 | 2157.9 | 50.9 | 0.0 | 37.1% | 0 |
