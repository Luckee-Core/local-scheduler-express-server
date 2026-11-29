import { Router } from 'express';
import { getOpsTrackerTicketLinksHandler } from './routes/get-ops-tracker-ticket-links-handler';

/**
 * Creates the ops tracker ticket links router (read-only; ADR 013).
 */
export const createOpsTrackerTicketLinksRouter = (): Router => {
  const router = Router();
  router.get('/', getOpsTrackerTicketLinksHandler);
  return router;
};
