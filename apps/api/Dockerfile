# Build context: repository root (see deploy/compose.yaml).
FROM rust:1.93-slim-bookworm AS build
WORKDIR /src
# Cache dependencies separately from the application code.
COPY apps/api/Cargo.toml apps/api/Cargo.lock ./
RUN mkdir src && echo 'fn main() {}' > src/main.rs && echo '' > src/lib.rs \
 && cargo build --release --locked && rm -rf src
COPY apps/api/src ./src
COPY apps/api/migrations ./migrations
RUN touch src/main.rs src/lib.rs && cargo build --release --locked

FROM debian:bookworm-slim
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates \
 && rm -rf /var/lib/apt/lists/* \
 && useradd --system --uid 10001 --home /app epitaph \
 && mkdir -p /app/data/uploads && chown -R epitaph /app
WORKDIR /app
COPY --from=build /src/target/release/epitaph-api /usr/local/bin/epitaph-api
USER epitaph
ENV APP_ENV=production API_HOST=0.0.0.0 API_PORT=3000
EXPOSE 3000
CMD ["epitaph-api"]
