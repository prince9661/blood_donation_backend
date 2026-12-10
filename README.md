# Mobile Blood Donation Platform — Backend

Production-ready Node.js + Express + PostgreSQL (PostGIS) + pg-boss backend for a mobile blood donation platform with escalating geo-radius donor notifications, hospital inventory management, transactional points & badges, and admin controls.

**No Docker, no Redis, no BullMQ** — everything runs on Node.js and local PostgreSQL + PostGIS (including `pg-boss` for durable delayed background jobs).

---

## Architecture Notes

- **Layered structure**:
  - `src/routes/` — Express routers + OpenAPI `@openapi` annotations
  - `src/validators/` — Zod schemas for `body`, `query`, and `params`
  - `src/controllers/` — Thin HTTP controllers (`asyncHandler` + `sendSuccess`)
  - `src/services/` — Business logic, transactions, and escalation orchestration
  - `src/repositories/` — Parameterized Knex/PostGIS SQL queries
  - `src/jobs/` — `pg-boss` initialization and graceful shutdown
  - `src/providers/` — `pushProvider` (FCM via `firebase-admin` with automatic mock fallback) and `emailProvider` (Nodemailer SMTP with console fallback)
  - `src/middlewares/` — JWT `authenticate`, RBAC `authorize(...)`, `validate`, `rateLimiter`, `requestLogger`, `errorHandler`
  - `src/utils/` — Blood compatibility matrix, crypto/Argon2 helpers, pagination, `ApiError`
- **npm Consistent API envelope**:
  - Success: `{ "success": true, "data": ..., "message": "...", "meta"?: ... }`
  - Error: `{ "success": false, "error": { "code": "...", "message": "...", "details": ... } }`
- **Swagger UI**: Served at `/api/docs` (raw spec at `/api/docs.json`).

---

## Escalation Flow

1. When a blood request is created (`POST /api/v1/blood-requests`), it is routed to the specified verified hospital or the nearest approved hospital within 25 km.
2. **Stage 1** runs immediately: queries PostGIS (`ST_DWithin` on `geography(Point, 4326)` with a GiST index) for eligible, available, compatible donors within **2 km** (excluding the requester and anyone already in `request_notifications`).
3. Matching donors receive an in-app notification row + FCM push via `pushProvider`, and are recorded in `request_notifications(request_id, donor_id, stage, sent_at)` so **no donor is ever notified twice** for the same request.
4. A `pg-boss` delayed job is scheduled for Stage 2 using `escalation_wait_seconds` from `settings` (default: `300s` normal/urgent, `120s` critical).
5. Widening stages proceed **2 km → 5 km → 10 km → all eligible compatible donors**.
6. The chain stops immediately if the request is fulfilled, cancelled, expired, or has `acceptedCount >= units_needed`.
7. Exact request location and contact phone remain hidden until a donor accepts.

---

## Key Design Decisions

- **`pg-boss` over Redis/BullMQ**: Stores delayed jobs in PostgreSQL (`pgboss` schema), keeping the stack single-database and durable across restarts.
- **Ledger-based points (`points_ledger`)**: Points are never stored as a mutable counter; balances are summed from `points_ledger` rows written inside the same DB transaction as donation confirmation and `donor_profiles.last_donation_at` updates.
- **Refresh token family rotation**: Refresh tokens are SHA-256 hashed in `refresh_tokens` with a `family_id`. Reuse of a rotated token revokes the entire token family immediately.
- **Graceful provider fallbacks**: Missing `SMTP_HOST` logs emails to Pino; missing Firebase credentials use the mock push provider with masked token logging.

---

## Local Setup (Without Docker)

### 1. Install PostgreSQL and PostGIS locally

#### macOS (Homebrew)

```bash
brew install postgresql@18 postgis
brew services start postgresql@18
echo 'export PATH="/opt/homebrew/opt/postgresql@18/bin:$PATH"' >> ~/.zshrc
source ~/.zshrc
```

#### Ubuntu / Debian Linux

```bash
sudo apt update
sudo apt install -y postgresql postgresql-contrib postgis
sudo systemctl enable --now postgresql
```

#### Windows

1. Download and install PostgreSQL 16 from https://www.postgresql.org/download/windows/
2. Open **Application Stack Builder** (installed with PostgreSQL), select your PostgreSQL 16 instance, and install **PostGIS** under *Spatial Extensions*.
3. Add `C:\Program Files\PostgreSQL\16\bin` to your system `PATH`.

