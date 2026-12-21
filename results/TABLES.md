# ManyBench Aggregated Results


## Scenario: `mixed_workload`

| Run | Stack | DB | Mode | Net | Pod Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Anon (MB) | DB Mem (MB) | VM CPU % | Errs |
|---|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `node-express_sqlite_loopback_1000m` | node-express | sqlite | durable | loopback | 1000m | 287.2 | 99.47 | 322.71 | 0.954 | 0.000 | 3350.0 | 67.9 | 0.0 | 57.4% | 0 |
| `node-nestjs_sqlite_loopback_1000m` | node-nestjs | sqlite | durable | loopback | 1000m | 273.1 | 105.05 | 320.42 | 0.962 | 0.000 | 3549.2 | 167.1 | 0.0 | 58.0% | 0 |
| `go-gin_postgres_loopback_1000m` | go-gin | postgres | durable | loopback | 1000m | 220.4 | 41.89 | 1969.91 | 0.082 | 0.924 | 4601.5 | 11.3 | 183.4 | 64.1% | 0 |
| `node-express_postgres_loopback_1000m` | node-express | postgres | durable | loopback | 1000m | 218.2 | 48.51 | 1810.29 | 0.126 | 0.882 | 4657.1 | 139.2 | 306.9 | 63.7% | 0 |
| `rust-poem_postgres_loopback_1000m` | rust-poem | postgres | durable | loopback | 1000m | 216.2 | 28.80 | 1985.40 | 0.045 | 0.941 | 4711.5 | 6.4 | 359.7 | 63.1% | 0 |
| `rust-poem_postgres-async_loopback_1000m` | rust-poem | postgres | async | loopback | 1000m | 212.6 | 14.82 | 2416.50 | 0.046 | 0.963 | 4792.8 | 5.0 | 349.5 | 62.3% | 0 |
| `node-express_postgres-async_loopback_1000m` | node-express | postgres | async | loopback | 1000m | 212.2 | 21.93 | 2399.05 | 0.135 | 0.869 | 4768.8 | 75.7 | 312.7 | 61.8% | 0 |
| `go-stdlib_postgres-tls_loopback-tls_1000m` | go-stdlib | postgres | tls | loopback-tls | 1000m | 209.6 | 46.52 | 2066.37 | 0.078 | 0.923 | 4821.2 | 11.8 | 279.8 | 64.3% | 0 |
| `go-stdlib_postgres-async_loopback_1000m` | go-stdlib | postgres | async | loopback | 1000m | 207.9 | 21.51 | 2415.48 | 0.074 | 0.931 | 4889.4 | 9.3 | 176.2 | 61.8% | 0 |
| `go-stdlib_postgres_loopback_1000m` | go-stdlib | postgres | durable | loopback | 1000m | 207.9 | 42.12 | 2088.29 | 0.073 | 0.928 | 4857.6 | 9.7 | 203.9 | 63.1% | 0 |
| `node-nestjs_postgres_loopback_1000m` | node-nestjs | postgres | durable | loopback | 1000m | 207.1 | 63.29 | 1969.66 | 0.179 | 0.813 | 4876.1 | 162.6 | 274.2 | 63.3% | 0 |
| `rust-poem_sqlite-full_loopback_1000m` | rust-poem | sqlite | full | loopback | 1000m | 200.3 | 103.69 | 971.64 | 0.987 | 0.000 | 5038.1 | 32.8 | 0.0 | 66.4% | 0 |
| `rust-poem_sqlite-batch_loopback_1000m` | rust-poem | sqlite | batch | loopback | 1000m | 195.3 | 104.86 | 1029.52 | 0.996 | 0.000 | 5150.3 | 32.5 | 0.0 | 58.9% | 0 |
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | durable | loopback | 1000m | 194.8 | 112.77 | 1016.68 | 0.992 | 0.000 | 5162.0 | 36.8 | 0.0 | 59.2% | 0 |
| `rust-poem_sqlite-batch-full_loopback_1000m` | rust-poem | sqlite | batch-full | loopback | 1000m | 191.9 | 102.97 | 991.95 | 0.993 | 0.000 | 5251.5 | 32.9 | 0.0 | 61.5% | 0 |
| `node-express_sqlite_loopback_500m` | node-express | sqlite | durable | loopback | 500m | 165.7 | 188.37 | 504.17 | 0.483 | 0.000 | 3008.0 | 67.3 | 0.0 | 36.6% | 0 |
| `java-spring_postgres_loopback_1000m` | java-spring | postgres | durable | loopback | 1000m | 143.5 | 73.12 | 2672.01 | 0.345 | 0.650 | 7011.7 | 501.6 | 379.8 | 62.7% | 0 |
| `node-express_postgres_k8s-pod_500m+500m` | node-express | postgres | durable | k8s-pod | 500m+500m | 130.4 | 94.15 | 3204.39 | 0.089 | 0.502 | 4594.5 | 74.8 | 320.5 | 42.5% | 0 |
| `go-stdlib_sqlite-full_loopback_1000m` | go-stdlib | sqlite | full | loopback | 1000m | 128.4 | 99.73 | 1704.72 | 0.988 | 0.000 | 7793.0 | 30.0 | 0.0 | 62.7% | 0 |
| `node-express_postgres_k8s-gke-sim_500m+500m` | node-express | postgres | durable | k8s-gke-sim | 500m+500m | 127.7 | 98.42 | 3007.57 | 0.096 | 0.501 | 4724.4 | 71.8 | 325.1 | 43.1% | 0 |
| `go-stdlib_sqlite-batch_loopback_1000m` | go-stdlib | sqlite | batch | loopback | 1000m | 127.3 | 96.11 | 1721.84 | 0.995 | 0.000 | 7854.1 | 30.4 | 0.0 | 58.3% | 0 |
| `go-stdlib_postgres_k8s-pod_500m+500m` | go-stdlib | postgres | durable | k8s-pod | 500m+500m | 124.6 | 99.97 | 3159.92 | 0.048 | 0.494 | 4471.6 | 10.2 | 285.6 | 39.8% | 0 |
| `go-gin_sqlite_loopback_1000m` | go-gin | sqlite | durable | loopback | 1000m | 123.2 | 99.98 | 1823.44 | 0.992 | 0.000 | 8114.4 | 37.5 | 0.0 | 60.0% | 0 |
| `go-stdlib_sqlite-batch-full_loopback_1000m` | go-stdlib | sqlite | batch-full | loopback | 1000m | 122.1 | 100.02 | 1839.95 | 0.985 | 0.000 | 8206.0 | 30.6 | 0.0 | 59.7% | 0 |
| `rust-poem_postgres_k8s-gke-sim_500m+500m` | rust-poem | postgres | durable | k8s-gke-sim | 500m+500m | 114.5 | 88.43 | 3892.69 | 0.026 | 0.499 | 4648.1 | 8.2 | 419.9 | 39.5% | 0 |
| `rust-poem_postgres_k8s-pod_500m+500m` | rust-poem | postgres | durable | k8s-pod | 500m+500m | 112.8 | 84.66 | 4012.59 | 0.023 | 0.491 | 4700.0 | 6.2 | 416.2 | 37.2% | 0 |
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | durable | loopback | 1000m | 109.6 | 105.68 | 1951.19 | 0.995 | 0.000 | 9138.2 | 33.6 | 0.0 | 58.8% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | durable | loopback | 500m | 108.7 | 205.13 | 1889.79 | 0.500 | 0.000 | 4637.5 | 32.5 | 0.0 | 33.0% | 0 |
| `rust-poem_postgres-async_k8s-gke-sim_500m+500m` | rust-poem | postgres | async | k8s-gke-sim | 500m+500m | 105.3 | 86.77 | 4570.77 | 0.030 | 0.496 | 5101.3 | 7.9 | 413.6 | 42.3% | 0 |
| `go-stdlib_postgres_k8s-gke-sim_500m+500m` | go-stdlib | postgres | durable | k8s-gke-sim | 500m+500m | 104.9 | 102.45 | 3812.47 | 0.044 | 0.500 | 5249.4 | 11.8 | 326.9 | 38.7% | 0 |
| `go-stdlib_mysql-async_loopback_1000m` | go-stdlib | mysql | async | loopback | 1000m | 87.7 | 56.08 | 6036.80 | 0.030 | 0.953 | 11295.6 | 8.0 | 868.1 | 63.7% | 0 |
| `go-stdlib_mysql_loopback_1000m` | go-stdlib | mysql | durable | loopback | 1000m | 86.7 | 69.78 | 6568.51 | 0.031 | 0.949 | 11465.4 | 8.4 | 882.3 | 65.7% | 0 |
| `node-nestjs_mysql_loopback_1000m` | node-nestjs | mysql | durable | loopback | 1000m | 84.5 | 84.61 | 6166.92 | 0.078 | 0.924 | 11995.1 | 179.4 | 1017.3 | 66.0% | 0 |
| `rust-poem_mysql_loopback_1000m` | rust-poem | mysql | durable | loopback | 1000m | 83.4 | 67.46 | 7750.77 | 0.022 | 0.929 | 11507.6 | 5.7 | 1045.8 | 65.3% | 0 |
| `node-express_mysql_loopback_1000m` | node-express | mysql | durable | loopback | 1000m | 83.2 | 77.44 | 6358.79 | 0.063 | 0.915 | 11857.7 | 123.4 | 1054.7 | 64.9% | 0 |
| `node-express_mysql-async_loopback_1000m` | node-express | mysql | async | loopback | 1000m | 79.0 | 53.58 | 8081.23 | 0.067 | 0.887 | 12395.7 | 52.1 | 871.8 | 62.0% | 0 |
| `go-gin_mysql_loopback_1000m` | go-gin | mysql | durable | loopback | 1000m | 76.6 | 67.58 | 6570.28 | 0.032 | 0.939 | 12835.9 | 8.6 | 875.6 | 65.9% | 0 |
| `rust-poem_mysql-async_loopback_1000m` | rust-poem | mysql | async | loopback | 1000m | 72.6 | 54.76 | 8019.33 | 0.020 | 0.929 | 13176.5 | 5.2 | 911.3 | 61.5% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | durable | loopback | 500m | 70.0 | 196.89 | 3296.51 | 0.496 | 0.000 | 7171.6 | 28.1 | 0.0 | 31.9% | 0 |
| `java-spring_mysql_loopback_1000m` | java-spring | mysql | durable | loopback | 1000m | 60.0 | 109.07 | 9372.70 | 0.231 | 0.732 | 16202.0 | 534.7 | 1062.6 | 62.3% | 0 |
| `rust-poem_mysql_k8s-gke-sim_500m+500m` | rust-poem | mysql | durable | k8s-gke-sim | 500m+500m | 45.0 | 159.19 | 13289.04 | 0.013 | 0.498 | 11485.6 | 9.8 | 923.2 | 38.4% | 0 |
| `rust-poem_mysql_k8s-pod_500m+500m` | rust-poem | mysql | durable | k8s-pod | 500m+500m | 43.0 | 128.03 | 12477.32 | 0.011 | 0.489 | 11930.2 | 5.9 | 896.7 | 39.2% | 0 |
| `go-stdlib_mysql_k8s-gke-sim_500m+500m` | go-stdlib | mysql | durable | k8s-gke-sim | 500m+500m | 41.7 | 184.93 | 12585.27 | 0.019 | 0.497 | 12598.1 | 9.1 | 808.3 | 36.9% | 0 |
| `go-stdlib_mysql_k8s-pod_500m+500m` | go-stdlib | mysql | durable | k8s-pod | 500m+500m | 38.6 | 196.27 | 9795.16 | 0.014 | 0.487 | 13396.4 | 8.5 | 856.7 | 38.3% | 0 |
| `node-express-mongo_mongodb_loopback_1000m` | node-express-mongo | mongodb | durable | loopback | 1000m | 20.7 | 339.12 | 17610.52 | 0.056 | 0.945 | 48838.4 | 152.5 | 555.8 | 59.6% | 0 |

## Scenario: `crud_read`

