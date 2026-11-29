import type { Pool } from 'pg';
import type { SchedulerRun } from '../../model/scheduler-run';
import { mapSchedulerRunRow } from '../../utils/pg/map-scheduler-run-row';

export type ListSchedulerRunsFilter = {
  limit?: number;
  taskId?: string;
  status?: string;
};

/**
 * Lists scheduler runs newest first, optionally filtered by task and/or status.
 */
export const listSchedulerRuns = async (
  pool: Pool,
  filter: ListSchedulerRunsFilter = {},
): Promise<SchedulerRun[]> => {
  const conditions: string[] = [];
  const values: unknown[] = [];

  if (filter.taskId) {
    values.push(filter.taskId);
    conditions.push(`task_id = $${values.length}`);
  }
  if (filter.status) {
    values.push(filter.status);
    conditions.push(`status = $${values.length}`);
  }

  values.push(filter.limit ?? 100);
  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const result = await pool.query(
    `SELECT id, task_id, task_name, started_at, finished_at, duration_ms, status, http_status, error, response_summary, trigger
     FROM scheduler_runs
     ${where}
     ORDER BY finished_at DESC
     LIMIT $${values.length}`,
    values,
  );
  return result.rows.map((row) => mapSchedulerRunRow(row));
};
