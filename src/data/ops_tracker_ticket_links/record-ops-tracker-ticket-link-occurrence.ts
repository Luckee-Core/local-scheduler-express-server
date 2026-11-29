import type { Pool } from 'pg';
import type { OpsTrackerTicketLink } from '../../model/ops-tracker-ticket-link';
import { mapOpsTrackerTicketLinkRow } from '../../utils/pg/map-ops-tracker-ticket-link-row';

/**
 * Counts one more failed run against a link (atomic increment) and makes it the latest run.
 */
export const recordOpsTrackerTicketLinkOccurrence = async (
  pool: Pool,
  linkId: string,
  runId: string,
): Promise<OpsTrackerTicketLink> => {
  const now = new Date();
  const result = await pool.query(
    `UPDATE ops_tracker_ticket_links SET
      occurrence_count = occurrence_count + 1,
      occurrences_since_comment = occurrences_since_comment + 1,
      last_run_id = $2::uuid,
      last_seen_at = $3,
      updated_at = $3
    WHERE id = $1::uuid
    RETURNING *`,
    [linkId, runId, now],
  );
  if (!result.rows[0]) throw new Error(`ops_tracker_ticket_links row not found: ${linkId}`);
  return mapOpsTrackerTicketLinkRow(result.rows[0]);
};
