# 009 — Local scheduler service

## Status

Accepted (supersedes “No database v1” in earlier drafts)

## Context

`local-scheduler-express-server` is a **local-only** daemon that registers scheduled HTTP tasks against worker Express apps (Lead Studio, etc.), manages worker lifecycle, and persists task catalog and run history. It is not a cloud API.

## Decision

### Security

- Server binds **`127.0.0.1` only**.
- Never expose this server to LAN without auth.
- Task registration via **REST on localhost** (`POST/PATCH/DELETE /api/tasks`); no API keys in v2.

### Persistence v2 (local Postgres)

- **`DATABASE_URL`** — local Postgres database (e.g. `local_scheduler`).
- **`scheduler_project`** — business catalog; see [012](./012-scheduler-projects-and-execution-targets.md).
- **`scheduler_project_repo`** — deploy target per Express repo (`execution_type`, production URL).
- **`scheduled_tasks`** — task catalog; `scheduler_project_repo_id` FK.
- **`scheduler_runs`** — run history (replaces `SCHEDULER_RUNS_DIR` JSON files).
- **`scheduler.local.json`** (gitignored) — **worker machine paths only** (`workers.*.expressDir`, `port`, `nvmSh`). Per-task `enabled` lives in Postgres.
- **Worker PID/logs/manifests** — filesystem under `SCHEDULER_WORKERS_DIR` (default `/tmp/local-scheduler/workers/`): `{workerProjectId}.pid`, `.log`, `.manifest.json` (spawn phase and paths for Hub tail terminals).
- Migrations in `migrations/0NN_*.sql`, applied with `npm run db:apply-migrations -- 0NN` per [010 – No SQL functions](./010-no-sql-functions.md) and [014](./014-scheduler-owns-postgres-migrations-and-seeding.md).

Seed: `data/*.registry.json` remain **fixtures** for `npm run db:seed` (insert-only; `--force` overwrites), not a runtime read path after cutover. See [014](./014-scheduler-owns-postgres-migrations-and-seeding.md).

### Managed client carve-out

This app uses **`getManagedPgPool()`** from `src/services/managed/`, not Supabase. Handlers: get pool → null → `500` → validate → `processX()` → try/catch. See [004](./004-managed-clients-and-startup-init.md) appendix **Local Postgres scheduler**.

### Services

| Service | Path | Role |
|---------|------|------|
| tasks | `src/services/tasks/` | `GET/POST/PATCH/DELETE /api/tasks`, `POST /api/tasks/:id/run-now` (manual run ignores `enabled` and schedule; cron does not) |
| projects | `src/services/projects/` | `GET /api/projects`, `GET /api/projects/:id`, `GET /api/projects/:id/repos` |
| project-repos | `src/services/project-repos/` | `GET /api/project-repos`, `GET /api/project-repos/:id` |
| runs | `src/services/runs/` | `GET /api/runs`, `GET /api/runs/:id` |
| workers | `src/services/workers/` | `GET /api/workers`, `GET /api/workers/:id`, `GET /api/workers/:id/logs` |
| scheduler | `src/services/scheduler/` | In-process `node-cron`; `registerTaskJobs()` after boot and after task mutations |
| worker-lifecycle | `src/services/worker-lifecycle/` | Health probe, async wait with progress logs, spawn worker, stop if started by scheduler |

### Data layer

| Path | Role |
|------|------|
| `src/data/scheduler_project/` | CRUD for `scheduler_project` table |
| `src/data/scheduler_project_repo/` | CRUD for `scheduler_project_repo` table |
| `src/data/scheduled_tasks/` | CRUD for `scheduled_tasks` table |
| `src/data/scheduler_runs/` | CRUD for `scheduler_runs` table |
| `src/data/worker-local-config/` | Read/write `scheduler.local.json` (workers only) |

### Cron and schedule windows

- `node-cron` expressions are **5-field** (minute hour dom month dow) from `buildCronExpression` — never emit a 6-field pattern with a leading `0`, or node-cron treats `*/N` as **every minute**. Weekday + hour range come from the task schedule; `processTick` also guards with `isWithinScheduleWindow`.
- Global `tickInProgress` may skip overlapping ticks while one task is still running.

### Worker lifecycle

- If worker health OK at tick start: call endpoint; **do not** stop worker afterward.
- If scheduler spawned worker: `SIGTERM` after task completes (or fails).
- **`scheduler.local.json` `dependsOn`:** optional per worker (e.g. `my-gmail-manager` → `my-gmail-manager-storage`). Dependencies start first; only PIDs the scheduler spawned are stopped afterward (reverse order). Use separate worker entries with `healthPath` / `startCommand` for Storage Express (`/api/storage/health`, port `3010`).
- Spawn stdout/stderr append to `{workerProjectId}.log`; scheduler console logs `tail -f` path and health-wait progress every 10s.
- Worker spawn shell runs `unset DATABASE_URL` before `npm start` so the scheduler’s `DATABASE_URL` (e.g. `local_scheduler`) does not override each worker’s `.env`.
- Failed health waits attach worker log tail to `scheduler_runs` and thrown error message.
- Luckee Hub may poll `GET /api/workers` and open `tail -F` PTYs on worker projects (see Hub ADR 022).

### Health

- `GET /api/health` includes `database: "ok" | "unavailable"` and `scheduler: { startedAt, lastTickAt, registeredJobCount }`.
- `lastTickAt` moves on every task tick and on a built-in 10-minute heartbeat cron (`scheduler-heartbeat.ts`), so a quiet schedule never looks stuck.

### Always running (launchd)

- `scripts/install-launchd.sh` installs `com.localscheduler.express` (RunAtLoad + KeepAlive; entry `scripts/launchd/run-local-scheduler.sh`) and `com.localscheduler.watchdog` (every 10 minutes; restarts the server via `launchctl kickstart -k` when health fails, the database is unavailable, or `lastTickAt` is older than `SCHEDULER_STALE_AFTER_SECONDS`, default 1200).
- One launchd-managed scheduler per machine; Luckee Hub treats it as already running.

### Scheduled tasks are generic HTTP calls

A task is configuration only (target repo, request, schedule). Domain logic lives in the target service. Example: `on-device-dispatcher-shutdown-idle-workers` (every 10 minutes, `production` execution target `http://127.0.0.1:3010`, never spawned) calls the gateway's `POST /api/dispatcher/jobs/shutdown-idle-workers`; the gateway decides which workers are idle (15 minutes) and stops them.

## Related

- [001 – File & service organization](./001-file-and-service-organization.md)
- [002 – Router factory & handler pattern](./002-router-factory-and-handler-pattern.md)
- [008 – Domain models](./008-domain-models.md)
- [010 – No SQL functions](./010-no-sql-functions.md)
