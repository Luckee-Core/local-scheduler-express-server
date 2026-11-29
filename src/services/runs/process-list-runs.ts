import type { Pool } from 'pg';
import { getSchedulerRunById, listSchedulerRuns } from '../../data/scheduler_runs';
import type { ListSchedulerRunsFilter } from '../../data/scheduler_runs/list-scheduler-runs';

/**
 * Lists scheduler run history, optionally filtered by task and/or status.
 */
export const processListRuns = async (pool: Pool, filter: ListSchedulerRunsFilter = {}) =>
  listSchedulerRuns(pool, { ...filter, limit: filter.limit ?? 100 });

/**
 * Returns one run by id.
 */
export const processGetRun = async (pool: Pool, runId: string) =>
  getSchedulerRunById(pool, runId);
