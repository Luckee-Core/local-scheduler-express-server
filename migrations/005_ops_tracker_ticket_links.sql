-- 005 Ops tracker ticket links (ADR 013): one ops-tracker ticket per (task, error fingerprint).
-- A failed run is fingerprinted; a new fingerprint gets a row (inserted BEFORE calling ops tracker,
-- so concurrent failures cannot create two tickets), a known one only bumps counters and comments.
-- The row id is sent to ops tracker as externalKey. A ticket deleted in ops → status
-- 'ticket_deleted', which frees the (task, fingerprint) pair for a new row and ticket.
-- Idempotent: tables, columns, indexes and CHECK only.

CREATE TABLE IF NOT EXISTS ops_tracker_ticket_links (
  id uuid PRIMARY KEY,
  task_id text NOT NULL REFERENCES scheduled_tasks(id) ON DELETE CASCADE,
  error_fingerprint text NOT NULL,
  error_signature text NOT NULL,
  error_sample text NOT NULL,
  -- Text sent to ops tracker (kept so a failed POST can be retried with the same content)
  report_text text NOT NULL,
  status text NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'needs_review', 'processing', 'created', 'failed', 'ticket_deleted')),
  ops_request_id text,
  ops_ticket_id text,
  last_error text,
  first_run_id uuid REFERENCES scheduler_runs(id) ON DELETE SET NULL,
  last_run_id uuid REFERENCES scheduler_runs(id) ON DELETE SET NULL,
  occurrence_count integer NOT NULL DEFAULT 1 CHECK (occurrence_count >= 1),
  occurrences_since_comment integer NOT NULL DEFAULT 0 CHECK (occurrences_since_comment >= 0),
  first_seen_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  last_commented_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS ops_tracker_ticket_links_active_uq
  ON ops_tracker_ticket_links (task_id, error_fingerprint)
  WHERE status <> 'ticket_deleted';
CREATE INDEX IF NOT EXISTS ops_tracker_ticket_links_task_idx
  ON ops_tracker_ticket_links (task_id, last_seen_at DESC);
CREATE INDEX IF NOT EXISTS ops_tracker_ticket_links_status_idx
  ON ops_tracker_ticket_links (status);

-- Every failed run points at the link (and so the ticket) it was counted against.
ALTER TABLE scheduler_runs
  ADD COLUMN IF NOT EXISTS ops_tracker_ticket_link_id uuid REFERENCES ops_tracker_ticket_links(id) ON DELETE SET NULL;
CREATE INDEX IF NOT EXISTS scheduler_runs_ops_tracker_ticket_link_idx
  ON scheduler_runs (ops_tracker_ticket_link_id);