### 2. Create the dev and test databases

```bash
# On macOS/Linux (or in pgAdmin / SQL Shell on Windows):
createdb blood_donation
createdb blood_donation_test

# Enable PostGIS (also handled automatically by the first migration):
psql -d blood_donation -c "CREATE EXTENSION IF NOT EXISTS postgis;"
psql -d blood_donation_test -c "CREATE EXTENSION IF NOT EXISTS postgis;"
```

> Note: If your local PostgreSQL superuser is your OS username instead of `postgres`, set `DB_USER` and `DB_PASSWORD` accordingly in `.env`.

### 3. Configure environment variables

```bash
cp .env.example .env
```

Edit `.env` with your PostgreSQL credentials and JWT secrets.

### 4. Install, migrate, seed, and run

```bash
npm install
npm run migrate
npm run seed
npm run dev
```

- API base URL: `http://localhost:5000/api/v1`
- Swagger UI: `http://localhost:5000/api/docs`
- Postman collection: `postman_collection.json`
- Full endpoint list: `API_ENDPOINTS.md`

### Running Tests & Lint

```bash
npm test
npm run lint
```

---

## Environment Variables Reference

| Variable                          | Default                         | Description                                     |
| --------------------------------- | ------------------------------- | ----------------------------------------------- |
| `NODE_ENV`                      | `development`                 | `development`, `test`, or `production`    |
| `PORT`                          | `5000`                        | HTTP server port                                |
| `APP_NAME`                      | `blood-donation-api`          | Service name in logs                            |
| `API_PREFIX`                    | `/api/v1`                     | API base path                                   |
| `CORS_ORIGIN`                   | `*`                           | Allowed CORS origins (comma-separated or `*`) |
| `DB_HOST`                       | `localhost`                   | PostgreSQL host                                 |
| `DB_PORT`                       | `5432`                        | PostgreSQL port                                 |
| `DB_NAME`                       | `blood_donation`              | Development database name                       |
| `DB_TEST_NAME`                  | `blood_donation_test`         | Test database name                              |
| `DB_USER`                       | `postgres`                    | PostgreSQL username                             |
| `DB_PASSWORD`                   | `""`                          | PostgreSQL password                             |
| `DATABASE_URL`                  | `""`                          | Optional full dev PostgreSQL URI                |
| `TEST_DATABASE_URL`             | `""`                          | Optional full test PostgreSQL URI               |
| `JWT_ACCESS_SECRET`             | *(required)*                  | Secret for 15-min access JWTs                   |
| `JWT_REFRESH_SECRET`            | *(required)*                  | Secret for refresh tokens                       |
| `JWT_ACCESS_EXPIRES_IN`         | `15m`                         | Access token TTL                                |
| `JWT_REFRESH_EXPIRES_DAYS`      | `7`                           | Refresh token TTL in days                       |
| `SMTP_HOST`                     | `""`                          | SMTP host (empty = console fallback)            |
| `SMTP_PORT`                     | `587`                         | SMTP port                                       |
| `SMTP_SECURE`                   | `false`                       | Use TLS (`true`/`false`)                    |
| `SMTP_USER`                     | `""`                          | SMTP username                                   |
| `SMTP_PASS`                     | `""`                          | SMTP password                                   |
| `EMAIL_FROM`                    | `noreply@blooddonation.local` | Sender address                                  |
| `APP_BASE_URL`                  | `http://localhost:5000`       | Base URL for email links                        |
| `FIREBASE_SERVICE_ACCOUNT_PATH` | `""`                          | Path to Firebase service account JSON           |
| `FIREBASE_SERVICE_ACCOUNT_JSON` | `""`                          | Inline Firebase service account JSON            |
| `PGBOSS_SCHEMA`                 | `pgboss`                      | PostgreSQL schema for `pg-boss`               |
| `PGBOSS_ENABLED`                | `true`                        | Enable `pg-boss` background worker            |
| `RATE_LIMIT_WINDOW_MS`          | `900000`                      | General rate-limit window (ms)                  |
| `RATE_LIMIT_MAX`                | `200`                         | Max requests per window                         |
| `AUTH_RATE_LIMIT_WINDOW_MS`     | `900000`                      | Auth rate-limit window (ms)                     |
| `AUTH_RATE_LIMIT_MAX`           | `20`                          | Max auth attempts per window                    |
| `LOG_LEVEL`                     | `info`                        | Pino log level                                  |
