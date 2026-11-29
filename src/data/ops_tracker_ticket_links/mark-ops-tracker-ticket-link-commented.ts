import type { Pool } from 'pg';
import type { OpsTrackerTicketLink } from '../../model/ops-tracker-ticket-link';
import { mapOpsTrackerTicketLinkRow } from '../../utils/pg/map-ops-tracker-ticket-link-row';

/**
 * Records that a recurrence comment was posted: resets the since-comment counter.
 */
export const markOpsTrackerTicketLinkCommented = async (
  pool: Pool,
  linkId: string,
): Promise<OpsTrackerTicketLink> => {
  const now = new Date();
  const result = await pool.query(
    `UPDATE ops_tracker_ticket_links SET
      occurrences_since_comment = 0,
      last_commented_at = $2,
      updated_at = $2
    WHERE id = $1::uuid
    RETURNING *`,
    [linkId, now],
  );
  if (!result.rows[0]) throw new Error(`ops_tracker_ticket_links row not found: ${linkId}`);
  return mapOpsTrackerTicketLinkRow(result.rows[0]);
};
