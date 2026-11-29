import { Request, Response } from 'express';
import { getManagedPgPool } from '../../managed';
import { processListRuns } from '../process-list-runs';

const MAX_LIMIT = 1000;
const RUN_STATUSES = ['success', 'failed', 'skipped'];

/**
 * GET /api/runs — list run history.
 * Query: `limit` (default 100, max 1000), `taskId`, `status` (success | failed | skipped).
 */
export const getRunsHandler = async (req: Request, res: Response): Promise<void> => {
  try {
    const pool = getManagedPgPool();
    if (!pool) {
      console.error('❌ [getRunsHandler] Postgres pool unavailable');
      res.status(500).json({ success: false, error: 'Service unavailable' });
      return;
    }

    const rawLimit = req.query.limit;
    const limit =
      typeof rawLimit === 'string' ? Number.parseInt(rawLimit, 10) : Number(rawLimit);
    const safeLimit = Number.isFinite(limit) && limit > 0 ? Math.min(limit, MAX_LIMIT) : 100;

    const taskId =
      typeof req.query.taskId === 'string' && req.query.taskId.trim().length > 0
        ? req.query.taskId.trim()
        : undefined;

    const rawStatus = req.query.status;
    let status: string | undefined;
    if (rawStatus !== undefined && rawStatus !== '') {
      if (typeof rawStatus !== 'string' || !RUN_STATUSES.includes(rawStatus)) {
        res.status(400).json({
          success: false,
          error: `status must be one of ${RUN_STATUSES.join(', ')}`,
        });
        return;
      }
      status = rawStatus;
    }

    const data = await processListRuns(pool, { limit: safeLimit, taskId, status });
    res.status(200).json({ success: true, data, count: data.length });
  } catch (error) {
    console.error('❌ [getRunsHandler]', error);
    res.status(500).json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
};