| Run | Stack | DB | Mode | Net | Pod Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Anon (MB) | DB Mem (MB) | VM CPU % | Errs |
|---|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | durable | loopback | 1000m | 11078.0 | 2.63 | 7.20 | 0.715 | 0.000 | 65.4 | 6.3 | 0.0 | 90.7% | 0 |
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | durable | loopback | 1000m | 7504.8 | 3.50 | 16.18 | 0.953 | 0.000 | 129.6 | 10.8 | 0.0 | 90.2% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | durable | loopback | 500m | 7086.1 | 2.73 | 28.53 | 0.490 | 0.000 | 70.2 | 6.8 | 0.0 | 60.9% | 0 |
| `go-gin_sqlite_loopback_1000m` | go-gin | sqlite | durable | loopback | 1000m | 7016.0 | 3.71 | 16.98 | 0.968 | 0.000 | 139.9 | 10.4 | 0.0 | 90.2% | 0 |
| `rust-poem_mysql_loopback_1000m` | rust-poem | mysql | durable | loopback | 1000m | 4487.4 | 6.08 | 21.99 | 0.381 | 0.551 | 213.8 | 3.2 | 330.6 | 90.7% | 0 |
| `go-stdlib_mysql_loopback_1000m` | go-stdlib | mysql | durable | loopback | 1000m | 4477.0 | 6.13 | 23.69 | 0.484 | 0.483 | 221.3 | 7.8 | 330.9 | 86.4% | 0 |
| `node-express_sqlite_loopback_1000m` | node-express | sqlite | durable | loopback | 1000m | 4367.6 | 6.60 | 15.39 | 0.751 | 0.000 | 175.4 | 49.6 | 0.0 | 73.4% | 0 |
| `go-gin_mysql_loopback_1000m` | go-gin | mysql | durable | loopback | 1000m | 4330.1 | 6.41 | 23.79 | 0.485 | 0.470 | 227.8 | 8.1 | 338.4 | 85.8% | 0 |
| `go-stdlib_mysql_k8s-pod_500m+500m` | go-stdlib | mysql | durable | k8s-pod | 500m+500m | 4009.9 | 6.93 | 24.99 | 0.478 | 0.475 | 237.7 | 8.2 | 338.6 | 86.6% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | durable | loopback | 500m | 3897.2 | 3.58 | 62.74 | 0.491 | 0.000 | 128.4 | 10.8 | 0.0 | 49.0% | 0 |
| `go-stdlib_postgres_loopback_1000m` | go-stdlib | postgres | durable | loopback | 1000m | 3881.8 | 6.84 | 28.92 | 0.497 | 0.472 | 257.2 | 8.1 | 208.7 | 84.7% | 0 |
| `rust-poem_postgres_loopback_1000m` | rust-poem | postgres | durable | loopback | 1000m | 3808.9 | 6.68 | 29.30 | 0.326 | 0.641 | 260.5 | 3.4 | 258.3 | 88.5% | 0 |
| `go-gin_postgres_loopback_1000m` | go-gin | postgres | durable | loopback | 1000m | 3787.4 | 7.07 | 29.51 | 0.513 | 0.466 | 264.1 | 9.9 | 211.8 | 85.4% | 0 |
| `go-stdlib_postgres_k8s-pod_500m+500m` | go-stdlib | postgres | durable | k8s-pod | 500m+500m | 3650.0 | 7.14 | 33.90 | 0.480 | 0.423 | 254.1 | 8.4 | 215.2 | 83.5% | 0 |
| `rust-poem_mysql_k8s-pod_500m+500m` | rust-poem | mysql | durable | k8s-pod | 500m+500m | 3611.6 | 7.52 | 29.35 | 0.332 | 0.492 | 228.0 | 3.9 | 339.9 | 83.0% | 0 |
| `go-stdlib_postgres-tls_loopback-tls_1000m` | go-stdlib | postgres | tls | loopback-tls | 1000m | 3345.2 | 7.69 | 32.58 | 0.462 | 0.516 | 298.8 | 9.6 | 218.3 | 84.0% | 0 |
| `go-stdlib_mysql_k8s-gke-sim_500m+500m` | go-stdlib | mysql | durable | k8s-gke-sim | 500m+500m | 3300.2 | 8.01 | 33.87 | 0.442 | 0.480 | 290.4 | 8.4 | 339.9 | 82.9% | 0 |
| `go-stdlib_postgres_k8s-gke-sim_500m+500m` | go-stdlib | postgres | durable | k8s-gke-sim | 500m+500m | 3157.4 | 8.42 | 38.22 | 0.456 | 0.482 | 306.6 | 9.7 | 205.0 | 83.6% | 0 |
| `rust-poem_postgres_k8s-pod_500m+500m` | rust-poem | postgres | durable | k8s-pod | 500m+500m | 2796.8 | 8.60 | 39.20 | 0.259 | 0.475 | 275.0 | 4.1 | 266.4 | 77.3% | 0 |
| `node-express_sqlite_loopback_500m` | node-express | sqlite | durable | loopback | 500m | 2718.5 | 6.74 | 44.93 | 0.501 | 0.000 | 184.4 | 48.4 | 0.0 | 47.6% | 0 |
| `node-express_postgres_loopback_1000m` | node-express | postgres | durable | loopback | 1000m | 2712.3 | 10.76 | 29.31 | 0.697 | 0.287 | 362.9 | 70.2 | 223.6 | 74.8% | 0 |
| `rust-poem_mysql_k8s-gke-sim_500m+500m` | rust-poem | mysql | durable | k8s-gke-sim | 500m+500m | 2686.4 | 9.16 | 43.51 | 0.301 | 0.483 | 301.2 | 5.0 | 335.6 | 78.5% | 0 |
| `node-express_mysql_loopback_1000m` | node-express | mysql | durable | loopback | 1000m | 2542.6 | 11.16 | 36.42 | 0.696 | 0.273 | 381.2 | 123.0 | 337.4 | 72.4% | 0 |
| `node-nestjs_sqlite_loopback_1000m` | node-nestjs | sqlite | durable | loopback | 1000m | 2188.9 | 12.88 | 34.77 | 0.871 | 0.000 | 405.6 | 145.4 | 0.0 | 68.3% | 0 |
| `rust-poem_postgres_k8s-gke-sim_500m+500m` | rust-poem | postgres | durable | k8s-gke-sim | 500m+500m | 2071.5 | 9.87 | 56.97 | 0.220 | 0.482 | 355.5 | 5.0 | 272.3 | 66.6% | 0 |
| `node-nestjs_mysql_loopback_1000m` | node-nestjs | mysql | durable | loopback | 1000m | 1909.9 | 15.03 | 44.27 | 0.771 | 0.203 | 520.4 | 151.6 | 330.2 | 72.5% | 0 |
| `node-express_postgres_k8s-pod_500m+500m` | node-express | postgres | durable | k8s-pod | 500m+500m | 1662.3 | 12.51 | 71.53 | 0.488 | 0.194 | 420.3 | 54.3 | 229.8 | 59.4% | 0 |
| `node-express_postgres_k8s-gke-sim_500m+500m` | node-express | postgres | durable | k8s-gke-sim | 500m+500m | 1343.6 | 14.95 | 82.53 | 0.501 | 0.224 | 539.4 | 55.1 | 233.8 | 55.6% | 0 |
| `node-nestjs_postgres_loopback_1000m` | node-nestjs | postgres | durable | loopback | 1000m | 1313.6 | 20.49 | 74.05 | 0.666 | 0.333 | 760.5 | 164.7 | 222.9 | 64.6% | 0 |
| `java-spring_mysql_loopback_1000m` | java-spring | mysql | durable | loopback | 1000m | 1049.9 | 20.05 | 95.18 | 0.880 | 0.115 | 964.3 | 487.1 | 331.4 | 66.6% | 0 |
| `java-spring_postgres_loopback_1000m` | java-spring | postgres | durable | loopback | 1000m | 1033.5 | 21.17 | 97.87 | 0.858 | 0.154 | 995.4 | 461.4 | 226.0 | 68.5% | 0 |
| `node-express-mongo_mongodb_loopback_1000m` | node-express-mongo | mongodb | durable | loopback | 1000m | 779.8 | 30.17 | 107.03 | 0.514 | 0.503 | 1330.2 | 126.5 | 239.2 | 66.4% | 0 |

## Scenario: `fts_search`

| Run | Stack | DB | Mode | Net | Pod Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Anon (MB) | DB Mem (MB) | VM CPU % | Errs |
|---|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `rust-poem_postgres_loopback_1000m` | rust-poem | postgres | durable | loopback | 1000m | 1430.1 | 11.19 | 64.47 | 0.221 | 0.759 | 694.3 | 3.4 | 293.3 | 72.9% | 0 |
| `go-stdlib_postgres_loopback_1000m` | go-stdlib | postgres | durable | loopback | 1000m | 1310.1 | 12.25 | 64.93 | 0.354 | 0.642 | 775.4 | 8.5 | 177.4 | 72.7% | 0 |
| `go-gin_postgres_loopback_1000m` | go-gin | postgres | durable | loopback | 1000m | 1259.6 | 13.43 | 63.31 | 0.386 | 0.599 | 798.7 | 10.1 | 177.1 | 73.5% | 0 |
| `node-express_postgres_k8s-pod_500m+500m` | node-express | postgres | durable | k8s-pod | 500m+500m | 1053.2 | 17.52 | 70.22 | 0.484 | 0.487 | 922.0 | 61.0 | 233.2 | 66.8% | 0 |
| `go-stdlib_postgres_k8s-pod_500m+500m` | go-stdlib | postgres | durable | k8s-pod | 500m+500m | 1013.3 | 14.52 | 80.94 | 0.286 | 0.504 | 800.1 | 8.6 | 175.6 | 61.8% | 0 |
| `node-express_sqlite_loopback_1000m` | node-express | sqlite | durable | loopback | 1000m | 1012.2 | 22.80 | 45.44 | 0.918 | 0.000 | 917.8 | 49.5 | 0.0 | 62.3% | 0 |
| `node-nestjs_sqlite_loopback_1000m` | node-nestjs | sqlite | durable | loopback | 1000m | 964.6 | 23.73 | 47.86 | 0.926 | 0.000 | 971.8 | 145.1 | 0.0 | 63.2% | 0 |
| `node-express_postgres_k8s-gke-sim_500m+500m` | node-express | postgres | durable | k8s-gke-sim | 500m+500m | 934.5 | 19.99 | 72.49 | 0.469 | 0.485 | 1045.1 | 52.6 | 236.6 | 70.2% | 0 |
| `go-stdlib_postgres_k8s-gke-sim_500m+500m` | go-stdlib | postgres | durable | k8s-gke-sim | 500m+500m | 922.9 | 13.97 | 84.93 | 0.271 | 0.498 | 859.9 | 8.8 | 183.6 | 58.3% | 0 |
| `node-express_postgres_loopback_1000m` | node-express | postgres | durable | loopback | 1000m | 905.7 | 16.35 | 179.73 | 0.372 | 0.617 | 1109.6 | 73.2 | 228.5 | 68.5% | 0 |
| `rust-poem_postgres_k8s-pod_500m+500m` | rust-poem | postgres | durable | k8s-pod | 500m+500m | 878.8 | 14.60 | 97.75 | 0.151 | 0.503 | 743.7 | 4.1 | 298.0 | 50.5% | 0 |
| `go-stdlib_postgres-tls_loopback-tls_1000m` | go-stdlib | postgres | tls | loopback-tls | 1000m | 865.9 | 14.19 | 176.73 | 0.258 | 0.732 | 1166.5 | 9.7 | 204.7 | 69.0% | 0 |
| `node-nestjs_postgres_loopback_1000m` | node-nestjs | postgres | durable | loopback | 1000m | 862.3 | 20.41 | 75.72 | 0.451 | 0.525 | 1154.1 | 163.4 | 224.7 | 68.5% | 0 |
| `rust-poem_postgres_k8s-gke-sim_500m+500m` | rust-poem | postgres | durable | k8s-gke-sim | 500m+500m | 756.0 | 15.88 | 94.54 | 0.146 | 0.497 | 868.7 | 5.6 | 304.8 | 52.5% | 0 |
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | durable | loopback | 1000m | 684.5 | 30.36 | 66.59 | 0.962 | 0.000 | 1460.5 | 7.3 | 0.0 | 61.5% | 0 |
| `java-spring_postgres_loopback_1000m` | java-spring | postgres | durable | loopback | 1000m | 578.2 | 30.53 | 117.04 | 0.721 | 0.275 | 1765.2 | 464.0 | 241.1 | 64.9% | 0 |
| `node-express_sqlite_loopback_500m` | node-express | sqlite | durable | loopback | 500m | 524.4 | 29.87 | 93.87 | 0.486 | 0.000 | 959.5 | 48.4 | 0.0 | 38.2% | 0 |
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | durable | loopback | 1000m | 455.2 | 45.38 | 174.39 | 0.987 | 0.000 | 2202.7 | 10.2 | 0.0 | 62.5% | 0 |
| `go-gin_sqlite_loopback_1000m` | go-gin | sqlite | durable | loopback | 1000m | 443.8 | 47.38 | 176.44 | 0.987 | 0.000 | 2253.9 | 10.9 | 0.0 | 62.3% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | durable | loopback | 500m | 339.2 | 88.78 | 100.82 | 0.477 | 0.000 | 1473.6 | 7.6 | 0.0 | 32.9% | 0 |
| `rust-poem_mysql_loopback_1000m` | rust-poem | mysql | durable | loopback | 1000m | 327.7 | 69.83 | 240.61 | 0.063 | 0.928 | 3078.5 | 3.2 | 367.6 | 64.2% | 0 |
| `go-stdlib_mysql_loopback_1000m` | go-stdlib | mysql | durable | loopback | 1000m | 316.3 | 75.06 | 203.51 | 0.099 | 0.888 | 3176.1 | 7.9 | 353.7 | 63.0% | 0 |
| `go-gin_mysql_loopback_1000m` | go-gin | mysql | durable | loopback | 1000m | 314.0 | 74.99 | 215.04 | 0.110 | 0.866 | 3204.2 | 7.9 | 358.1 | 62.4% | 0 |
| `node-nestjs_mysql_loopback_1000m` | node-nestjs | mysql | durable | loopback | 1000m | 307.7 | 75.59 | 236.70 | 0.143 | 0.848 | 3268.7 | 152.8 | 350.7 | 63.2% | 0 |
| `node-express_mysql_loopback_1000m` | node-express | mysql | durable | loopback | 1000m | 300.7 | 78.68 | 223.63 | 0.144 | 0.837 | 3338.5 | 124.9 | 355.6 | 63.5% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | durable | loopback | 500m | 225.4 | 96.73 | 309.35 | 0.490 | 0.000 | 2225.3 | 10.3 | 0.0 | 33.1% | 0 |
| `java-spring_mysql_loopback_1000m` | java-spring | mysql | durable | loopback | 1000m | 187.1 | 108.92 | 314.94 | 0.459 | 0.533 | 5465.3 | 491.4 | 353.3 | 60.6% | 0 |
| `rust-poem_mysql_k8s-pod_500m+500m` | rust-poem | mysql | durable | k8s-pod | 500m+500m | 173.0 | 109.16 | 465.22 | 0.036 | 0.505 | 3128.4 | 3.9 | 370.0 | 41.7% | 0 |
| `go-stdlib_mysql_k8s-pod_500m+500m` | go-stdlib | mysql | durable | k8s-pod | 500m+500m | 170.9 | 111.71 | 390.26 | 0.056 | 0.494 | 3301.9 | 8.2 | 358.4 | 40.6% | 0 |
| `go-stdlib_mysql_k8s-gke-sim_500m+500m` | go-stdlib | mysql | durable | k8s-gke-sim | 500m+500m | 163.2 | 110.34 | 428.38 | 0.061 | 0.510 | 3499.7 | 8.6 | 359.1 | 38.2% | 0 |
| `rust-poem_mysql_k8s-gke-sim_500m+500m` | rust-poem | mysql | durable | k8s-gke-sim | 500m+500m | 162.5 | 109.43 | 488.94 | 0.037 | 0.493 | 3351.1 | 5.7 | 370.1 | 39.9% | 0 |
| `node-express-mongo_mongodb_loopback_1000m` | node-express-mongo | mongodb | durable | loopback | 1000m | 108.1 | 196.94 | 490.31 | 0.124 | 0.893 | 9596.8 | 132.4 | 391.1 | 60.3% | 0 |

