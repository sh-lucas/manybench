FROM rust:1-bookworm AS builder

WORKDIR /app

ENV CFLAGS="-O3 -DSQLITE_DEFAULT_MEMSTATUS=0 -DSQLITE_OMIT_PROGRESS_CALLBACK -DSQLITE_OMIT_SHARED_CACHE -DSQLITE_THREADSAFE=2 -DSQLITE_MAX_MMAP_SIZE=1073741824"

# Cache dependencies first
COPY Cargo.toml Cargo.lock ./
RUN mkdir -p src && echo 'fn main() {}' > src/main.rs && \
    cargo build --release && \
    rm -rf src

# Build real application
COPY schemas ./schemas
COPY src ./src
RUN touch src/main.rs && cargo build --release

FROM debian:bookworm-slim

RUN apt-get update && \
    apt-get install -y --no-install-recommends ca-certificates && \
    rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY --from=builder /app/target/release/rust-poem-rusqlite /app/rust-poem-rusqlite

EXPOSE 8080
ENV PORT=8080

CMD ["/app/rust-poem-rusqlite"]
