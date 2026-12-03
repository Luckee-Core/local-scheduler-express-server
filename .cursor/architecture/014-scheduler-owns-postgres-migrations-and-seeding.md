# 014 — Scheduler owns Postgres; migrations and seeding

## Status

Accepted

## Context

The Luckee conventions (`conventions_manager` DB, storage-express template ADR 011) split every product into web → API express → **storage express**, and only the storage repo may hold `DATABASE_URL`, `pg` and `migrations/*.sql` (`dm.split.storage_owns_pg`, `dm.mig.storage_only`). There is no `scheduler` codebase role.

`local-scheduler-express-server` is a single local daemon ([009](./009-local-scheduler-service.md)). Its cron engine, run recorder, worker lifecycle and ops-tracker sync ([013](./013-ops-tracker-tickets-for-failed-runs.md)) read and write Postgres on every tick. It binds `127.0.0.1`, has no web traffic of its own, and runs only under launchd — never on Railway.

Before this ADR, migrations lived in `sql/migrations/`, `scripts/setup-studio-db.sh` re-ran **every** file on every run (002/003 also rewrite data), and `npm run db:seed` overwrote task `enabled`/`schedule` and repo ports/URLs edited in the UI.

## Decision

### 1) Exception: this repo owns Postgres directly

- No storage express server and no `/api/storage/v1/invoke` layer for the scheduler. The data layer stays in `src/data/{table}/` behind `getManagedPgPool()` ([003](./003-data-layer-crud-boundaries.md), [004](./004-managed-clients-and-startup-init.md)).
- Everything else in the conventions still applies: CRUD boundaries, models in `src/model`, router/handler pattern, no SQL functions ([010](./010-no-sql-functions.md)).
- **No `nixpacks.toml`**: this service is not deployed to Railway. `.nvmrc` (`22`) and `engines: 22.x` are kept so launchd's `nvm use` and local tooling agree with the fleet.

### 2) Migrations follow the storage-template convention

- Location: **`migrations/0NN_name.sql`** at the repo root (`dm.mig.numbered_files`).
- Apply: **`npm run db:apply-migrations -- 0NN`** (`scripts/apply-migrations.ts`, same script as the storage template). Without prefixes it applies every file — **only** for a brand-new database; it creates the database when missing.
- No tracking table (same as every sibling repo); passing the prefix is the safeguard.
- New files: next number, idempotent DDL (`IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`, `DROP CONSTRAINT IF EXISTS` + `ADD`), seed rows with `ON CONFLICT DO NOTHING`. Tables, indexes and `CHECK` only.
- **Never edit an applied migration** (`dm.mig.never_edit_applied`). The anonymous `DO $$` blocks and data `UPDATE`s in `002`/`003` are frozen history; **do not add new `DO` blocks** or procedural SQL.

### 3) Setup and seeding never clobber a live database

| Command | Fresh machine | Existing `local_scheduler` |
|---------|---------------|----------------------------|
| `npm run db:setup` | `createdb` + every migration, then seed | Applies **no** migrations (prints the `-- 0NN` hint), then seeds insert-only |
| `npm run db:apply-migrations -- 0NN` | — | Applies just those files |
| `npm run db:seed` | Inserts all registry rows | **Insert-only**: existing businesses, repos and tasks are kept |
| `npm run db:seed -- --force` | — | Overwrites existing rows from `data/*.registry.json` (resets UI edits to `enabled`, `schedule`, ports, URLs) |

Seeding never deletes rows missing from the registries and never touches `scheduler_runs` or `ops_tracker_ticket_links`.

### 4) Before risky DB work

`pg_dump -Fc local_scheduler > ~/luckee/db-backups/local_scheduler-$(date +%F).dump`. Test new migrations against a scratch database first (`DATABASE_URL=…/local_scheduler_verify npm run db:apply-migrations`), then apply the single prefix to `local_scheduler` and `launchctl kickstart -k gui/$(id -u)/com.localscheduler.express`.

## Consequences

- `/adr-audit` and convention checks will flag `DATABASE_URL`/`pg`/`migrations/` in a non-storage repo; this ADR is the documented exception.
- If the scheduler ever needs to run off this Mac or behind the gateway, revisit with a storage split instead of widening this exception.

## Related

- [009 – Local scheduler service](./009-local-scheduler-service.md)
- [010 – No SQL functions](./010-no-sql-functions.md)
- [012 – Scheduler projects and execution targets](./012-scheduler-projects-and-execution-targets.md)