## Scenario: `join_report`

| Run | Stack | DB | Mode | Net | Pod Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Anon (MB) | DB Mem (MB) | VM CPU % | Errs |
|---|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `node-express_sqlite_loopback_1000m` | node-express | sqlite | durable | loopback | 1000m | 969.0 | 15.44 | 31.93 | 0.914 | 0.000 | 960.0 | 44.4 | 0.0 | 62.0% | 0 |
| `node-nestjs_sqlite_loopback_1000m` | node-nestjs | sqlite | durable | loopback | 1000m | 776.3 | 19.20 | 41.27 | 0.921 | 0.000 | 1209.9 | 146.4 | 0.0 | 61.8% | 0 |
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | durable | loopback | 1000m | 646.0 | 20.98 | 51.53 | 0.971 | 0.000 | 1545.3 | 9.1 | 0.0 | 63.0% | 0 |
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | durable | loopback | 1000m | 597.2 | 18.78 | 99.31 | 0.959 | 0.000 | 1667.8 | 10.9 | 0.0 | 63.8% | 0 |
| `go-gin_sqlite_loopback_1000m` | go-gin | sqlite | durable | loopback | 1000m | 571.1 | 18.39 | 89.16 | 0.970 | 0.000 | 1743.0 | 11.4 | 0.0 | 63.7% | 0 |
| `node-express_sqlite_loopback_500m` | node-express | sqlite | durable | loopback | 500m | 493.2 | 24.99 | 79.72 | 0.487 | 0.000 | 1016.8 | 45.1 | 0.0 | 38.9% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | durable | loopback | 500m | 338.6 | 48.81 | 89.99 | 0.488 | 0.000 | 1471.7 | 8.7 | 0.0 | 34.5% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | durable | loopback | 500m | 294.4 | 72.79 | 191.56 | 0.490 | 0.000 | 1701.3 | 10.8 | 0.0 | 34.8% | 0 |
| `rust-poem_postgres_loopback_1000m` | rust-poem | postgres | durable | loopback | 1000m | 258.2 | 68.38 | 147.86 | 0.086 | 0.899 | 3889.9 | 3.6 | 310.7 | 60.9% | 0 |
| `go-stdlib_postgres_loopback_1000m` | go-stdlib | postgres | durable | loopback | 1000m | 241.5 | 72.63 | 169.67 | 0.135 | 0.874 | 4177.5 | 8.4 | 172.9 | 61.4% | 0 |
| `go-stdlib_postgres-tls_loopback-tls_1000m` | go-stdlib | postgres | tls | loopback-tls | 1000m | 237.7 | 73.17 | 167.33 | 0.141 | 0.852 | 4286.8 | 9.0 | 177.9 | 61.5% | 0 |
| `node-express_postgres_loopback_1000m` | node-express | postgres | durable | loopback | 1000m | 235.3 | 75.75 | 157.74 | 0.192 | 0.799 | 4273.5 | 102.2 | 216.0 | 61.8% | 0 |
| `go-gin_postgres_loopback_1000m` | go-gin | postgres | durable | loopback | 1000m | 233.6 | 72.69 | 169.28 | 0.145 | 0.842 | 4331.8 | 9.1 | 174.7 | 62.9% | 0 |
| `node-nestjs_postgres_loopback_1000m` | node-nestjs | postgres | durable | loopback | 1000m | 193.4 | 86.91 | 188.48 | 0.263 | 0.721 | 5197.1 | 163.6 | 213.4 | 60.8% | 0 |
| `java-spring_postgres_loopback_1000m` | java-spring | postgres | durable | loopback | 1000m | 180.0 | 91.51 | 192.85 | 0.357 | 0.625 | 5568.5 | 474.7 | 245.4 | 64.0% | 0 |
| `rust-poem_mysql_loopback_1000m` | rust-poem | mysql | durable | loopback | 1000m | 165.3 | 98.71 | 194.04 | 0.053 | 0.922 | 6084.4 | 3.3 | 368.3 | 59.1% | 0 |
| `go-gin_mysql_loopback_1000m` | go-gin | mysql | durable | loopback | 1000m | 160.8 | 98.18 | 193.68 | 0.087 | 0.903 | 6274.5 | 8.2 | 358.5 | 59.4% | 0 |
| `go-stdlib_mysql_loopback_1000m` | go-stdlib | mysql | durable | loopback | 1000m | 160.4 | 97.98 | 195.10 | 0.081 | 0.889 | 6299.9 | 7.9 | 353.8 | 58.6% | 0 |
| `node-express_mysql_loopback_1000m` | node-express | mysql | durable | loopback | 1000m | 159.9 | 98.85 | 206.74 | 0.117 | 0.874 | 6317.4 | 126.5 | 355.8 | 59.1% | 0 |
| `node-nestjs_mysql_loopback_1000m` | node-nestjs | mysql | durable | loopback | 1000m | 155.4 | 99.05 | 203.87 | 0.125 | 0.862 | 6477.5 | 152.9 | 350.9 | 59.7% | 0 |
| `node-express_postgres_k8s-gke-sim_500m+500m` | node-express | postgres | durable | k8s-gke-sim | 500m+500m | 144.2 | 99.80 | 288.63 | 0.155 | 0.494 | 4619.3 | 53.2 | 222.0 | 44.8% | 0 |
| `node-express_postgres_k8s-pod_500m+500m` | node-express | postgres | durable | k8s-pod | 500m+500m | 143.8 | 101.57 | 271.39 | 0.150 | 0.504 | 4550.0 | 61.0 | 219.0 | 44.2% | 0 |
| `rust-poem_postgres_k8s-gke-sim_500m+500m` | rust-poem | postgres | durable | k8s-gke-sim | 500m+500m | 138.8 | 105.08 | 282.03 | 0.051 | 0.493 | 4053.4 | 6.2 | 324.3 | 38.9% | 0 |
| `java-spring_mysql_loopback_1000m` | java-spring | mysql | durable | loopback | 1000m | 138.5 | 105.30 | 288.82 | 0.258 | 0.738 | 7298.6 | 492.5 | 353.3 | 60.0% | 0 |
| `rust-poem_postgres_k8s-pod_500m+500m` | rust-poem | postgres | durable | k8s-pod | 500m+500m | 137.0 | 104.83 | 292.71 | 0.048 | 0.503 | 4022.7 | 4.2 | 315.3 | 36.5% | 0 |
| `go-stdlib_postgres_k8s-pod_500m+500m` | go-stdlib | postgres | durable | k8s-pod | 500m+500m | 132.6 | 105.57 | 284.95 | 0.073 | 0.488 | 4426.0 | 8.5 | 173.5 | 39.9% | 0 |
| `go-stdlib_postgres_k8s-gke-sim_500m+500m` | go-stdlib | postgres | durable | k8s-gke-sim | 500m+500m | 129.0 | 104.11 | 306.16 | 0.078 | 0.501 | 4627.6 | 8.7 | 176.3 | 39.0% | 0 |
| `rust-poem_mysql_k8s-pod_500m+500m` | rust-poem | mysql | durable | k8s-pod | 500m+500m | 86.7 | 192.43 | 399.00 | 0.030 | 0.505 | 6170.3 | 3.9 | 370.6 | 35.8% | 0 |
| `go-stdlib_mysql_k8s-pod_500m+500m` | go-stdlib | mysql | durable | k8s-pod | 500m+500m | 85.6 | 188.28 | 394.35 | 0.044 | 0.488 | 6473.1 | 8.4 | 358.5 | 36.7% | 0 |
| `rust-poem_mysql_k8s-gke-sim_500m+500m` | rust-poem | mysql | durable | k8s-gke-sim | 500m+500m | 85.2 | 195.67 | 395.74 | 0.030 | 0.488 | 6346.7 | 6.2 | 370.8 | 35.2% | 0 |
| `go-stdlib_mysql_k8s-gke-sim_500m+500m` | go-stdlib | mysql | durable | k8s-gke-sim | 500m+500m | 83.1 | 195.56 | 383.67 | 0.049 | 0.497 | 6748.3 | 8.9 | 359.5 | 39.1% | 0 |
| `node-express-mongo_mongodb_loopback_1000m` | node-express-mongo | mongodb | durable | loopback | 1000m | 35.8 | 436.19 | 627.49 | 0.274 | 0.733 | 28666.3 | 148.8 | 388.5 | 64.8% | 0 |

## Scenario: `analytics_report`

