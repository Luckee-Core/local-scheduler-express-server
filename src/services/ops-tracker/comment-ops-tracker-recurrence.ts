import type { Pool } from 'pg';
import { markOpsTrackerTicketLinkCommented, updateOpsTrackerTicketLink } from '../../data/ops_tracker_ticket_links';
import type { OpsTrackerTicketLink } from '../../model/ops-tracker-ticket-link';
import type { SchedulerRun } from '../../model/scheduler-run';
import type { OpsTrackerConfig } from './config';
import { isOpsTrackerTicketNotFound, postOpsTrackerTicketComment } from './ops-tracker-client';

const EXCERPT_MAX = 1500;

/**
 * Posts a "seen again" comment on the link's ticket, at most once per comment interval.
 * Returns 'ticket_deleted' when ops tracker no longer has the ticket (the link is retired so the
 * caller can open a new one), otherwise 'commented' | 'throttled' | 'error'.
 */
export const commentOpsTrackerRecurrence = async (
  pool: Pool,
  config: OpsTrackerConfig,
  link: OpsTrackerTicketLink,
  run: SchedulerRun,
): Promise<'commented' | 'throttled' | 'ticket_deleted' | 'error'> => {
  if (!link.opsTicketId) return 'error';
  if (link.lastCommentedAt && Date.now() - new Date(link.lastCommentedAt).getTime() < config.commentIntervalMs) {
    return 'throttled';
  }

  const since = link.lastCommentedAt ? `since ${link.lastCommentedAt}` : 'since the ticket was opened';
  const excerpt = (run.responseSummary ?? '').trim().slice(0, EXCERPT_MAX);
  const body = [
    `Seen again by local-scheduler: ${link.occurrencesSinceComment} more failure(s) ${since} (${link.occurrenceCount} in total).`,
    `Latest: run ${run.id} at ${run.finishedAt} (${run.trigger}) — ${run.error ?? 'unknown error'}${run.httpStatus !== null ? ` (HTTP ${run.httpStatus})` : ''}`,
    excerpt ? `\nExcerpt:\n${excerpt}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  try {
    const response = await postOpsTrackerTicketComment(config, link.opsTicketId, body);
    if (isOpsTrackerTicketNotFound(response)) {
      await updateOpsTrackerTicketLink(pool, {
        id: link.id,
        status: 'ticket_deleted',
        lastError: 'Ticket no longer exists in ops tracker',
      });
      return 'ticket_deleted';
    }
    if (!response.data) {
      await updateOpsTrackerTicketLink(pool, { id: link.id, status: link.status, lastError: response.error });
      return 'error';
    }
    await markOpsTrackerTicketLinkCommented(pool, link.id);
    console.log(`✅ [ops-tracker.commentOpsTrackerRecurrence] Commented on ticket ${link.opsTicketId}`);
    return 'commented';
  } catch (error) {
    const message = error instanceof Error ? error.message : 'ops tracker unreachable';
    console.error(`❌ [ops-tracker.commentOpsTrackerRecurrence] ${link.id}: ${message}`);
    await updateOpsTrackerTicketLink(pool, { id: link.id, status: link.status, lastError: message }).catch(() => undefined);
    return 'error';
  }
};
