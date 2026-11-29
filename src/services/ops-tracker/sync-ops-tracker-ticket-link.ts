import type { Pool } from 'pg';
import { updateOpsTrackerTicketLink } from '../../data/ops_tracker_ticket_links';
import type { OpsTrackerTicketLink } from '../../model/ops-tracker-ticket-link';
import type { OpsTrackerConfig } from './config';
import { getOpsTrackerExternalTicket, postOpsTrackerExternalTicket } from './ops-tracker-client';

/**
 * Brings one link up to date with ops tracker. With no request yet (or after a failure) it POSTs
 * the stored text with the link id as externalKey (safe to repeat); otherwise it GETs the request.
 * Never throws: communication problems are saved as status 'failed' + last_error and retried by
 * the sync job.
 */
export const syncOpsTrackerTicketLink = async (
  pool: Pool,
  config: OpsTrackerConfig,
  link: OpsTrackerTicketLink,
): Promise<OpsTrackerTicketLink> => {
  const shouldPost = !link.opsRequestId || link.status === 'failed' || link.status === 'pending';
  try {
    const response = shouldPost
      ? await postOpsTrackerExternalTicket(config, link.id, link.reportText)
      : await getOpsTrackerExternalTicket(config, link.opsRequestId as string);

    if (!response.data) {
      // 404 on GET = ops lost the request → POST again next sync; 401/503/5xx → retry later.
      console.error(`❌ [ops-tracker.syncOpsTrackerTicketLink] ${link.id}: ${response.error}`);
      return await updateOpsTrackerTicketLink(pool, { id: link.id, status: 'failed', lastError: response.error });
    }

    const updated = await updateOpsTrackerTicketLink(pool, {
      id: link.id,
      status: response.data.status,
      opsRequestId: response.data.requestId,
      opsTicketId: response.data.ticketId,
      lastError: response.data.error,
    });
    console.log(`✅ [ops-tracker.syncOpsTrackerTicketLink] ${link.id}: ${updated.status}`, {
      ticketId: updated.opsTicketId,
    });
    return updated;
  } catch (error) {
    const message = error instanceof Error ? error.message : 'ops tracker unreachable';
    console.error(`❌ [ops-tracker.syncOpsTrackerTicketLink] ${link.id}: ${message}`);
    return updateOpsTrackerTicketLink(pool, { id: link.id, status: 'failed', lastError: message }).catch(() => link);
  }
};