| Run | Stack | DB | Mode | Net | Pod Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Anon (MB) | DB Mem (MB) | VM CPU % | Errs |
|---|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `node-express_sqlite_loopback_1000m` | node-express | sqlite | durable | loopback | 1000m | 62.9 | 240.09 | 612.05 | 0.992 | 0.000 | 16071.4 | 44.5 | 0.0 | 57.8% | 0 |
| `node-nestjs_sqlite_loopback_1000m` | node-nestjs | sqlite | durable | loopback | 1000m | 57.0 | 276.25 | 556.12 | 0.975 | 0.000 | 17759.8 | 125.2 | 0.0 | 57.1% | 0 |
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | durable | loopback | 1000m | 47.3 | 331.20 | 415.46 | 1.000 | 0.000 | 21653.1 | 11.9 | 0.0 | 57.2% | 0 |
| `node-nestjs_postgres_loopback_1000m` | node-nestjs | postgres | durable | loopback | 1000m | 36.7 | 450.32 | 771.35 | 0.057 | 0.937 | 27752.8 | 94.7 | 216.4 | 59.1% | 0 |
| `node-express_sqlite_loopback_500m` | node-express | sqlite | durable | loopback | 500m | 30.3 | 492.25 | 2864.77 | 0.501 | 0.000 | 16737.3 | 45.1 | 0.0 | 34.1% | 0 |
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | durable | loopback | 1000m | 28.9 | 467.32 | 1511.45 | 0.988 | 0.000 | 34803.4 | 9.3 | 0.0 | 58.0% | 0 |
| `go-gin_sqlite_loopback_1000m` | go-gin | sqlite | durable | loopback | 1000m | 28.6 | 491.78 | 1549.68 | 0.983 | 0.000 | 35112.2 | 9.6 | 0.0 | 57.5% | 0 |
| `rust-poem_postgres_loopback_1000m` | rust-poem | postgres | durable | loopback | 1000m | 27.3 | 484.40 | 1069.03 | 0.007 | 0.995 | 37494.6 | 3.6 | 330.7 | 58.0% | 0 |
| `go-gin_postgres_loopback_1000m` | go-gin | postgres | durable | loopback | 1000m | 25.4 | 586.04 | 1001.88 | 0.011 | 0.981 | 39930.0 | 8.7 | 173.6 | 58.6% | 0 |
| `go-stdlib_postgres_loopback_1000m` | go-stdlib | postgres | durable | loopback | 1000m | 25.2 | 631.44 | 970.79 | 0.011 | 0.987 | 40577.0 | 8.0 | 173.3 | 58.7% | 0 |
| `go-stdlib_postgres-tls_loopback-tls_1000m` | go-stdlib | postgres | tls | loopback-tls | 1000m | 25.1 | 648.18 | 929.76 | 0.013 | 1.006 | 40642.7 | 8.3 | 215.8 | 56.6% | 0 |
| `node-express_postgres_loopback_1000m` | node-express | postgres | durable | loopback | 1000m | 23.8 | 599.46 | 1163.57 | 0.031 | 0.963 | 42753.3 | 49.4 | 216.7 | 60.4% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | durable | loopback | 500m | 23.7 | 668.58 | 815.52 | 0.507 | 0.000 | 21983.3 | 11.3 | 0.0 | 34.9% | 0 |
| `java-spring_postgres_loopback_1000m` | java-spring | postgres | durable | loopback | 1000m | 21.7 | 651.07 | 2191.93 | 0.130 | 0.916 | 49145.9 | 481.8 | 252.4 | 58.6% | 0 |
| `rust-poem_postgres_k8s-pod_500m+500m` | rust-poem | postgres | durable | k8s-pod | 500m+500m | 17.1 | 903.63 | 1697.52 | 0.004 | 0.518 | 30607.9 | 4.2 | 338.8 | 33.3% | 0 |
| `rust-poem_postgres_k8s-gke-sim_500m+500m` | rust-poem | postgres | durable | k8s-gke-sim | 500m+500m | 16.8 | 891.71 | 1689.62 | 0.005 | 0.512 | 31761.2 | 6.2 | 335.4 | 34.2% | 0 |
| `go-stdlib_mysql_loopback_1000m` | go-stdlib | mysql | durable | loopback | 1000m | 15.1 | 1038.68 | 1671.05 | 0.005 | 0.993 | 67235.1 | 7.9 | 369.5 | 59.6% | 0 |
| `go-gin_mysql_loopback_1000m` | go-gin | mysql | durable | loopback | 1000m | 14.8 | 1022.33 | 1527.57 | 0.005 | 0.994 | 69055.4 | 8.4 | 377.2 | 58.2% | 0 |
| `rust-poem_mysql_loopback_1000m` | rust-poem | mysql | durable | loopback | 1000m | 14.8 | 1032.46 | 1400.52 | 0.004 | 0.985 | 68374.6 | 3.3 | 408.6 | 58.8% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | durable | loopback | 500m | 14.2 | 985.39 | 2196.90 | 0.488 | 0.000 | 35334.6 | 9.2 | 0.0 | 30.9% | 0 |
| `node-nestjs_mysql_loopback_1000m` | node-nestjs | mysql | durable | loopback | 1000m | 14.2 | 1088.92 | 1495.88 | 0.027 | 0.960 | 71619.6 | 93.0 | 376.0 | 60.9% | 0 |
| `node-express_mysql_loopback_1000m` | node-express | mysql | durable | loopback | 1000m | 14.1 | 1036.45 | 2084.27 | 0.022 | 0.984 | 72710.2 | 55.0 | 385.7 | 58.5% | 0 |
| `java-spring_mysql_loopback_1000m` | java-spring | mysql | durable | loopback | 1000m | 13.7 | 1173.56 | 2213.53 | 0.128 | 0.881 | 75905.4 | 493.1 | 371.6 | 60.1% | 0 |
| `go-stdlib_postgres_k8s-pod_500m+500m` | go-stdlib | postgres | durable | k8s-pod | 500m+500m | 13.4 | 1081.37 | 1796.50 | 0.008 | 0.498 | 39071.4 | 8.1 | 173.7 | 35.9% | 0 |
| `go-stdlib_postgres_k8s-gke-sim_500m+500m` | go-stdlib | postgres | durable | k8s-gke-sim | 500m+500m | 13.3 | 1178.90 | 1831.20 | 0.011 | 0.506 | 40000.2 | 8.8 | 173.8 | 34.4% | 0 |
| `node-express_postgres_k8s-pod_500m+500m` | node-express | postgres | durable | k8s-pod | 500m+500m | 12.2 | 1205.93 | 1826.13 | 0.017 | 0.517 | 43897.0 | 47.2 | 239.4 | 35.6% | 0 |
| `node-express_postgres_k8s-gke-sim_500m+500m` | node-express | postgres | durable | k8s-gke-sim | 500m+500m | 11.9 | 1269.48 | 2384.31 | 0.020 | 0.513 | 46176.6 | 42.1 | 231.4 | 35.0% | 0 |
| `rust-poem_mysql_k8s-pod_500m+500m` | rust-poem | mysql | durable | k8s-pod | 500m+500m | 7.2 | 2096.65 | 2705.35 | 0.002 | 0.543 | 75160.3 | 3.9 | 407.1 | 34.5% | 0 |
| `go-stdlib_mysql_k8s-gke-sim_500m+500m` | go-stdlib | mysql | durable | k8s-gke-sim | 500m+500m | 7.2 | 2353.47 | 3290.53 | 0.006 | 0.514 | 73804.4 | 8.9 | 380.4 | 32.7% | 0 |
| `rust-poem_mysql_k8s-gke-sim_500m+500m` | rust-poem | mysql | durable | k8s-gke-sim | 500m+500m | 6.8 | 2196.14 | 3717.68 | 0.002 | 0.495 | 75751.4 | 6.2 | 407.6 | 34.3% | 0 |
| `go-stdlib_mysql_k8s-pod_500m+500m` | go-stdlib | mysql | durable | k8s-pod | 500m+500m | 6.3 | 2809.42 | 4633.62 | 0.002 | 0.499 | 82780.3 | 7.9 | 384.4 | 33.2% | 0 |
| `node-express-mongo_mongodb_loopback_1000m` | node-express-mongo | mongodb | durable | loopback | 1000m | 1.3 | 8746.76 | 9058.98 | 0.016 | 0.987 | 765900.5 | 148.8 | 407.9 | 58.0% | 0 |

## Scenario: `top_products`

| Run | Stack | DB | Mode | Net | Pod Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Anon (MB) | DB Mem (MB) | VM CPU % | Errs |
|---|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `node-express_postgres_loopback_1000m` | node-express | postgres | durable | loopback | 1000m | 18.5 | 894.90 | 1316.47 | 0.020 | 0.995 | 55968.6 | 49.8 | 218.1 | 58.9% | 0 |
| `node-nestjs_postgres_loopback_1000m` | node-nestjs | postgres | durable | loopback | 1000m | 18.3 | 904.41 | 1384.55 | 0.024 | 0.970 | 55788.6 | 98.5 | 244.1 | 57.6% | 0 |
| `rust-poem_postgres_loopback_1000m` | rust-poem | postgres | durable | loopback | 1000m | 17.0 | 900.54 | 1487.59 | 0.005 | 0.996 | 60574.6 | 3.7 | 368.2 | 57.9% | 0 |
| `go-gin_postgres_loopback_1000m` | go-gin | postgres | durable | loopback | 1000m | 17.0 | 915.38 | 1658.23 | 0.010 | 1.011 | 60031.2 | 8.6 | 173.4 | 59.3% | 0 |
| `java-spring_postgres_loopback_1000m` | java-spring | postgres | durable | loopback | 1000m | 16.7 | 1015.82 | 1360.55 | 0.029 | 0.972 | 61451.6 | 475.5 | 300.6 | 58.6% | 0 |
| `go-stdlib_postgres_loopback_1000m` | go-stdlib | postgres | durable | loopback | 1000m | 16.5 | 910.27 | 1361.04 | 0.009 | 0.986 | 61745.9 | 7.9 | 178.1 | 58.6% | 0 |
| `node-express_sqlite_loopback_1000m` | node-express | sqlite | durable | loopback | 1000m | 16.0 | 816.50 | 6943.17 | 1.006 | 0.000 | 64242.5 | 44.5 | 0.0 | 56.2% | 0 |
| `node-nestjs_sqlite_loopback_1000m` | node-nestjs | sqlite | durable | loopback | 1000m | 15.9 | 874.76 | 7034.10 | 1.002 | 0.000 | 64109.7 | 125.3 | 0.0 | 56.8% | 0 |
| `go-stdlib_postgres-tls_loopback-tls_1000m` | go-stdlib | postgres | tls | loopback-tls | 1000m | 15.9 | 948.17 | 1606.26 | 0.012 | 0.989 | 64120.0 | 8.7 | 174.0 | 58.5% | 0 |
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | durable | loopback | 1000m | 9.8 | 1494.45 | 2560.95 | 0.988 | 0.000 | 103134.3 | 19.5 | 0.0 | 58.4% | 0 |
| `node-express_postgres_k8s-pod_500m+500m` | node-express | postgres | durable | k8s-pod | 500m+500m | 8.3 | 1707.11 | 2700.68 | 0.015 | 0.530 | 65300.2 | 47.9 | 216.3 | 35.8% | 0 |
| `rust-poem_postgres_k8s-gke-sim_500m+500m` | rust-poem | postgres | durable | k8s-gke-sim | 500m+500m | 8.2 | 1951.96 | 2703.05 | 0.003 | 0.512 | 63094.6 | 6.2 | 398.4 | 33.2% | 0 |
| `go-stdlib_postgres_k8s-pod_500m+500m` | go-stdlib | postgres | durable | k8s-pod | 500m+500m | 8.0 | 2002.76 | 2748.72 | 0.007 | 0.519 | 65816.2 | 8.1 | 202.9 | 35.7% | 0 |
| `node-express_postgres_k8s-gke-sim_500m+500m` | node-express | postgres | durable | k8s-gke-sim | 500m+500m | 7.9 | 1810.31 | 3055.70 | 0.016 | 0.514 | 68953.7 | 42.7 | 231.3 | 35.4% | 0 |
| `rust-poem_postgres_k8s-pod_500m+500m` | rust-poem | postgres | durable | k8s-pod | 500m+500m | 7.7 | 1910.33 | 3062.80 | 0.003 | 0.512 | 67144.4 | 4.5 | 387.8 | 35.6% | 0 |
| `go-stdlib_postgres_k8s-gke-sim_500m+500m` | go-stdlib | postgres | durable | k8s-gke-sim | 500m+500m | 7.3 | 2388.07 | 3724.05 | 0.009 | 0.508 | 72703.1 | 9.3 | 173.7 | 32.5% | 0 |
| `node-express_sqlite_loopback_500m` | node-express | sqlite | durable | loopback | 500m | 7.2 | 1094.19 | 11273.91 | 0.491 | 0.000 | 69971.9 | 45.1 | 0.0 | 34.0% | 0 |
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | durable | loopback | 1000m | 6.2 | 2059.03 | 4848.34 | 0.972 | 0.000 | 160794.6 | 8.7 | 0.0 | 57.5% | 0 |
| `go-gin_sqlite_loopback_1000m` | go-gin | sqlite | durable | loopback | 1000m | 6.0 | 1797.42 | 6305.98 | 0.978 | 0.000 | 167446.5 | 10.5 | 0.0 | 56.4% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | durable | loopback | 500m | 4.3 | 3003.25 | 5150.40 | 0.504 | 0.000 | 116324.4 | 18.9 | 0.0 | 32.2% | 0 |
| `go-stdlib_mysql_loopback_1000m` | go-stdlib | mysql | durable | loopback | 1000m | 4.3 | 3522.34 | 4378.03 | 0.002 | 1.024 | 236924.4 | 7.9 | 761.6 | 62.7% | 0 |
| `node-nestjs_mysql_loopback_1000m` | node-nestjs | mysql | durable | loopback | 1000m | 4.0 | 3509.57 | 4518.06 | 0.005 | 1.020 | 256388.0 | 93.2 | 716.2 | 59.8% | 0 |
| `go-gin_mysql_loopback_1000m` | go-gin | mysql | durable | loopback | 1000m | 4.0 | 3557.00 | 5421.19 | 0.003 | 1.044 | 267069.5 | 7.9 | 790.3 | 61.8% | 0 |
| `rust-poem_mysql_loopback_1000m` | rust-poem | mysql | durable | loopback | 1000m | 3.9 | 3761.96 | 5334.24 | 0.002 | 0.999 | 260207.1 | 3.5 | 898.6 | 60.1% | 0 |
| `node-express_mysql_loopback_1000m` | node-express | mysql | durable | loopback | 1000m | 3.8 | 3616.14 | 5355.24 | 0.011 | 0.988 | 266808.3 | 53.6 | 809.1 | 65.1% | 0 |
| `java-spring_mysql_loopback_1000m` | java-spring | mysql | durable | loopback | 1000m | 3.6 | 3659.13 | 7898.80 | 0.012 | 1.007 | 289781.2 | 493.4 | 862.2 | 57.4% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | durable | loopback | 500m | 2.9 | 3593.95 | 10408.13 | 0.491 | 0.000 | 173279.6 | 8.8 | 0.0 | 30.3% | 0 |
| `rust-poem_mysql_k8s-gke-sim_500m+500m` | rust-poem | mysql | durable | k8s-gke-sim | 500m+500m | 1.1 | 10525.62 | 11634.92 | 0.001 | 0.517 | 478019.8 | 6.2 | 728.9 | 34.8% | 0 |
| `rust-poem_mysql_k8s-pod_500m+500m` | rust-poem | mysql | durable | k8s-pod | 500m+500m | 0.6 | 10893.90 | 11265.62 | 0.001 | 0.549 | 973991.6 | 4.2 | 714.1 | 36.2% | 0 |
| `go-stdlib_mysql_k8s-gke-sim_500m+500m` | go-stdlib | mysql | durable | k8s-gke-sim | 500m+500m | 0.5 | 8851.64 | 11656.10 | 0.004 | 0.519 | 1074300.5 | 8.7 | 693.4 | 32.8% | 0 |
| `go-stdlib_mysql_k8s-pod_500m+500m` | go-stdlib | mysql | durable | k8s-pod | 500m+500m | 0.5 | 10829.50 | 11730.86 | 0.001 | 0.501 | 1050944.2 | 7.9 | 649.6 | 35.6% | 0 |
| `node-express-mongo_mongodb_loopback_1000m` | node-express-mongo | mongodb | durable | loopback | 1000m | 0.0 | 0.00 | 0.00 | 0.018 | 1.006 | N/A | 59.6 | 592.5 | 58.1% | 16 |

