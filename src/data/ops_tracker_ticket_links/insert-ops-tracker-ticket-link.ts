import type { Pool } from 'pg';
import type { InsertOpsTrackerTicketLinkInput, OpsTrackerTicketLink } from '../../model/ops-tracker-ticket-link';
import { mapOpsTrackerTicketLinkRow } from '../../utils/pg/map-ops-tracker-ticket-link-row';

/**
 * Inserts a pending link for a new (task, fingerprint). Returns null when an active link already
 * exists (the unique index decides, so two concurrent failures cannot both insert).
 */
export const insertOpsTrackerTicketLink = async (
  pool: Pool,
  input: InsertOpsTrackerTicketLinkInput,
): Promise<OpsTrackerTicketLink | null> => {
  const now = new Date();
  const result = await pool.query(
    `INSERT INTO ops_tracker_ticket_links (
      id, task_id, error_fingerprint, error_signature, error_sample, report_text, status,
      first_run_id, last_run_id, first_seen_at, last_seen_at, created_at, updated_at
    ) VALUES ($1::uuid, $2, $3, $4, $5, $8, 'pending', $6::uuid, $6::uuid, $7, $7, $7, $7)
    ON CONFLICT (task_id, error_fingerprint) WHERE status <> 'ticket_deleted' DO NOTHING
    RETURNING *`,
    [input.id, input.taskId, input.errorFingerprint, input.errorSignature, input.errorSample, input.runId, now, input.reportText],
  );
  return result.rows[0] ? mapOpsTrackerTicketLinkRow(result.rows[0]) : null;
};
