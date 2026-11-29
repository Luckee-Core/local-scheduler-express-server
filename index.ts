import express from 'express';
import dotenv from 'dotenv';
import { setupEarlyMiddleware, setupErrorHandling } from './src/services/middleware';
import { createHealthRouter } from './src/services/health';
import { createTasksRouter } from './src/services/tasks';
import { createRunsRouter } from './src/services/runs';
import { createOpsTrackerTicketLinksRouter } from './src/services/ops-tracker';
import { createWorkersRouter } from './src/services/workers';
import { createProjectsRouter } from './src/services/projects';
import { createProjectReposRouter } from './src/services/project-repos';
import { startServer } from './src/services/server';
import { initializeScheduler } from './src/services/scheduler';
import { getManagedPgPool, initializePgPool } from './src/services/managed';

dotenv.config();

const PORT = Number(process.env.PORT) || 3022;

const bootstrap = async (): Promise<void> => {
  await initializePgPool();

  const app = express();
  setupEarlyMiddleware(app);

  app.use('/api/health', createHealthRouter());
  app.use('/api/tasks', createTasksRouter());
  app.use('/api/projects', createProjectsRouter());
  app.use('/api/project-repos', createProjectReposRouter());
  app.use('/api/runs', createRunsRouter());
  app.use('/api/ops-tracker-ticket-links', createOpsTrackerTicketLinksRouter());
  app.use('/api/workers', createWorkersRouter());

  setupErrorHandling(app);

  startServer(app, {
    port: PORT,
    environment: process.env.NODE_ENV || 'development',
    onListen: () => {
      const pool = getManagedPgPool();
      if (pool) {
        void initializeScheduler(pool);
      } else {
        console.error('❌ Scheduler not started — DATABASE_URL / pool unavailable');
      }
    },
  });
};

bootstrap().catch((error) => {
  console.error('❌ Failed during startup', error);
  process.exit(1);
});
