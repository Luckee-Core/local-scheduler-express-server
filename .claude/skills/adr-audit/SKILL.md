---
name: adr-audit
description: Audit local-scheduler-express-server for compliance with its .cursor/architecture ADRs and AGENTS.md rules. Read-only; produces a findings report with file:line citations. Use when asked to audit, check conventions, or verify ADR compliance.
---

# ADR audit — local-scheduler-express-server

Read-only. Never edit code or ADRs while auditing; the working tree (including uncommitted changes) is in scope. Never run migrations, seeds, or restart launchd.

## Steps

1. Read `.cursor/architecture/README.md` and `.cursor/rules/AGENTS.md`. ADRs 009, 011–014 are product-specific.
2. Baseline: `git status --porcelain | wc -l`, then `npm run typecheck`. Record failures as `build` findings.
3. For every ADR, run its probes (grep/find/ls), then **open every hit** to confirm it before reporting.
4. Check `README.md` and `.env.example` against the code (env vars actually read, ports, routes, ADR ranges).
5. Write the report to chat (do not add files to the repo unless asked).

## Core checks

- **001** no `src/domains/`; handlers only in `routes/` folders.
- **002** routers export `create*Router(): Router`; one handler per file; handler order pool → validate → `processX()` → try/catch → respond; no inline queries.
- **003** one exported CRUD function per `src/data/**` file; no `types.ts` in data; no `req`/`res` in CRUD; `pool: Pool` first.
- **004** no `new Pool(` / `new Client(` outside `src/services/managed/` and `scripts/apply-migrations.ts`; null pool → 500.
- **006** `{ success, data }` / `{ success: false, error }`; emoji log prefixes.
- **008** every table has `src/model/{entity}.ts`, re-exported from `src/model/index.ts`.
- **009** server binds `127.0.0.1`; task mutations call `registerTaskJobs()`.
- **010** no `CREATE FUNCTION/TRIGGER/PROCEDURE`/`EXECUTE FUNCTION` in any `.sql`; `updated_at` set in CRUD.
- **014** SQL only under `migrations/0NN_*.sql` (no `sql/` folder); migrations after `005` have no `DO $$`; `package.json` has `db:apply-migrations`; seeding is insert-only unless `--force`; `.nvmrc` = 22 and `engines.node` = `22.x`. `DATABASE_URL`/`pg` in this repo are the documented exception — do **not** report them.
- `type` not `interface`; JSDoc on factories, handlers, `processX()`, CRUD.

## Report format

```markdown
# ADR audit — local-scheduler-express-server — YYYY-MM-DD
## Summary (counts by severity, typecheck status)
| ADR | file:line | severity | finding | suggested fix |
## ADR is wrong, not the code (proposed amendments)
## Fix plan (PR-sized batches: build → violations → drift → docs)
```

Severity: **violation** (breaks MUST/NEVER) · **drift** (legacy allowed to migrate incrementally) · **doc-only** · **build**.
