import type { Pool } from 'pg';
import type { OpsTrackerTicketLink } from '../../model/ops-tracker-ticket-link';
import { mapOpsTrackerTicketLinkRow } from '../../utils/pg/map-ops-tracker-ticket-link-row';

/**
 * Links still waiting on ops tracker (no ticket yet), oldest first.
 */
export const listOpsTrackerTicketLinksToSync = async (pool: Pool, limit = 50): Promise<OpsTrackerTicketLink[]> => {
  const result = await pool.query(
    `SELECT * FROM ops_tracker_ticket_links
     WHERE status IN ('pending', 'needs_review', 'processing', 'failed')
     ORDER BY updated_at ASC
     LIMIT $1`,
    [limit],
  );
  return result.rows.map(mapOpsTrackerTicketLinkRow);
};
