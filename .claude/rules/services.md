---
paths:
  - "src/services/**"
  - "index.ts"
---

# `src/services/` — routers, handlers, business logic

Read before editing: [001](../../.cursor/architecture/001-file-and-service-organization.md), [002 – Router factory & handler](../../.cursor/architecture/002-router-factory-and-handler-pattern.md), [004 – Managed clients](../../.cursor/architecture/004-managed-clients-and-startup-init.md) (pg appendix), [006 – Logging & errors](../../.cursor/architecture/006-logging-and-error-response-standards.md), [009 – Local scheduler service](../../.cursor/architecture/009-local-scheduler-service.md).

- Routers: `export const createXRouter = (): Router => ...`; never export a router instance; no logic in routers.
- One handler per file in `routes/`. Order: `getManagedPgPool()` (null → `500`) → validate → `processX()` → try/catch → respond.
- Never construct a `Pool` outside `src/services/managed/initialize-pg-pool.ts`.
- Responses: `{ success: true, data }` / `{ success: false, error }` with `200`/`400`/`500`.
- Emoji log prefixes `🚀 ✅ ❌ 📥 📤 🤖 💾`. `type`, never `interface`. JSDoc on factories, handlers, `processX()`.
- Task mutations must call `registerTaskJobs()` so cron picks them up. Server binds `127.0.0.1` only.
- Never add `src/domains/`.