## Scenario: `csv_export`

| Run | Stack | DB | Mode | Net | Pod Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Anon (MB) | DB Mem (MB) | VM CPU % | Errs |
|---|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `rust-poem_postgres_loopback_1000m` | rust-poem | postgres | durable | loopback | 1000m | 5.0 | 784.37 | 1329.53 | 0.413 | 0.574 | 202047.4 | 6.3 | 339.0 | 58.2% | 0 |
| `rust-poem_postgres_k8s-gke-sim_500m+500m` | rust-poem | postgres | durable | k8s-gke-sim | 500m+500m | 3.9 | 1021.51 | 1418.69 | 0.347 | 0.492 | 222120.1 | 10.2 | 348.5 | 52.5% | 0 |
| `rust-poem_postgres_k8s-pod_500m+500m` | rust-poem | postgres | durable | k8s-pod | 500m+500m | 3.8 | 1034.59 | 1691.95 | 0.319 | 0.476 | 209185.7 | 7.1 | 395.6 | 47.6% | 0 |
| `java-spring_postgres_loopback_1000m` | java-spring | postgres | durable | loopback | 1000m | 3.4 | 1170.84 | 1504.48 | 0.404 | 0.584 | 299731.2 | 488.1 | 259.0 | 63.8% | 0 |
| `go-stdlib_postgres_loopback_1000m` | go-stdlib | postgres | durable | loopback | 1000m | 3.4 | 1208.55 | 1487.82 | 0.529 | 0.455 | 299608.2 | 8.9 | 173.5 | 58.6% | 0 |
| `go-gin_postgres_loopback_1000m` | go-gin | postgres | durable | loopback | 1000m | 3.2 | 1216.97 | 1593.27 | 0.537 | 0.453 | 308704.9 | 10.2 | 175.7 | 60.2% | 0 |
| `go-stdlib_postgres_k8s-pod_500m+500m` | go-stdlib | postgres | durable | k8s-pod | 500m+500m | 3.0 | 1304.19 | 1900.58 | 0.469 | 0.399 | 306906.9 | 9.2 | 173.6 | 56.5% | 0 |
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | durable | loopback | 1000m | 2.9 | 1352.37 | 1636.27 | 0.986 | 0.000 | 344193.3 | 9.8 | 0.0 | 59.2% | 0 |
| `go-gin_sqlite_loopback_1000m` | go-gin | sqlite | durable | loopback | 1000m | 2.8 | 1385.39 | 1722.55 | 0.983 | 0.000 | 356998.9 | 11.2 | 0.0 | 58.5% | 0 |
| `go-stdlib_postgres_k8s-gke-sim_500m+500m` | go-stdlib | postgres | durable | k8s-gke-sim | 500m+500m | 2.8 | 1395.40 | 1936.14 | 0.470 | 0.408 | 325333.2 | 8.8 | 173.9 | 55.3% | 0 |
| `node-nestjs_sqlite_loopback_1000m` | node-nestjs | sqlite | durable | loopback | 1000m | 2.4 | 1677.79 | 3061.13 | 0.998 | 0.000 | 428112.2 | 162.0 | 0.0 | 59.6% | 0 |
| `node-express_sqlite_loopback_1000m` | node-express | sqlite | durable | loopback | 1000m | 2.1 | 1845.05 | 3697.12 | 0.988 | 0.000 | 463776.5 | 62.9 | 0.0 | 60.1% | 0 |
| `rust-poem_mysql_loopback_1000m` | rust-poem | mysql | durable | loopback | 1000m | 2.1 | 1777.32 | 2494.01 | 0.140 | 0.862 | 483758.1 | 8.9 | 938.4 | 68.0% | 0 |
| `node-express_postgres_loopback_1000m` | node-express | postgres | durable | loopback | 1000m | 1.9 | 2012.65 | 2218.97 | 0.732 | 0.262 | 513867.6 | 138.6 | 183.7 | 61.5% | 0 |
| `go-stdlib_mysql_loopback_1000m` | go-stdlib | mysql | durable | loopback | 1000m | 1.9 | 2089.47 | 3046.11 | 0.295 | 0.711 | 536471.6 | 7.8 | 793.7 | 58.4% | 0 |
| `node-nestjs_postgres_loopback_1000m` | node-nestjs | postgres | durable | loopback | 1000m | 1.9 | 2002.65 | 2190.32 | 0.703 | 0.281 | 541159.8 | 160.2 | 185.1 | 60.6% | 0 |
| `go-gin_mysql_loopback_1000m` | go-gin | mysql | durable | loopback | 1000m | 1.8 | 2071.84 | 3201.76 | 0.318 | 0.677 | 559360.6 | 8.9 | 763.6 | 59.6% | 0 |
| `java-spring_mysql_loopback_1000m` | java-spring | mysql | durable | loopback | 1000m | 1.8 | 2075.12 | 2816.45 | 0.302 | 0.674 | 577549.5 | 518.4 | 906.9 | 67.7% | 0 |
| `node-express_mysql_loopback_1000m` | node-express | mysql | durable | loopback | 1000m | 1.6 | 2286.85 | 3275.68 | 0.345 | 0.649 | 632775.6 | 124.1 | 851.2 | 65.3% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | durable | loopback | 500m | 1.4 | 2699.60 | 3225.03 | 0.494 | 0.000 | 357699.6 | 9.6 | 0.0 | 32.2% | 0 |
| `node-nestjs_mysql_loopback_1000m` | node-nestjs | mysql | durable | loopback | 1000m | 1.4 | 2702.70 | 4071.59 | 0.449 | 0.552 | 761563.4 | 175.2 | 755.0 | 65.4% | 0 |
| `rust-poem_mysql_k8s-pod_500m+500m` | rust-poem | mysql | durable | k8s-pod | 500m+500m | 1.2 | 2999.35 | 4970.37 | 0.084 | 0.512 | 476893.2 | 7.4 | 752.3 | 45.3% | 0 |
| `go-stdlib_mysql_k8s-pod_500m+500m` | go-stdlib | mysql | durable | k8s-pod | 500m+500m | 1.2 | 3098.31 | 4166.27 | 0.184 | 0.507 | 563294.7 | 7.6 | 735.0 | 43.4% | 0 |
| `rust-poem_mysql_k8s-gke-sim_500m+500m` | rust-poem | mysql | durable | k8s-gke-sim | 500m+500m | 1.1 | 3041.96 | 4607.28 | 0.082 | 0.496 | 513411.0 | 9.6 | 803.3 | 42.2% | 0 |
| `go-stdlib_mysql_k8s-gke-sim_500m+500m` | go-stdlib | mysql | durable | k8s-gke-sim | 500m+500m | 1.1 | 3364.40 | 4408.80 | 0.177 | 0.494 | 595668.9 | 8.3 | 720.8 | 43.3% | 0 |
| `node-express_sqlite_loopback_500m` | node-express | sqlite | durable | loopback | 500m | 1.1 | 3681.54 | 6485.35 | 0.497 | 0.000 | 478814.8 | 63.3 | 0.0 | 33.9% | 0 |
| `node-express_postgres_k8s-pod_500m+500m` | node-express | postgres | durable | k8s-pod | 500m+500m | 0.9 | 3882.15 | 4361.59 | 0.487 | 0.140 | 716794.0 | 74.6 | 184.3 | 42.4% | 0 |
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | durable | loopback | 1000m | 0.9 | 3936.40 | 5380.53 | 0.991 | 0.000 | 1112382.6 | 19.7 | 0.0 | 60.3% | 0 |
| `node-express_postgres_k8s-gke-sim_500m+500m` | node-express | postgres | durable | k8s-gke-sim | 500m+500m | 0.8 | 4095.30 | 4503.67 | 0.487 | 0.150 | 762122.9 | 70.2 | 184.7 | 43.5% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | durable | loopback | 500m | 0.4 | 8215.87 | 9550.49 | 0.494 | 0.000 | 1255070.6 | 20.5 | 0.0 | 32.1% | 0 |
| `node-express-mongo_mongodb_loopback_1000m` | node-express-mongo | mongodb | durable | loopback | 1000m | 0.0 | 0.00 | 0.00 | 0.113 | 0.880 | 56202.2 | 152.8 | 585.6 | 59.1% | 358 |

## Scenario: `crud_write`

