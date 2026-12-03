---
paths:
  - "src/data/**"
---

# `src/data/` — CRUD only

Read before editing: [003 – Data layer CRUD boundaries](../../.cursor/architecture/003-data-layer-crud-boundaries.md), [008 – Domain models](../../.cursor/architecture/008-domain-models.md).

- One table folder, **one exported CRUD function per file**, JSDoc on each.
- **No `types.ts` here** — import row/input types from `src/model/{entity}`.
- No business rules, orchestration, or HTTP (`req`/`res`) in CRUD files.
- Barrel `index.ts` exports CRUD functions only.
- Data functions take `pool: Pool` first and never call `getManagedPgPool()` or `new Pool()` themselves.
- `updated_at` is set in the UPDATE statement (no triggers — ADR 010).
- `worker-local-config/` is the one non-table folder: it reads `scheduler.local.json` (machine paths only).
