# SRE Observability Node API `sre-observability-node-api`)

A standalone, containerized Node.js (ES Modules) REST API with PostgreSQL and Docker Compose, engineered around core Site Reliability Engineering (SRE) practices: fail-fast environment validation, Datadog-ready structured JSON logging, end-to-end `X-Request-Id` correlation, decoupled liveness `/health`) and readiness `/ready`) probes, exponential backoff database reconnection, and graceful shutdown.

## Architecture and Components

* *`src/config/env.js`:** Fail-fast startup validation for required runtime environment variables.

* *`src/config/logger.js`:** Structured JSON logger `pino`) writing to `stdout` with `timestamp`, `level`, `service`, `env`, `version`, and sensitive field redaction `authorization`, `password`, `token`, `credit_card`).

* *`src/middlewares/requestContext.js`:** Generates or propagates `X-Request-Id`, attaches a request-scoped child logger `req.log`), and logs request completion with `duration_ms`.

* *`src/db/pool.js`:** Configured `pg.Pool` with explicit connection/idle/statement timeouts, database health probes, and `waitForDatabase` exponential backoff retries.

* *`src/routes/health.js` & `src/routes/tasks.js`:** `/health`, `/ready`, and parameterized CRUD endpoints for `/tasks`.

* *`src/middlewares/errorHandler.js`:** Centralized error handler mapping PostgreSQL errors (such as invalid UUID `22P02`) into consistent JSON payloads.

* *`src/server.js`:** Startup database readiness gate and graceful shutdown lifecycle on `SIGTERM` and `SIGINT`.

* *`Dockerfile` & `docker-compose.yml`:** Multi-stage non-root production container image and local orchestration with PostgreSQL 16 and healthchecks.

## Environment Variables

See `.env.example` for the full template. Key variables include:

| Variable | Description | Example |

| :--- | :--- | :--- |

| `PORT` | HTTP server listening port | `3000` |

| `NODE_ENV` | Runtime environment | `development` / `production` |

| `LOG_LEVEL` | Minimum `pino` log level | `info` |

| `APP_VERSION` | Service version emitted in structured logs | `1.0.0` |

| `DB_HOST` | PostgreSQL hostname `db` inside Docker Compose) | `db` |

| `DB_PORT` | PostgreSQL port | `5432` |

| `DB_NAME` | Target database name | `sre_tasks` |

| `DB_USER` | PostgreSQL user | `postgres` |

| `DB_PASSWORD` | PostgreSQL password (required by Compose) | `your_secure_password` |

| `DB_POOL_MAX` | Maximum connections in `pg.Pool` | `10` |

## Quickstart (Local Docker Compose)

1. Create your local `.env` file from the example template:

   ```bash

   cp .env.example .env

   ```

   Set a strong `DB_PASSWORD` value in `.env`.

2. Start PostgreSQL and the API:

   ```bash

   docker compose up --build -d

   docker compose ps

   ```

3. Verify liveness, readiness, and CRUD operations:

   ```bash

   curl -i [http://localhost:3000/health](http://localhost:3000/health)

   curl -i [http://localhost:3000/ready](http://localhost:3000/ready)

   curl -s -X POST [http://localhost:3000/tasks](http://localhost:3000/tasks) \

     -H "Content-Type: application/json" \

     -H "X-Request-Id: req-demo-001" \

     -d '{"title":"Validate readiness and structured logs","priority":"high"}'

   curl -s [http://localhost:3000/tasks](http://localhost:3000/tasks)

   ```

4. Test graceful shutdown and tear down the stack:

   ```bash

   docker compose stop api

   docker compose logs api --tail=15

   docker compose down

   ```

## Automated Tests

```bash

npm test

```

For on-call triage procedures, failure simulations, and Datadog log queries, see <./docs/[RUNBOOK.md](http://RUNBOOK.md)>.