| Run | Stack | DB | Mode | Net | Pod Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Anon (MB) | DB Mem (MB) | VM CPU % | Errs |
|---|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `rust-poem_sqlite-batch_loopback_1000m` | rust-poem | sqlite | batch | loopback | 1000m | 2661.2 | 5.08 | 18.71 | 0.480 | 0.000 | 182.7 | 37.1 | 0.0 | 48.1% | 0 |
| `go-stdlib_postgres-async_loopback_1000m` | go-stdlib | postgres | async | loopback | 1000m | 2267.4 | 4.90 | 35.02 | 0.367 | 0.616 | 442.9 | 8.5 | 215.8 | 78.9% | 0 |
| `go-stdlib_sqlite-batch_loopback_1000m` | go-stdlib | sqlite | batch | loopback | 1000m | 2216.7 | 5.40 | 15.52 | 0.581 | 0.000 | 273.8 | 30.0 | 0.0 | 48.8% | 0 |
| `rust-poem_postgres-async_loopback_1000m` | rust-poem | postgres | async | loopback | 1000m | 1999.8 | 5.60 | 35.67 | 0.235 | 0.736 | 496.4 | 5.0 | 373.1 | 80.8% | 0 |
| `node-express_postgres-async_loopback_1000m` | node-express | postgres | async | loopback | 1000m | 1792.0 | 6.94 | 35.85 | 0.533 | 0.444 | 555.8 | 93.6 | 244.2 | 73.8% | 0 |
| `go-stdlib_mysql-async_loopback_1000m` | go-stdlib | mysql | async | loopback | 1000m | 1602.6 | 5.47 | 106.76 | 0.270 | 0.543 | 516.2 | 8.0 | 869.8 | 72.3% | 0 |
| `rust-poem_sqlite-batch-full_loopback_1000m` | rust-poem | sqlite | batch-full | loopback | 1000m | 1489.6 | 10.43 | 17.67 | 0.318 | 0.000 | 222.6 | 35.4 | 0.0 | 39.1% | 0 |
| `go-stdlib_sqlite-batch-full_loopback_1000m` | go-stdlib | sqlite | batch-full | loopback | 1000m | 1416.4 | 10.81 | 20.05 | 0.449 | 0.000 | 322.7 | 30.4 | 0.0 | 44.2% | 0 |
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | durable | loopback | 1000m | 1373.2 | 7.62 | 33.03 | 0.456 | 0.000 | 341.3 | 39.8 | 0.0 | 49.1% | 0 |
| `go-stdlib_postgres_loopback_1000m` | go-stdlib | postgres | durable | loopback | 1000m | 1351.6 | 11.21 | 22.45 | 0.251 | 0.540 | 597.5 | 8.5 | 198.3 | 78.4% | 0 |
| `go-gin_postgres_loopback_1000m` | go-gin | postgres | durable | loopback | 1000m | 1314.8 | 11.45 | 24.65 | 0.253 | 0.508 | 605.0 | 9.6 | 208.3 | 77.8% | 0 |
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | durable | loopback | 1000m | 1302.8 | 6.36 | 53.52 | 0.663 | 0.000 | 514.8 | 25.6 | 0.0 | 55.6% | 0 |
| `go-stdlib_postgres-tls_loopback-tls_1000m` | go-stdlib | postgres | tls | loopback-tls | 1000m | 1290.4 | 11.68 | 25.40 | 0.265 | 0.591 | 663.3 | 9.3 | 187.9 | 77.5% | 0 |
| `go-stdlib_postgres_k8s-pod_500m+500m` | go-stdlib | postgres | durable | k8s-pod | 500m+500m | 1248.6 | 11.62 | 30.26 | 0.238 | 0.485 | 579.1 | 9.4 | 210.0 | 74.2% | 0 |
| `rust-poem_postgres_loopback_1000m` | rust-poem | postgres | durable | loopback | 1000m | 1240.3 | 12.13 | 25.49 | 0.158 | 0.580 | 607.1 | 6.4 | 368.7 | 77.0% | 0 |
| `node-express_sqlite_loopback_1000m` | node-express | sqlite | durable | loopback | 1000m | 1234.6 | 7.21 | 29.66 | 0.560 | 0.000 | 460.5 | 52.2 | 0.0 | 47.7% | 0 |
| `rust-poem_mysql-async_loopback_1000m` | rust-poem | mysql | async | loopback | 1000m | 1228.0 | 6.64 | 106.23 | 0.180 | 0.541 | 587.2 | 5.0 | 953.4 | 66.7% | 0 |
| `node-express_postgres_loopback_1000m` | node-express | postgres | durable | loopback | 1000m | 1217.5 | 12.61 | 24.20 | 0.436 | 0.492 | 761.8 | 139.9 | 241.3 | 80.7% | 0 |
| `go-stdlib_postgres_k8s-gke-sim_500m+500m` | go-stdlib | postgres | durable | k8s-gke-sim | 500m+500m | 1201.1 | 11.61 | 38.96 | 0.239 | 0.495 | 610.6 | 8.9 | 197.3 | 68.5% | 0 |
| `rust-poem_postgres-async_k8s-gke-sim_500m+500m` | rust-poem | postgres | async | k8s-gke-sim | 500m+500m | 1188.5 | 7.15 | 61.98 | 0.158 | 0.487 | 556.0 | 7.9 | 368.3 | 58.5% | 0 |
| `go-gin_sqlite_loopback_1000m` | go-gin | sqlite | durable | loopback | 1000m | 1146.4 | 6.02 | 46.26 | 0.572 | 0.000 | 508.8 | 28.9 | 0.0 | 48.8% | 0 |
| `node-express_mysql-async_loopback_1000m` | node-express | mysql | async | loopback | 1000m | 1094.1 | 9.40 | 93.28 | 0.476 | 0.383 | 815.8 | 98.7 | 894.5 | 67.0% | 0 |
| `node-express_postgres_k8s-pod_500m+500m` | node-express | postgres | durable | k8s-pod | 500m+500m | 1081.9 | 13.60 | 35.71 | 0.419 | 0.442 | 816.8 | 75.0 | 239.9 | 81.4% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | durable | loopback | 500m | 1067.0 | 7.69 | 33.89 | 0.352 | 0.000 | 336.7 | 36.5 | 0.0 | 39.0% | 0 |
| `rust-poem_postgres_k8s-pod_500m+500m` | rust-poem | postgres | durable | k8s-pod | 500m+500m | 1066.8 | 13.35 | 34.16 | 0.135 | 0.487 | 583.2 | 6.2 | 370.3 | 68.4% | 0 |
| `node-express_postgres_k8s-gke-sim_500m+500m` | node-express | postgres | durable | k8s-gke-sim | 500m+500m | 1019.9 | 14.39 | 44.74 | 0.457 | 0.445 | 884.8 | 75.4 | 242.4 | 78.8% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | durable | loopback | 500m | 937.3 | 7.63 | 86.27 | 0.464 | 0.000 | 505.7 | 27.8 | 0.0 | 43.3% | 0 |
| `rust-poem_postgres_k8s-gke-sim_500m+500m` | rust-poem | postgres | durable | k8s-gke-sim | 500m+500m | 923.8 | 15.40 | 45.93 | 0.140 | 0.498 | 690.7 | 8.2 | 377.4 | 65.9% | 0 |
| `go-stdlib_mysql_loopback_1000m` | go-stdlib | mysql | durable | loopback | 1000m | 922.4 | 13.07 | 84.99 | 0.183 | 0.472 | 719.4 | 8.1 | 895.6 | 68.6% | 0 |
| `go-gin_mysql_loopback_1000m` | go-gin | mysql | durable | loopback | 1000m | 921.7 | 13.41 | 92.65 | 0.199 | 0.501 | 760.0 | 8.5 | 902.8 | 66.3% | 0 |
| `node-express_sqlite_loopback_500m` | node-express | sqlite | durable | loopback | 500m | 906.0 | 8.31 | 56.24 | 0.426 | 0.000 | 482.6 | 50.3 | 0.0 | 41.1% | 0 |
| `rust-poem_mysql_loopback_1000m` | rust-poem | mysql | durable | loopback | 1000m | 895.9 | 13.97 | 80.56 | 0.147 | 0.503 | 755.5 | 5.7 | 1047.9 | 69.2% | 0 |
| `node-nestjs_sqlite_loopback_1000m` | node-nestjs | sqlite | durable | loopback | 1000m | 872.6 | 11.49 | 66.86 | 0.632 | 0.000 | 747.4 | 168.4 | 0.0 | 48.6% | 0 |
| `go-stdlib_mysql_k8s-pod_500m+500m` | go-stdlib | mysql | durable | k8s-pod | 500m+500m | 819.0 | 15.05 | 103.56 | 0.176 | 0.436 | 764.0 | 8.1 | 873.0 | 66.6% | 0 |
| `node-nestjs_postgres_loopback_1000m` | node-nestjs | postgres | durable | loopback | 1000m | 772.9 | 18.38 | 48.47 | 0.497 | 0.455 | 1271.1 | 167.8 | 230.4 | 80.4% | 0 |
| `go-stdlib_mysql_k8s-gke-sim_500m+500m` | go-stdlib | mysql | durable | k8s-gke-sim | 500m+500m | 764.4 | 16.15 | 114.93 | 0.191 | 0.456 | 845.9 | 8.3 | 794.6 | 68.7% | 0 |
| `node-express_mysql_loopback_1000m` | node-express | mysql | durable | loopback | 1000m | 678.0 | 17.14 | 116.14 | 0.327 | 0.395 | 1085.0 | 124.4 | 1059.9 | 67.5% | 0 |
| `rust-poem_mysql_k8s-pod_500m+500m` | rust-poem | mysql | durable | k8s-pod | 500m+500m | 643.4 | 17.61 | 161.35 | 0.111 | 0.424 | 832.5 | 5.9 | 947.0 | 59.6% | 0 |
| `java-spring_postgres_loopback_1000m` | java-spring | postgres | durable | loopback | 1000m | 574.4 | 24.76 | 67.57 | 0.661 | 0.324 | 1743.0 | 509.7 | 319.6 | 83.5% | 0 |
| `node-nestjs_mysql_loopback_1000m` | node-nestjs | mysql | durable | loopback | 1000m | 549.5 | 25.17 | 121.71 | 0.453 | 0.447 | 1671.3 | 183.0 | 1025.5 | 76.4% | 0 |
| `rust-poem_mysql_k8s-gke-sim_500m+500m` | rust-poem | mysql | durable | k8s-gke-sim | 500m+500m | 520.9 | 20.83 | 150.63 | 0.109 | 0.395 | 1009.6 | 9.8 | 967.2 | 58.3% | 0 |
| `java-spring_mysql_loopback_1000m` | java-spring | mysql | durable | loopback | 1000m | 404.6 | 32.90 | 144.45 | 0.619 | 0.335 | 2402.3 | 537.1 | 1040.2 | 80.7% | 0 |
| `rust-poem_sqlite-full_loopback_1000m` | rust-poem | sqlite | full | loopback | 1000m | 221.1 | 71.31 | 92.26 | 0.162 | 0.000 | 749.9 | 33.6 | 0.0 | 22.6% | 0 |
| `go-stdlib_sqlite-full_loopback_1000m` | go-stdlib | sqlite | full | loopback | 1000m | 215.8 | 54.07 | 306.49 | 0.216 | 0.000 | 1000.6 | 29.9 | 0.0 | 23.9% | 0 |
| `node-express-mongo_mongodb_loopback_1000m` | node-express-mongo | mongodb | durable | loopback | 1000m | 94.4 | 51.07 | 1294.52 | 0.122 | 0.862 | 10780.8 | 77.8 | 591.2 | 64.3% | 387 |

## Scenario: `tx_orders`

