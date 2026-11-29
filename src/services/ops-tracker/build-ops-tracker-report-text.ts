import type { MergedScheduledTask } from '../../model/scheduled-task';
import type { SchedulerRun } from '../../model/scheduler-run';
import { OPS_TRACKER_TEXT_MAX } from './config';

/**
 * The text ops tracker turns into a ticket. It names the business and repo first, so ops tracker's
 * routing can match the project/customer, then the error and an excerpt of the response or log.
 */
export const buildOpsTrackerReportText = (task: MergedScheduledTask, run: SchedulerRun): string => {
  const header = [
    `Scheduled task failed in local-scheduler.`,
    `Business: ${task.schedulerProject.name}`,
    `Repo: ${task.schedulerProjectRepo.expressRepoName} (${task.schedulerProjectRepo.executionType})`,
    `Task: ${task.name} (${task.id}) — ${task.request.method} ${task.request.path}`,
    `Error: ${run.error ?? 'unknown'}${run.httpStatus !== null ? ` (HTTP ${run.httpStatus})` : ''}`,
    `First failing run: ${run.id} at ${run.finishedAt} (${run.trigger})`,
  ].join('\n');
  const room = OPS_TRACKER_TEXT_MAX - header.length - 40;
  const excerpt = (run.responseSummary ?? '').trim();
  if (!excerpt || room <= 0) return header.slice(0, OPS_TRACKER_TEXT_MAX);
  const clipped = excerpt.length > room ? `${excerpt.slice(0, room)}…` : excerpt;
  return `${header}\n\nResponse / log excerpt:\n${clipped}`;
};
