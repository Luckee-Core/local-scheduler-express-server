# Express Server Template — Agent Rules

BEFORE implementing ANY feature, you MUST:
1. Read `.cursor/architecture/README.md`.
2. Search `.cursor/architecture/` for relevant Express ADRs.
3. Follow documented patterns EXACTLY.

## Layout (no `src/domains/`)

| Path | Purpose |
|------|---------|
| **`src/data/{table}/`** | **CRUD only** — one folder per database table, one function per file |
| **`src/services/{feature}/`** | Routers, handlers, `processX()` action/business logic |
| **`src/services/middleware`**, **`health`**, **`server`** | Cross-cutting (shipped in starter) |
| **`src/utils/{feature}/`** | Pure helpers used 2+ times |

**Never** add `src/domains/`. Business logic that uses CRUD belongs in **`src/services`**, not in `src/data`.

## Services (HTTP + business logic)

- ALWAYS organize API features in `src/services/{feature}/` with `router.ts`, `routes/`, optional `config.ts` and `types.ts`.
- MUST use router factory pattern: `createXRouter(): Router`; NEVER export a router instance directly.
- ALWAYS keep routers thin: route definitions only, no business logic.
- ALWAYS keep handlers in `src/services/{feature}/routes/` with one handler per file.
- ALWAYS put action/business logic in `processX()` files in the same `src/services/{feature}/` folder.
- MUST use `type` and NEVER use `interface`.

## Handlers

- MUST follow: (1) get managed client, (2) validate request, (3) call `processX()`, (4) try/catch, (5) return response.
- NEVER inline business logic or database queries in handlers.
- MUST add JSDoc on router factories, handlers, and `processX()` functions.
- MUST return `{ success: false, error }` with `500` on server errors; `200` / `400` per ADR 006.

## Data layer (`src/data/{table}/`)

- MUST place **only** database CRUD in `src/data/{table}/` — **one folder per table**.
- MUST keep **one CRUD function per file** with JSDoc.
- MUST NOT put business rules, HTTP, or orchestration in `src/data/`.
- NEVER inline queries in handlers or `processX()` — call data functions instead.

## Managed clients & edge

- **This app:** MUST use `getManagedPgPool()` for database routes; NEVER `new Pool()` in handlers, services, or data code. Initialize pool once at startup; null-check before use → `500`. See ADR 004 appendix and ADR 009.
- Other template apps: `getManagedSupabaseClient()` / `getManagedAnthropicClient()` when added.
- Supabase edge functions MUST ONLY call Railway endpoints (N/A for local scheduler).

## Database (ADR 014)

- Migrations: `migrations/0NN_name.sql`; apply with `npm run db:apply-migrations -- 0NN` (always pass the prefix on an existing DB). Never edit an applied migration; no new `DO $$` blocks.
- Seeding: `npm run db:seed` is insert-only; `--force` overwrites UI edits — only when asked.
- The server runs under launchd on :3022; restart with `launchctl kickstart -k gui/$(id -u)/com.localscheduler.express`, don't start a second instance.

## Logging

Use emoji prefixes: `🚀` `✅` `❌` `📥` `📤` `🤖` `💾`

## Quick reference

- [001 – File & service organization](./architecture/001-file-and-service-organization.md)
- [002 – Router factory & handler pattern](./architecture/002-router-factory-and-handler-pattern.md)
- [003 – Data layer CRUD boundaries](./architecture/003-data-layer-crud-boundaries.md)
- [004 – Managed clients & startup init](./architecture/004-managed-clients-and-startup-init.md)
- [005 – Edge functions Railway-only](./architecture/005-edge-functions-railway-only.md)
- [006 – Logging & error response standards](./architecture/006-logging-and-error-response-standards.md)
- [007 – Starter template layout](./architecture/007-starter-template-layout.md)
- [008 – Domain models](./architecture/008-domain-models.md)
- [009 – Local scheduler service](./architecture/009-local-scheduler-service.md)
- [010 – No SQL functions](./architecture/010-no-sql-functions.md)
- [011 – Remote worker base URL](./architecture/011-remote-worker-base-url.md)
- [012 – Scheduler projects and execution targets](./architecture/012-scheduler-projects-and-execution-targets.md)
- [013 – Ops tracker tickets for failed runs](./architecture/013-ops-tracker-tickets-for-failed-runs.md)
- [014 – Scheduler owns Postgres; migrations and seeding](./architecture/014-scheduler-owns-postgres-migrations-and-seeding.md)
