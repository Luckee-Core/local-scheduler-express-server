import type { Pool } from 'pg';
import type { OpsTrackerTicketLink, UpdateOpsTrackerTicketLinkInput } from '../../model/ops-tracker-ticket-link';
import { mapOpsTrackerTicketLinkRow } from '../../utils/pg/map-ops-tracker-ticket-link-row';

/**
 * Saves what ops tracker answered: status, request id, ticket id (omitted ids are unchanged)
 * and the last communication error (null clears it).
 */
export const updateOpsTrackerTicketLink = async (
  pool: Pool,
  input: UpdateOpsTrackerTicketLinkInput,
): Promise<OpsTrackerTicketLink> => {
  const result = await pool.query(
    `UPDATE ops_tracker_ticket_links SET
      status = $2,
      ops_request_id = COALESCE($3, ops_request_id),
      ops_ticket_id = COALESCE($4, ops_ticket_id),
      last_error = $5,
      updated_at = $6
    WHERE id = $1::uuid
    RETURNING *`,
    [input.id, input.status, input.opsRequestId ?? null, input.opsTicketId ?? null, input.lastError, new Date()],
  );
  if (!result.rows[0]) throw new Error(`ops_tracker_ticket_links row not found: ${input.id}`);
  return mapOpsTrackerTicketLinkRow(result.rows[0]);
};
