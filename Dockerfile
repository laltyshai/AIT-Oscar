
# -------------------------
# Frontend build
# -------------------------
FROM oven/bun:1.4.5-slim AS bun

WORKDIR /app

COPY package.json bun.lock ./
RUN bun install --frozen-lockfile
COPY . .

COPY resources ./resources
COPY public ./public
COPY tsconfig.json ./

RUN bun run build


# -------------------------
# Rust build
# -------------------------
FROM rust:1.100.1-slim-bookworm AS builder

WORKDIR /app

COPY . .

# Не использовать внешний shared target-dir из .cargo/config.toml
ENV CARGO_TARGET_DIR=/app/target

RUN cargo build --release --locked


# -------------------------
# Runtime
# -------------------------
FROM debian:bookworm-slim AS runtime

RUN apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    libssl3 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY --from=builder /app/target/release/winter-awards /usr/local/bin/app

COPY --from=bun /app/public ./public

COPY resources/views ./resources/views

COPY storage ./storage

RUN useradd --system --uid 10001 app \
    && chown -R app:app /app

USER app

ENV APP_ENV=production
ENV APP_DEBUG=false
ENV APP_BASE_PATH=/app

EXPOSE 8000

# Apply pending migrations, then serve. `app db:seed` (run by hand) adds the organiser account.
CMD ["sh", "-c", "app migrate --force && exec app"]