| Run | Stack | DB | Mode | Net | Pod Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Anon (MB) | DB Mem (MB) | VM CPU % | Errs |
|---|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `go-stdlib_sqlite-batch_loopback_1000m` | go-stdlib | sqlite | batch | loopback | 1000m | 2620.8 | 6.60 | 21.58 | 0.593 | 0.000 | 235.7 | 37.5 | 0.0 | 51.2% | 0 |
| `rust-poem_sqlite-batch_loopback_1000m` | rust-poem | sqlite | batch | loopback | 1000m | 2148.2 | 6.47 | 49.16 | 0.387 | 0.000 | 187.5 | 42.2 | 0.0 | 42.5% | 0 |
| `rust-poem_sqlite-batch-full_loopback_1000m` | rust-poem | sqlite | batch-full | loopback | 1000m | 1839.9 | 12.60 | 22.28 | 0.373 | 0.000 | 208.2 | 40.6 | 0.0 | 41.9% | 0 |
| `go-stdlib_sqlite-batch-full_loopback_1000m` | go-stdlib | sqlite | batch-full | loopback | 1000m | 1800.9 | 12.46 | 22.22 | 0.454 | 0.000 | 255.1 | 32.4 | 0.0 | 46.0% | 0 |
| `node-express_sqlite_loopback_1000m` | node-express | sqlite | durable | loopback | 1000m | 1489.1 | 9.57 | 20.68 | 0.536 | 0.000 | 371.9 | 56.5 | 0.0 | 46.6% | 0 |
| `rust-poem_mysql-async_loopback_1000m` | rust-poem | mysql | async | loopback | 1000m | 1417.3 | 11.40 | 124.31 | 0.247 | 0.626 | 629.3 | 5.0 | 967.4 | 76.2% | 0 |
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | durable | loopback | 1000m | 1399.6 | 9.26 | 73.10 | 0.650 | 0.000 | 478.9 | 32.0 | 0.0 | 57.0% | 0 |
| `node-nestjs_sqlite_loopback_1000m` | node-nestjs | sqlite | durable | loopback | 1000m | 1238.3 | 11.93 | 31.42 | 0.572 | 0.000 | 480.6 | 168.5 | 0.0 | 47.2% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | durable | loopback | 500m | 1211.3 | 13.43 | 62.24 | 0.444 | 0.000 | 380.1 | 39.2 | 0.0 | 46.4% | 0 |
| `go-stdlib_mysql-async_loopback_1000m` | go-stdlib | mysql | async | loopback | 1000m | 1209.6 | 12.96 | 122.98 | 0.299 | 0.590 | 751.6 | 8.1 | 879.4 | 73.7% | 0 |
| `rust-poem_postgres-async_loopback_1000m` | rust-poem | postgres | async | loopback | 1000m | 1157.7 | 16.28 | 59.03 | 0.232 | 0.762 | 858.6 | 5.0 | 396.0 | 73.0% | 0 |
| `node-express_sqlite_loopback_500m` | node-express | sqlite | durable | loopback | 500m | 1153.6 | 10.36 | 65.89 | 0.435 | 0.000 | 388.4 | 57.3 | 0.0 | 40.6% | 0 |
| `go-stdlib_postgres-async_loopback_1000m` | go-stdlib | postgres | async | loopback | 1000m | 1058.8 | 16.46 | 62.62 | 0.331 | 0.649 | 952.4 | 8.9 | 216.7 | 73.6% | 0 |
| `rust-poem_mysql_loopback_1000m` | rust-poem | mysql | durable | loopback | 1000m | 1018.0 | 18.98 | 130.53 | 0.189 | 0.561 | 757.5 | 5.7 | 1054.7 | 73.8% | 0 |
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | durable | loopback | 1000m | 1009.4 | 12.50 | 31.78 | 0.360 | 0.000 | 369.7 | 43.1 | 0.0 | 39.2% | 0 |
| `rust-poem_postgres_loopback_1000m` | rust-poem | postgres | durable | loopback | 1000m | 1001.2 | 22.77 | 56.73 | 0.202 | 0.746 | 979.6 | 6.4 | 375.6 | 82.6% | 0 |
| `go-stdlib_mysql_loopback_1000m` | go-stdlib | mysql | durable | loopback | 1000m | 971.1 | 20.69 | 126.96 | 0.255 | 0.577 | 869.0 | 8.4 | 903.1 | 77.0% | 0 |
| `node-express_postgres-async_loopback_1000m` | node-express | postgres | async | loopback | 1000m | 963.4 | 18.88 | 59.67 | 0.458 | 0.525 | 1034.4 | 93.8 | 267.6 | 72.1% | 0 |
| `go-gin_mysql_loopback_1000m` | go-gin | mysql | durable | loopback | 1000m | 949.1 | 21.07 | 131.85 | 0.250 | 0.576 | 912.9 | 8.9 | 910.1 | 76.5% | 0 |
| `go-stdlib_postgres_loopback_1000m` | go-stdlib | postgres | durable | loopback | 1000m | 932.1 | 23.87 | 53.46 | 0.300 | 0.666 | 1068.5 | 8.9 | 202.1 | 82.5% | 0 |
| `node-express_mysql-async_loopback_1000m` | node-express | mysql | async | loopback | 1000m | 924.9 | 20.92 | 123.22 | 0.495 | 0.460 | 1047.3 | 99.1 | 903.5 | 73.4% | 0 |
| `go-gin_postgres_loopback_1000m` | go-gin | postgres | durable | loopback | 1000m | 909.1 | 24.61 | 53.55 | 0.303 | 0.660 | 1085.9 | 9.9 | 229.3 | 82.8% | 0 |
| `go-gin_sqlite_loopback_1000m` | go-gin | sqlite | durable | loopback | 1000m | 870.8 | 10.01 | 330.61 | 0.422 | 0.000 | 496.9 | 32.0 | 0.0 | 41.7% | 0 |
| `rust-poem_mysql_k8s-pod_500m+500m` | rust-poem | mysql | durable | k8s-pod | 500m+500m | 797.3 | 26.50 | 98.23 | 0.159 | 0.488 | 811.6 | 5.9 | 956.6 | 68.6% | 0 |
| `node-express_postgres_loopback_1000m` | node-express | postgres | durable | loopback | 1000m | 769.2 | 29.60 | 60.28 | 0.421 | 0.543 | 1269.6 | 139.5 | 262.8 | 79.2% | 0 |
| `go-stdlib_postgres-tls_loopback-tls_1000m` | go-stdlib | postgres | tls | loopback-tls | 1000m | 765.1 | 28.80 | 59.73 | 0.289 | 0.696 | 1315.0 | 9.2 | 208.3 | 81.1% | 0 |
| `go-stdlib_mysql_k8s-pod_500m+500m` | go-stdlib | mysql | durable | k8s-pod | 500m+500m | 733.4 | 28.89 | 127.88 | 0.212 | 0.478 | 967.8 | 8.4 | 878.8 | 70.0% | 0 |
| `node-nestjs_mysql_loopback_1000m` | node-nestjs | mysql | durable | loopback | 1000m | 712.8 | 30.12 | 117.07 | 0.440 | 0.483 | 1329.3 | 183.3 | 1028.5 | 77.8% | 0 |
| `rust-poem_mysql_k8s-gke-sim_500m+500m` | rust-poem | mysql | durable | k8s-gke-sim | 500m+500m | 626.4 | 31.19 | 94.50 | 0.151 | 0.476 | 1041.3 | 9.8 | 975.2 | 66.9% | 0 |
| `go-stdlib_postgres_k8s-pod_500m+500m` | go-stdlib | postgres | durable | k8s-pod | 500m+500m | 608.3 | 37.19 | 98.72 | 0.210 | 0.495 | 1194.9 | 9.3 | 189.8 | 66.1% | 0 |
| `go-stdlib_mysql_k8s-gke-sim_500m+500m` | go-stdlib | mysql | durable | k8s-gke-sim | 500m+500m | 602.2 | 30.18 | 145.82 | 0.205 | 0.501 | 1171.1 | 8.9 | 799.2 | 64.1% | 0 |
| `node-express_mysql_loopback_1000m` | node-express | mysql | durable | loopback | 1000m | 598.8 | 35.25 | 148.71 | 0.412 | 0.525 | 1600.8 | 124.9 | 1064.1 | 79.0% | 0 |
| `rust-poem_postgres_k8s-pod_500m+500m` | rust-poem | postgres | durable | k8s-pod | 500m+500m | 593.5 | 40.35 | 97.51 | 0.121 | 0.488 | 1054.7 | 6.2 | 374.1 | 62.8% | 0 |
| `node-express_postgres_k8s-pod_500m+500m` | node-express | postgres | durable | k8s-pod | 500m+500m | 584.2 | 38.83 | 94.26 | 0.401 | 0.477 | 1538.9 | 57.6 | 261.3 | 77.0% | 0 |
| `node-nestjs_postgres_loopback_1000m` | node-nestjs | postgres | durable | loopback | 1000m | 575.4 | 39.90 | 76.27 | 0.394 | 0.580 | 1729.7 | 167.7 | 250.0 | 76.4% | 0 |
| `rust-poem_postgres-async_k8s-gke-sim_500m+500m` | rust-poem | postgres | async | k8s-gke-sim | 500m+500m | 551.8 | 28.76 | 97.49 | 0.138 | 0.498 | 1188.1 | 7.9 | 385.2 | 54.6% | 0 |
| `go-stdlib_postgres_k8s-gke-sim_500m+500m` | go-stdlib | postgres | durable | k8s-gke-sim | 500m+500m | 509.1 | 37.89 | 94.43 | 0.206 | 0.518 | 1421.6 | 9.4 | 193.1 | 62.0% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | durable | loopback | 500m | 495.6 | 19.97 | 384.94 | 0.271 | 0.000 | 562.1 | 28.3 | 0.0 | 30.1% | 0 |
| `rust-poem_postgres_k8s-gke-sim_500m+500m` | rust-poem | postgres | durable | k8s-gke-sim | 500m+500m | 477.7 | 45.93 | 106.79 | 0.120 | 0.489 | 1309.1 | 8.2 | 380.4 | 61.0% | 0 |
| `node-express_postgres_k8s-gke-sim_500m+500m` | node-express | postgres | durable | k8s-gke-sim | 500m+500m | 468.9 | 46.83 | 122.44 | 0.419 | 0.488 | 1934.5 | 53.1 | 264.4 | 74.2% | 0 |
| `java-spring_postgres_loopback_1000m` | java-spring | postgres | durable | loopback | 1000m | 462.8 | 50.04 | 110.26 | 0.617 | 0.366 | 2181.9 | 510.8 | 322.2 | 85.4% | 0 |
| `java-spring_mysql_loopback_1000m` | java-spring | mysql | durable | loopback | 1000m | 345.9 | 66.53 | 178.74 | 0.671 | 0.323 | 2934.2 | 538.8 | 1044.2 | 84.6% | 0 |
| `node-express-mongo_mongodb_loopback_1000m` | node-express-mongo | mongodb | durable | loopback | 1000m | 253.2 | 91.60 | 193.15 | 0.374 | 0.675 | 4142.1 | 117.4 | 538.1 | 71.8% | 0 |
| `rust-poem_sqlite-full_loopback_1000m` | rust-poem | sqlite | full | loopback | 1000m | 226.0 | 104.09 | 162.36 | 0.163 | 0.000 | 733.9 | 33.6 | 0.0 | 25.3% | 0 |
| `go-stdlib_sqlite-full_loopback_1000m` | go-stdlib | sqlite | full | loopback | 1000m | 224.4 | 72.66 | 493.91 | 0.196 | 0.000 | 875.4 | 30.2 | 0.0 | 23.8% | 0 |

## Scenario: `io_in_tx`

