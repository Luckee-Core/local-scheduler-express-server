import type { Pool } from 'pg';
import { listOpsTrackerTicketLinks } from '../../data/ops_tracker_ticket_links';
import type { OpsTrackerTicketLink } from '../../model/ops-tracker-ticket-link';

/**
 * Lists ops tracker ticket links (optionally for one task), most recently seen first.
 */
export const processListOpsTrackerTicketLinks = async (
  pool: Pool,
  filter: { taskId?: string },
): Promise<OpsTrackerTicketLink[]> => listOpsTrackerTicketLinks(pool, filter);
