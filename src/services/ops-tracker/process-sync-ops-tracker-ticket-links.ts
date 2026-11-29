import type { Pool } from 'pg';
import { listOpsTrackerTicketLinksToSync } from '../../data/ops_tracker_ticket_links';
import { readOpsTrackerConfig } from './config';
import { syncOpsTrackerTicketLink } from './sync-ops-tracker-ticket-link';

let syncInProgress = false;

/**
 * Periodic job (ADR 013): re-checks links still waiting on ops tracker — retries failed POSTs and
 * picks up ticket ids once a person creates a needs_review ticket in Brain Dump. Never throws.
 */
export const processSyncOpsTrackerTicketLinks = async (pool: Pool): Promise<void> => {
  const config = readOpsTrackerConfig();
  if (!config || syncInProgress) return;
  syncInProgress = true;
  try {
    const links = await listOpsTrackerTicketLinksToSync(pool);
    for (const link of links) {
      await syncOpsTrackerTicketLink(pool, config, link);
    }
    if (links.length > 0) console.log(`✅ [ops-tracker.processSyncOpsTrackerTicketLinks] Synced ${links.length} link(s)`);
  } catch (error) {
    console.error('❌ [ops-tracker.processSyncOpsTrackerTicketLinks] Failed', error);
  } finally {
    syncInProgress = false;
  }
};