| Run | Stack | DB | Mode | Net | Pod Cap | RPS | p50 (ms) | p99 (ms) | API Cores | DB Cores | Total CPU us/req | API Anon (MB) | DB Mem (MB) | VM CPU % | Errs |
|---|---|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `rust-poem_postgres-async_loopback_1000m` | rust-poem | postgres | async | loopback | 1000m | 789.1 | 29.50 | 43.85 | 0.232 | 0.503 | 964.9 | 6.2 | 383.6 | 67.6% | 0 |
| `go-stdlib_postgres-async_loopback_1000m` | go-stdlib | postgres | async | loopback | 1000m | 754.5 | 30.39 | 52.25 | 0.366 | 0.481 | 1165.4 | 8.9 | 209.8 | 71.7% | 0 |
| `go-stdlib_mysql-async_loopback_1000m` | go-stdlib | mysql | async | loopback | 1000m | 716.9 | 29.73 | 121.99 | 0.306 | 0.416 | 1025.2 | 8.2 | 885.6 | 69.8% | 0 |
| `rust-poem_mysql-async_loopback_1000m` | rust-poem | mysql | async | loopback | 1000m | 709.5 | 29.64 | 130.51 | 0.210 | 0.395 | 880.6 | 5.8 | 974.6 | 65.2% | 0 |
| `rust-poem_postgres-async_k8s-gke-sim_500m+500m` | rust-poem | postgres | async | k8s-gke-sim | 500m+500m | 586.7 | 37.77 | 84.86 | 0.209 | 0.489 | 1220.0 | 8.0 | 377.2 | 65.2% | 0 |
| `rust-poem_postgres_loopback_1000m` | rust-poem | postgres | durable | loopback | 1000m | 566.4 | 40.93 | 68.27 | 0.180 | 0.502 | 1225.1 | 7.0 | 379.3 | 74.5% | 0 |
| `node-express_postgres-async_loopback_1000m` | node-express | postgres | async | loopback | 1000m | 547.3 | 41.64 | 88.56 | 0.521 | 0.348 | 1646.6 | 120.2 | 272.2 | 66.8% | 0 |
| `go-gin_postgres_loopback_1000m` | go-gin | postgres | durable | loopback | 1000m | 542.6 | 42.06 | 76.58 | 0.277 | 0.492 | 1443.4 | 10.7 | 196.1 | 78.9% | 0 |
| `go-stdlib_postgres_loopback_1000m` | go-stdlib | postgres | durable | loopback | 1000m | 534.4 | 42.41 | 83.82 | 0.267 | 0.521 | 1509.4 | 8.9 | 198.7 | 80.6% | 0 |
| `go-stdlib_postgres_k8s-pod_500m+500m` | go-stdlib | postgres | durable | k8s-pod | 500m+500m | 529.0 | 42.25 | 77.51 | 0.261 | 0.467 | 1418.2 | 9.3 | 193.7 | 77.6% | 0 |
| `go-stdlib_mysql_loopback_1000m` | go-stdlib | mysql | durable | loopback | 1000m | 525.9 | 41.70 | 146.03 | 0.244 | 0.439 | 1318.7 | 8.5 | 907.3 | 73.4% | 0 |
| `go-gin_mysql_loopback_1000m` | go-gin | mysql | durable | loopback | 1000m | 524.5 | 41.24 | 168.63 | 0.242 | 0.420 | 1297.5 | 8.9 | 915.0 | 70.9% | 0 |
| `rust-poem_postgres_k8s-pod_500m+500m` | rust-poem | postgres | durable | k8s-pod | 500m+500m | 523.4 | 44.18 | 75.85 | 0.165 | 0.465 | 1238.5 | 6.2 | 377.6 | 74.9% | 0 |
| `node-express_mysql-async_loopback_1000m` | node-express | mysql | async | loopback | 1000m | 522.3 | 41.14 | 158.81 | 0.536 | 0.299 | 1622.7 | 125.4 | 908.8 | 69.6% | 0 |
| `rust-poem_mysql_loopback_1000m` | rust-poem | mysql | durable | loopback | 1000m | 519.6 | 41.30 | 164.63 | 0.161 | 0.401 | 1102.4 | 6.3 | 1059.1 | 69.3% | 0 |
| `go-stdlib_mysql_k8s-pod_500m+500m` | go-stdlib | mysql | durable | k8s-pod | 500m+500m | 514.2 | 43.24 | 138.23 | 0.237 | 0.429 | 1333.9 | 8.4 | 882.6 | 78.0% | 0 |
| `rust-poem_mysql_k8s-pod_500m+500m` | rust-poem | mysql | durable | k8s-pod | 500m+500m | 504.4 | 43.22 | 146.18 | 0.163 | 0.420 | 1155.3 | 5.9 | 961.2 | 72.9% | 0 |
| `go-stdlib_mysql_k8s-gke-sim_500m+500m` | go-stdlib | mysql | durable | k8s-gke-sim | 500m+500m | 468.1 | 46.74 | 144.67 | 0.237 | 0.449 | 1536.9 | 9.0 | 803.0 | 76.8% | 0 |
| `rust-poem_postgres_k8s-gke-sim_500m+500m` | rust-poem | postgres | durable | k8s-gke-sim | 500m+500m | 452.1 | 50.18 | 98.65 | 0.171 | 0.491 | 1463.2 | 8.2 | 383.4 | 70.2% | 0 |
| `go-stdlib_postgres_k8s-gke-sim_500m+500m` | go-stdlib | postgres | durable | k8s-gke-sim | 500m+500m | 441.7 | 49.10 | 102.04 | 0.257 | 0.499 | 1710.2 | 10.1 | 190.0 | 73.5% | 0 |
| `rust-poem_mysql_k8s-gke-sim_500m+500m` | rust-poem | mysql | durable | k8s-gke-sim | 500m+500m | 432.6 | 48.88 | 187.90 | 0.160 | 0.422 | 1386.6 | 9.8 | 978.7 | 72.4% | 0 |
| `node-express_postgres_loopback_1000m` | node-express | postgres | durable | loopback | 1000m | 417.2 | 54.29 | 124.48 | 0.458 | 0.398 | 2098.1 | 150.8 | 265.6 | 78.0% | 0 |
| `node-nestjs_postgres_loopback_1000m` | node-nestjs | postgres | durable | loopback | 1000m | 376.8 | 60.68 | 140.61 | 0.488 | 0.456 | 2560.3 | 185.2 | 252.6 | 78.4% | 0 |
| `node-express_mysql_loopback_1000m` | node-express | mysql | durable | loopback | 1000m | 373.8 | 55.81 | 198.69 | 0.460 | 0.348 | 2161.6 | 145.2 | 1066.0 | 69.9% | 0 |
| `node-nestjs_mysql_loopback_1000m` | node-nestjs | mysql | durable | loopback | 1000m | 373.7 | 58.99 | 171.84 | 0.486 | 0.360 | 2298.8 | 195.8 | 1030.3 | 75.4% | 0 |
| `node-express_postgres_k8s-pod_500m+500m` | node-express | postgres | durable | k8s-pod | 500m+500m | 346.9 | 63.02 | 143.93 | 0.485 | 0.314 | 2303.2 | 77.4 | 263.5 | 70.5% | 0 |
| `node-express_postgres_k8s-gke-sim_500m+500m` | node-express | postgres | durable | k8s-gke-sim | 500m+500m | 309.7 | 71.49 | 158.88 | 0.495 | 0.334 | 2676.7 | 75.9 | 266.5 | 69.4% | 0 |
| `java-spring_postgres_loopback_1000m` | java-spring | postgres | durable | loopback | 1000m | 263.5 | 88.52 | 170.16 | 0.744 | 0.249 | 3836.3 | 518.9 | 323.7 | 81.7% | 0 |
| `java-spring_mysql_loopback_1000m` | java-spring | mysql | durable | loopback | 1000m | 224.6 | 98.42 | 255.93 | 0.707 | 0.272 | 4464.9 | 530.6 | 1047.1 | 85.3% | 0 |
| `node-express-mongo_mongodb_loopback_1000m` | node-express-mongo | mongodb | durable | loopback | 1000m | 177.1 | 125.85 | 229.77 | 0.352 | 0.618 | 5673.7 | 138.3 | 543.1 | 75.5% | 0 |
| `go-gin_sqlite_loopback_1000m` | go-gin | sqlite | durable | loopback | 1000m | 37.9 | 447.80 | 2636.94 | 0.036 | 0.000 | 974.7 | 31.6 | 0.0 | 10.8% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | durable | loopback | 500m | 37.8 | 446.57 | 2555.21 | 0.037 | 0.000 | 992.5 | 27.9 | 0.0 | 10.2% | 0 |
| `rust-poem_sqlite-batch_loopback_1000m` | rust-poem | sqlite | batch | loopback | 1000m | 36.3 | 634.79 | 919.83 | 0.028 | 0.000 | 770.3 | 42.4 | 0.0 | 9.9% | 0 |
| `node-express_sqlite_loopback_1000m` | node-express | sqlite | durable | loopback | 1000m | 36.3 | 644.94 | 700.62 | 0.071 | 0.000 | 2047.7 | 73.2 | 0.0 | 13.0% | 0 |
| `node-express_sqlite_loopback_500m` | node-express | sqlite | durable | loopback | 500m | 35.8 | 647.51 | 837.27 | 0.084 | 0.000 | 2419.1 | 74.2 | 0.0 | 13.1% | 0 |
| `node-nestjs_sqlite_loopback_1000m` | node-nestjs | sqlite | durable | loopback | 1000m | 35.8 | 646.43 | 832.75 | 0.089 | 0.000 | 2562.7 | 179.0 | 0.0 | 12.5% | 0 |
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
| `go-stdlib_postgres-async_loopback_1000m` | go-stdlib | postgres | async | loopback | 1000m | 335.1 | 6.38 | 39.32 | 0.253 | 0.056 | 950.1 | 9.2 | 206.1 | 40.3% | 0 |
| `node-express_postgres-async_loopback_1000m` | node-express | postgres | async | loopback | 1000m | 321.6 | 11.18 | 46.67 | 0.426 | 0.054 | 1560.9 | 204.7 | 216.6 | 50.8% | 0 |
| `node-express_sqlite_loopback_1000m` | node-express | sqlite | durable | loopback | 1000m | 300.9 | 12.38 | 107.32 | 0.550 | 0.000 | 1885.6 | 103.5 | 0.0 | 49.3% | 0 |
| `rust-poem_postgres-async_loopback_1000m` | rust-poem | postgres | async | loopback | 1000m | 298.1 | 13.86 | 42.80 | 0.449 | 0.065 | 1724.5 | 10.8 | 378.6 | 48.8% | 0 |
| `go-stdlib_sqlite_loopback_1000m` | go-stdlib | sqlite | durable | loopback | 1000m | 295.7 | 10.83 | 321.40 | 0.291 | 0.000 | 1013.5 | 16.5 | 0.0 | 41.1% | 0 |
| `go-gin_postgres_loopback_1000m` | go-gin | postgres | durable | loopback | 1000m | 280.6 | 14.36 | 473.45 | 0.360 | 0.107 | 1703.6 | 11.4 | 201.0 | 51.4% | 0 |
| `rust-poem_postgres-async_k8s-gke-sim_500m+500m` | rust-poem | postgres | async | k8s-gke-sim | 500m+500m | 275.6 | 15.12 | 72.58 | 0.410 | 0.089 | 1858.2 | 12.1 | 381.0 | 51.8% | 0 |
| `rust-poem_mysql-async_loopback_1000m` | rust-poem | mysql | async | loopback | 1000m | 268.1 | 12.99 | 230.14 | 0.397 | 0.089 | 1814.3 | 5.8 | 943.9 | 41.8% | 0 |
| `rust-poem_sqlite_loopback_1000m` | rust-poem | sqlite | durable | loopback | 1000m | 259.2 | 21.89 | 196.29 | 0.451 | 0.000 | 1774.1 | 50.9 | 0.0 | 49.4% | 0 |
| `go-stdlib_mysql_loopback_1000m` | go-stdlib | mysql | durable | loopback | 1000m | 250.6 | 11.77 | 188.41 | 0.195 | 0.110 | 1259.1 | 9.2 | 885.0 | 39.2% | 0 |
| `go-gin_sqlite_loopback_1000m` | go-gin | sqlite | durable | loopback | 1000m | 250.5 | 13.10 | 411.99 | 0.385 | 0.000 | 1570.6 | 17.9 | 0.0 | 43.6% | 0 |
| `rust-poem_postgres_loopback_1000m` | rust-poem | postgres | durable | loopback | 1000m | 249.9 | 16.27 | 506.98 | 0.361 | 0.115 | 1951.9 | 16.3 | 382.6 | 48.0% | 0 |
| `node-express_postgres_loopback_1000m` | node-express | postgres | durable | loopback | 1000m | 249.8 | 15.26 | 249.49 | 0.387 | 0.083 | 1918.0 | 191.5 | 215.0 | 48.1% | 0 |
| `node-express_mysql-async_loopback_1000m` | node-express | mysql | async | loopback | 1000m | 249.5 | 11.02 | 783.13 | 0.371 | 0.066 | 1808.7 | 197.8 | 865.0 | 40.6% | 0 |
| `go-stdlib_postgres_k8s-pod_500m+500m` | go-stdlib | postgres | durable | k8s-pod | 500m+500m | 248.0 | 12.45 | 347.76 | 0.207 | 0.083 | 1211.4 | 9.6 | 207.1 | 41.0% | 0 |
| `go-stdlib_mysql-async_loopback_1000m` | go-stdlib | mysql | async | loopback | 1000m | 245.6 | 6.64 | 355.92 | 0.186 | 0.066 | 1043.4 | 8.7 | 855.0 | 33.0% | 0 |
| `node-nestjs_sqlite_loopback_1000m` | node-nestjs | sqlite | durable | loopback | 1000m | 244.2 | 19.99 | 143.77 | 0.406 | 0.000 | 1704.4 | 148.8 | 0.0 | 42.5% | 0 |
| `go-stdlib_sqlite_loopback_500m` | go-stdlib | sqlite | durable | loopback | 500m | 234.4 | 10.67 | 530.90 | 0.238 | 0.000 | 1060.4 | 13.2 | 0.0 | 35.4% | 0 |
| `java-spring_postgres_loopback_1000m` | java-spring | postgres | durable | loopback | 1000m | 232.0 | 17.51 | 427.53 | 0.507 | 0.125 | 2772.2 | 522.6 | 327.0 | 58.3% | 0 |
| `go-stdlib_postgres_loopback_1000m` | go-stdlib | postgres | durable | loopback | 1000m | 223.2 | 10.62 | 491.03 | 0.173 | 0.072 | 1148.2 | 9.5 | 209.5 | 35.7% | 0 |
| `go-stdlib_mysql_k8s-pod_500m+500m` | go-stdlib | mysql | durable | k8s-pod | 500m+500m | 216.3 | 13.01 | 300.02 | 0.183 | 0.108 | 1344.7 | 9.4 | 883.8 | 37.2% | 0 |
| `node-nestjs_postgres_loopback_1000m` | node-nestjs | postgres | durable | loopback | 1000m | 214.8 | 21.79 | 173.64 | 0.594 | 0.135 | 3492.4 | 248.8 | 212.3 | 62.8% | 0 |
| `rust-poem_postgres_k8s-gke-sim_500m+500m` | rust-poem | postgres | durable | k8s-gke-sim | 500m+500m | 209.9 | 22.24 | 137.08 | 0.334 | 0.122 | 2175.2 | 17.4 | 386.8 | 47.4% | 0 |
| `go-stdlib_postgres_k8s-gke-sim_500m+500m` | go-stdlib | postgres | durable | k8s-gke-sim | 500m+500m | 200.4 | 12.84 | 493.40 | 0.176 | 0.080 | 1275.9 | 9.5 | 206.5 | 37.3% | 0 |
| `node-express_mysql_loopback_1000m` | node-express | mysql | durable | loopback | 1000m | 197.7 | 17.44 | 969.43 | 0.381 | 0.101 | 2488.1 | 175.8 | 1034.0 | 48.0% | 0 |
| `rust-poem_sqlite_loopback_500m` | rust-poem | sqlite | durable | loopback | 500m | 197.3 | 25.42 | 164.79 | 0.335 | 0.000 | 1728.8 | 47.6 | 0.0 | 37.4% | 0 |
| `go-stdlib_mysql_k8s-gke-sim_500m+500m` | go-stdlib | mysql | durable | k8s-gke-sim | 500m+500m | 197.0 | 13.22 | 1282.10 | 0.163 | 0.097 | 1382.9 | 9.8 | 803.7 | 37.1% | 0 |
| `rust-poem_mysql_loopback_1000m` | rust-poem | mysql | durable | loopback | 1000m | 196.2 | 18.18 | 587.34 | 0.309 | 0.129 | 2231.9 | 16.3 | 1017.9 | 44.4% | 0 |
| `node-express_sqlite_loopback_500m` | node-express | sqlite | durable | loopback | 500m | 193.7 | 16.35 | 93.18 | 0.370 | 0.000 | 1975.2 | 97.9 | 0.0 | 34.2% | 0 |
| `rust-poem_postgres_k8s-pod_500m+500m` | rust-poem | postgres | durable | k8s-pod | 500m+500m | 193.2 | 18.26 | 555.09 | 0.295 | 0.087 | 2043.2 | 13.9 | 213.8 | 43.2% | 0 |
| `java-spring_mysql_loopback_1000m` | java-spring | mysql | durable | loopback | 1000m | 192.7 | 24.81 | 118.18 | 0.785 | 0.140 | 4800.8 | 533.0 | 1012.0 | 71.6% | 0 |
| `rust-poem_mysql_k8s-gke-sim_500m+500m` | rust-poem | mysql | durable | k8s-gke-sim | 500m+500m | 192.7 | 21.99 | 392.51 | 0.297 | 0.130 | 2291.7 | 17.6 | 980.5 | 49.3% | 0 |
| `go-gin_mysql_loopback_1000m` | go-gin | mysql | durable | loopback | 1000m | 191.1 | 15.36 | 490.94 | 0.254 | 0.104 | 1915.0 | 9.9 | 900.1 | 41.6% | 0 |
| `node-express_postgres_k8s-gke-sim_500m+500m` | node-express | postgres | durable | k8s-gke-sim | 500m+500m | 179.1 | 28.88 | 144.23 | 0.428 | 0.082 | 2975.8 | 94.7 | 213.3 | 50.2% | 0 |
| `node-nestjs_mysql_loopback_1000m` | node-nestjs | mysql | durable | loopback | 1000m | 173.9 | 22.89 | 801.39 | 0.474 | 0.115 | 3492.6 | 254.2 | 994.9 | 55.1% | 0 |
| `rust-poem_mysql_k8s-pod_500m+500m` | rust-poem | mysql | durable | k8s-pod | 500m+500m | 165.4 | 21.21 | 1222.00 | 0.256 | 0.110 | 2260.9 | 7.3 | 962.8 | 44.9% | 0 |
| `node-express_postgres_k8s-pod_500m+500m` | node-express | postgres | durable | k8s-pod | 500m+500m | 153.5 | 25.58 | 440.97 | 0.375 | 0.067 | 2956.8 | 94.2 | 215.8 | 44.4% | 0 |
| `rust-poem_sqlite-full_loopback_1000m` | rust-poem | sqlite | full | loopback | 1000m | 135.4 | 39.99 | 307.15 | 0.286 | 0.000 | 2155.2 | 38.2 | 0.0 | 36.5% | 0 |
| `node-express-mongo_mongodb_loopback_1000m` | node-express-mongo | mongodb | durable | loopback | 1000m | 134.7 | 49.10 | 229.28 | 0.463 | 0.498 | 7128.2 | 165.8 | 702.5 | 69.4% | 0 |
| `go-stdlib_sqlite-full_loopback_1000m` | go-stdlib | sqlite | full | loopback | 1000m | 133.0 | 30.74 | 1097.20 | 0.174 | 0.000 | 1362.4 | 30.0 | 0.0 | 25.9% | 0 |
