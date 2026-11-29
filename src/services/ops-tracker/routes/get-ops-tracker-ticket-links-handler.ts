import { Request, Response } from 'express';
import { getManagedPgPool } from '../../managed';
import { processListOpsTrackerTicketLinks } from '../process-list-ops-tracker-ticket-links';

/**
 * GET /api/ops-tracker-ticket-links?taskId= — which errors have which ops tracker tickets.
 */
export const getOpsTrackerTicketLinksHandler = async (req: Request, res: Response): Promise<void> => {
  try {
    const pool = getManagedPgPool();
    if (!pool) {
      console.error('❌ [getOpsTrackerTicketLinksHandler] Postgres pool unavailable');
      res.status(500).json({ success: false, error: 'Service unavailable' });
      return;
    }
    const taskId = typeof req.query.taskId === 'string' && req.query.taskId.trim() ? req.query.taskId.trim() : undefined;
    const data = await processListOpsTrackerTicketLinks(pool, { taskId });
    res.status(200).json({ success: true, data });
  } catch (error) {
    console.error('❌ [getOpsTrackerTicketLinksHandler]', error);
    res.status(500).json({ success: false, error: error instanceof Error ? error.message : 'Unknown error' });
  }
};
