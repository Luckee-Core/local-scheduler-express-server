# local-scheduler-express-server

Local-only cron daemon (127.0.0.1:3022): task registry, `node-cron` engine, worker spawn/stop, run history and ops-tracker tickets in local Postgres `local_scheduler`. Runs under launchd (`com.localscheduler.express` + watchdog).

- Dev: `npm run dev` — only when launchd is not running it (`launchctl print gui/$(id -u)/com.localscheduler.express`). Restart the live one: `launchctl kickstart -k gui/$(id -u)/com.localscheduler.express`.
- Typecheck: `npm run typecheck` (covers `index.ts`, `src/`, `scripts/`).
- Before any feature, read `.cursor/architecture/README.md` and the ADRs it points to. Path-scoped reminders load from `.claude/rules/` when you touch `src/data`, `src/services`, `src/model`, or SQL.
- Database ([014](.cursor/architecture/014-scheduler-owns-postgres-migrations-and-seeding.md)): this repo owns Postgres directly (documented exception to the storage-express split). Migrations in `migrations/0NN_*.sql`; apply with `npm run db:apply-migrations -- 0NN` — always pass the prefix on the existing DB. `npm run db:seed` is insert-only; `-- --force` overwrites UI edits, only when asked.
- If no ADR covers a decision, propose a new ADR before writing code.
- `/adr-audit` checks the repo against its ADRs (read-only report).

## Agent rules (single source of truth, shared with Cursor)

@.cursor/rules/AGENTS.md
