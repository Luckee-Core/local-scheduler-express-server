export type SchedulerHeartbeat = {
  startedAt: string;
  lastTickAt: string | null;
  registeredJobCount: number;
};

/**
 * In-process liveness of the cron engine, reported by GET /api/health and read by the launchd watchdog.
 * `lastTickAt` moves on every task tick and on the built-in 10-minute heartbeat job.
 */
export const schedulerHeartbeat: SchedulerHeartbeat = {
  startedAt: new Date().toISOString(),
  lastTickAt: null,
  registeredJobCount: 0,
};
