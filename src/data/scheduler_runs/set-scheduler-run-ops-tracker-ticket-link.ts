import type { Pool } from 'pg';

/**
 * Points a failed run at the ops tracker ticket link it was counted against (ADR 013).
 */
export const setSchedulerRunOpsTrackerTicketLink = async (
  pool: Pool,
  runId: string,
  linkId: string,
): Promise<void> => {
  await pool.query(`UPDATE scheduler_runs SET ops_tracker_ticket_link_id = $2::uuid WHERE id = $1::uuid`, [
    runId,
    linkId,
  ]);
};
