import type { Pool } from 'pg';
import type { OpsTrackerTicketLink } from '../../model/ops-tracker-ticket-link';
import { mapOpsTrackerTicketLinkRow } from '../../utils/pg/map-ops-tracker-ticket-link-row';

/**
 * Returns the active (not ticket_deleted) link for a task + error fingerprint, or null.
 */
export const getActiveOpsTrackerTicketLink = async (
  pool: Pool,
  taskId: string,
  errorFingerprint: string,
): Promise<OpsTrackerTicketLink | null> => {
  const result = await pool.query(
    `SELECT * FROM ops_tracker_ticket_links
     WHERE task_id = $1 AND error_fingerprint = $2 AND status <> 'ticket_deleted'`,
    [taskId, errorFingerprint],
  );
  return result.rows[0] ? mapOpsTrackerTicketLinkRow(result.rows[0]) : null;
};
