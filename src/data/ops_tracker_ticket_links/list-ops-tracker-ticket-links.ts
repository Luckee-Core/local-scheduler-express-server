import type { Pool } from 'pg';
import type { OpsTrackerTicketLink } from '../../model/ops-tracker-ticket-link';
import { mapOpsTrackerTicketLinkRow } from '../../utils/pg/map-ops-tracker-ticket-link-row';

/**
 * Lists links, most recently seen first; optionally for one task.
 */
export const listOpsTrackerTicketLinks = async (
  pool: Pool,
  filter: { taskId?: string; limit?: number } = {},
): Promise<OpsTrackerTicketLink[]> => {
  const limit = Math.min(Math.max(filter.limit ?? 200, 1), 1000);
  const result = await pool.query(
    `SELECT * FROM ops_tracker_ticket_links
     WHERE ($1::text IS NULL OR task_id = $1)
     ORDER BY last_seen_at DESC
     LIMIT $2`,
    [filter.taskId ?? null, limit],
  );
  return result.rows.map(mapOpsTrackerTicketLinkRow);
};
