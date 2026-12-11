# SRE Operational Runbook — `sre-observability-api`

## 1. Topology and Ports

| Component | Role | Internal Port | Default Exposed Port (Local) |
| :--- | :--- | :--- | :--- |
| `api` (`sre-observability-api`) | Node.js / Express REST API | `3000` | `3000` |
| `db` (`sre-observability-db`) | PostgreSQL 16 relational database | `5432` | `5432` |

* **Liveness (`GET /health`):** Verifies that the HTTP process is responsive (`200 UP`). It does not query the database to avoid restart cascades caused by transient PostgreSQL unavailability.
* **Readiness (`GET /ready`):** Runs `SELECT 1` via the PostgreSQL pool and records `latency_ms`. Returns `200 READY` or `503 NOT_READY` when the database is unavailable.

## 2. Incident Triage and Mitigation

### Symptom A: `GET /ready` returning `503 NOT_READY`

**1. Confirm traffic isolation and service status**

```bash
   docker compose ps
   curl -i http://localhost:3000/health
   curl -i http://localhost:3000/ready
```

**2. Inspect API and PostgreSQL logs**

```bash
docker compose logs --tail=100 api
docker compose logs --tail=100 db
```
**3. Check active connections and locks in PostgreSQL (when the database is reachable)**

```sql
SELECT pid, state, wait_event_type, wait_event, query_start, left(query, 120) AS query
FROM pg_stat_activity
WHERE datname = current_database()
ORDER BY query_start ASC;
```
> [!NOTE]
> ### Mitigation
> If the database is restarting or temporarily saturated, allow the connection pool's exponential backoff retry logic to recover.
> If there is prolonged blocking or connection exhaustion, terminate stuck/idle sessions or scale/restart the db service.

### Symptom B: Anomalous latency spikes (duration_ms > 500)

**1. Filter slow requests in the logs checking `duration_ms`, `http.path`, `http.status_code`, and `request_id`.**

**2. Check container CPU/memory saturation and slow queries in the database**

```
docker stats --no-stream
```
```sql
SELECT pid, now() - query_start AS elapsed, state, left(query, 120) AS query
FROM pg_stat_activity
WHERE state = 'active' AND datname = current_database()
ORDER BY elapsed DESC;
```
> [!NOTE]
> ### Mitigation
> Review indexes in `sql/init.sql`, pool size (`DB_POOL_MAX`), and `statement_timeout.
> Reduce concurrent load or adjust resources if contention persists.

### Symptom C: Container terminated with OOMKilled / exit code 137
** 1. Check container exit state**

```bash
docker compose ps -a
docker inspect sre-observability-api --format='{{.State.Status}} exit={{.State.ExitCode}} oom={{.State.OOMKilled}}'
```

> [!NOTE]
> ### Mitigation
> Investigate memory spikes (large payloads, retained references, or missing memory limits).
> Adjust container memory limits in the orchestrator and monitor behavior after restart.

## 3. Datadog Log Management Forensic Queries

* Application errors: `service:sre-observability-api status:error`
* High-latency requests: `service:sre-observability-api @duration_ms:>500`
* End-to-end request trace: `service:sre-observability-api @request_id:"<REQUEST_ID>"`
