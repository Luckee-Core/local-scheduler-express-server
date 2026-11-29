import { randomUUID } from 'crypto';
import type { Pool } from 'pg';
import {
  getActiveOpsTrackerTicketLink,
  insertOpsTrackerTicketLink,
  recordOpsTrackerTicketLinkOccurrence,
} from '../../data/ops_tracker_ticket_links';
import { setSchedulerRunOpsTrackerTicketLink } from '../../data/scheduler_runs';
import type { MergedScheduledTask } from '../../model/scheduled-task';
import type { SchedulerRun } from '../../model/scheduler-run';
import { fingerprintFailedRun } from '../../utils/ops-tracker';
import { buildOpsTrackerReportText } from './build-ops-tracker-report-text';
import { commentOpsTrackerRecurrence } from './comment-ops-tracker-recurrence';
import { readOpsTrackerConfig } from './config';
import { syncOpsTrackerTicketLink } from './sync-ops-tracker-ticket-link';

const ERROR_SAMPLE_MAX = 1000;

/**
 * Reports a failed run to ops tracker (ADR 013): one ticket per (task, error fingerprint).
 * - New error → insert a pending link FIRST (unique index), then ask ops tracker for a ticket.
 * - Known error → count it on the link; once the ticket exists, comment "seen again" (throttled).
 *   If ops tracker deleted the ticket, the link is retired and a new one is opened for this run.
 * Disabled when OPS_TRACKER_API_URL / EXPRESS_GATEWAY_GATE_SECRET are unset. Never throws.
 */
export const processReportFailedRunToOpsTracker = async (
  pool: Pool,
  task: MergedScheduledTask,
  run: SchedulerRun,
): Promise<void> => {
  const config = readOpsTrackerConfig();
  if (!config) return;

  try {
    const { signature, fingerprint } = fingerprintFailedRun(run);

    for (let attempt = 0; attempt < 2; attempt += 1) {
      const inserted = await insertOpsTrackerTicketLink(pool, {
        id: randomUUID(),
        taskId: task.id,
        errorFingerprint: fingerprint,
        errorSignature: signature,
        errorSample: (run.error ?? signature).slice(0, ERROR_SAMPLE_MAX),
        reportText: buildOpsTrackerReportText(task, run),
        runId: run.id,
      });
      if (inserted) {
        console.log(`🚀 [ops-tracker.processReportFailedRunToOpsTracker] New error for ${task.id}; requesting a ticket`);
        await setSchedulerRunOpsTrackerTicketLink(pool, run.id, inserted.id);
        await syncOpsTrackerTicketLink(pool, config, inserted);
        return;
      }

      const existing = await getActiveOpsTrackerTicketLink(pool, task.id, fingerprint);
      if (!existing) continue; // retired between insert and read: try inserting again
      const link = await recordOpsTrackerTicketLinkOccurrence(pool, existing.id, run.id);
      await setSchedulerRunOpsTrackerTicketLink(pool, run.id, link.id);

      if (link.status !== 'created') {
        await syncOpsTrackerTicketLink(pool, config, link);
        return;
      }
      const outcome = await commentOpsTrackerRecurrence(pool, config, link, run);
      if (outcome !== 'ticket_deleted') return;
      console.log(`🚀 [ops-tracker.processReportFailedRunToOpsTracker] Ticket for ${task.id} was deleted; opening a new one`);
    }
  } catch (error) {
    console.error('❌ [ops-tracker.processReportFailedRunToOpsTracker] Failed', {
      taskId: task.id,
      runId: run.id,
      error: error instanceof Error ? error.message : error,
    });
  }
};
