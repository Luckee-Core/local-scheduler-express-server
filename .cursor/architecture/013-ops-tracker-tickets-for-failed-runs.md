# 013 – Ops tracker tickets for failed runs

## Status

Accepted. Uses my-ops-tracker Express ADR 046 (`/api/external/tickets`).

## Context

Failed scheduled runs were only visible in run history. They should become tickets in ops tracker. Each distinct error gets **one** ticket: a task can have several tickets (one per error), but a repeat of the same error must not create another ticket. Ops tracker turns text into a ticket and routes it to the project. It does no de-duplication for external callers, so de-duplication happens here.

## Decision

1. **Fingerprint** (`src/utils/ops-tracker/build-error-fingerprint.ts`). For an HTTP failure, the signature is `http <status>: <message>`, where the message is the body's JSON `error` / `message` / `detail` or its first text line. (The `error` column is only "HTTP 500", which would merge different bugs.) For a thrown failure it is `error: <message>`. The text is normalized: UUIDs, timestamps, dates, times, hex strings and numbers become placeholders, whitespace is collapsed, and the result is cut to 300 characters. The fingerprint is the first 32 hex characters of its sha256. Worker log tails are not part of it.
2. **Table `ops_tracker_ticket_links`** (migration 005) has one row per (task, fingerprint). A partial unique index applies `WHERE status <> 'ticket_deleted'`. Columns: status `pending | needs_review | processing | created | failed | ticket_deleted`, `ops_request_id`, `ops_ticket_id`, `report_text` (what was sent, kept for retries), `error_sample`, first/last run, `occurrence_count`, `occurrences_since_comment`, `last_commented_at`, `last_error`. `scheduler_runs.ops_tracker_ticket_link_id` ties every failed run to its link and so to its ticket.
3. **On a failed run** (`processReportFailedRunToOpsTracker`, started in the background from `processExecuteTask`; skipped runs are ignored):
   - **New fingerprint:** insert the `pending` link **first** (`ON CONFLICT DO NOTHING`, so concurrent failures cannot both win). Then POST the text with **`externalKey` = link id**. The text names the business, repo, task, error and an excerpt; ops routes by business/repo name.
   - **Known fingerprint:** increment the counters and link the run. Once the ticket exists, POST a **"seen again" comment**, at most once per `OPS_TRACKER_COMMENT_INTERVAL_HOURS` (default 24; the comment includes the count since the last one). While no ticket exists yet, it re-syncs instead of commenting.
   - **Ticket deleted in ops** (comment returns 404): the link becomes `ticket_deleted`, and a new link with a new key and new ticket is opened for that run.
4. **Sync job** (`*/10 * * * *`, `processSyncOpsTrackerTicketLinks`). For links in `pending | failed` it POSTs again (safe: ops is idempotent on the key). For `needs_review | processing` it GETs, which picks up the ticket id once a person creates the ticket in ops' Brain Dump.
5. **Config:** `OPS_TRACKER_API_URL` + `EXPRESS_GATEWAY_GATE_SECRET`. Ops tracker is another app, so calls go through the **express gateway** (`http://127.0.0.1:3115/my-ops-tracker`, header `x-dispatcher-gate-secret`); the ops dispatcher then injects ops' own service secret on `/api/external/*`. A comment 404 only retires a link when ops itself says `Ticket not found` (a gateway 404 is an error, retried later). If either is unset, reporting is disabled. Reporting never throws and never delays or changes a run's result.
6. **Read API:** `GET /api/ops-tracker-ticket-links?taskId=`.

## Consequences

- An error whose text changes in ways the normalizer misses (e.g. a word that differs between runs) gets a new ticket. Tune `normalizeErrorText` if that shows up.
- Links survive task edits. Deleting a task cascades its links.
