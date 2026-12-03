---
paths:
  - "migrations/**"
  - "**/*.sql"
  - "scripts/apply-migrations.ts"
  - "scripts/setup-studio-db.sh"
---

# SQL migrations

Read: [010 – No SQL functions](../../.cursor/architecture/010-no-sql-functions.md), [014 – Scheduler owns Postgres; migrations and seeding](../../.cursor/architecture/014-scheduler-owns-postgres-migrations-and-seeding.md).

- Tables, indexes, `CHECK` only. **Never** `CREATE FUNCTION`, `CREATE TRIGGER`, `CREATE PROCEDURE`, `EXECUTE FUNCTION`, and **no new `DO $$` blocks** (the ones in `002` are frozen history).
- Idempotent: `CREATE TABLE/INDEX IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`, `DROP CONSTRAINT IF EXISTS` then `ADD`; seed rows `ON CONFLICT DO NOTHING`.
- `id`/`created_at`/`updated_at` on new tables; `default now()` / `gen_random_uuid()` are fine; `updated_at` is set by CRUD code. `TEXT` + `CHECK` instead of enums; `timestamptz`; index FKs; explicit `ON DELETE`.
- New file = next number (`006_name.sql`, …); **never edit an applied migration**.
- Apply with `npm run db:apply-migrations -- 0NN` (always pass the prefix on `local_scheduler`; `002`/`003` rewrite data). Test on a scratch DB first: `DATABASE_URL=…/local_scheduler_verify npm run db:apply-migrations`.
- After a new table: model in `src/model/`, CRUD in `src/data/{table}/`, then restart via launchd.
