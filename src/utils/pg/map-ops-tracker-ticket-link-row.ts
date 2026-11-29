import type { OpsTrackerTicketLink } from '../../model/ops-tracker-ticket-link';

const toIso = (value: unknown): string => (value instanceof Date ? value.toISOString() : String(value));
const toIsoOrNull = (value: unknown): string | null => (value === null || value === undefined ? null : toIso(value));
const toStringOrNull = (value: unknown): string | null => (value === null || value === undefined ? null : String(value));

/**
 * Maps a Postgres row to OpsTrackerTicketLink.
 */
export const mapOpsTrackerTicketLinkRow = (row: Record<string, unknown>): OpsTrackerTicketLink => ({
  id: String(row.id),
  taskId: String(row.task_id),
  errorFingerprint: String(row.error_fingerprint),
  errorSignature: String(row.error_signature),
  errorSample: String(row.error_sample),
  reportText: String(row.report_text),
  status: row.status as OpsTrackerTicketLink['status'],
  opsRequestId: toStringOrNull(row.ops_request_id),
  opsTicketId: toStringOrNull(row.ops_ticket_id),
  lastError: toStringOrNull(row.last_error),
  firstRunId: toStringOrNull(row.first_run_id),
  lastRunId: toStringOrNull(row.last_run_id),
  occurrenceCount: Number(row.occurrence_count),
  occurrencesSinceComment: Number(row.occurrences_since_comment),
  firstSeenAt: toIso(row.first_seen_at),
  lastSeenAt: toIso(row.last_seen_at),
  lastCommentedAt: toIsoOrNull(row.last_commented_at),
  createdAt: toIso(row.created_at),
  updatedAt: toIso(row.updated_at),
});
