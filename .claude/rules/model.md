---
paths:
  - "src/model/**"
---

# `src/model/` — row + write-input types

Read: [008 – Domain models](../../.cursor/architecture/008-domain-models.md).

- One file per entity: `src/model/{entity}.ts` (singular kebab-case), re-exported from `src/model/index.ts`.
- Row type + create/update/upsert inputs + unions only. No functions with side effects. `type`, never `interface`.
- Field names must match `local-scheduler-web/src/model/` (task, scheduler-run).
