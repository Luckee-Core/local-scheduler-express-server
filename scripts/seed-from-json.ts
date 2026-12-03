/**
 * Seeds scheduler_project, scheduler_project_repo, and scheduled_tasks from data/*.registry.json.
 *
 * Insert-only by default: rows that already exist are kept, so UI edits (task enabled/schedule,
 * repo ports/URLs) survive. `npm run db:seed -- --force` overwrites existing rows from the
 * registries (ADR 014).
 */
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { getSchedulerProjectById, upsertSchedulerProject } from '../src/data/scheduler_project';
import { getSchedulerProjectRepoById, upsertSchedulerProjectRepo } from '../src/data/scheduler_project_repo';
import type { SchedulerExecutionType } from '../src/model/scheduler-project-repo';
import { initializePgPool, getManagedPgPool } from '../src/services/managed';
import { upsertTasksFromRegistryFile, type SeedCounts } from './lib/upsert-tasks-from-registry';

dotenv.config();

type ProjectRegistryFile = {
  projects: Array<{ id: string; name: string }>;
};

type RepoRegistryFile = {
  repos: Array<{
    id: string;
    schedulerProjectId: string;
    expressRepoName: string;
    executionType: SchedulerExecutionType;
    productionBaseUrl?: string;
    defaultPort?: number;
    healthPath?: string;
  }>;
};

const formatCounts = (label: string, counts: SeedCounts): string =>
  `${label}: ${counts.inserted} inserted, ${counts.kept} kept, ${counts.overwritten} overwritten`;

const main = async (): Promise<void> => {
  const force = process.argv.slice(2).includes('--force');
  console.log(force ? '⚠️  --force: existing rows will be overwritten from the registries' : '🚀 Seeding insert-only');

  await initializePgPool();
  const pool = getManagedPgPool();
  if (!pool) {
    console.error('❌ DATABASE_URL required');
    process.exit(1);
  }

  const projectPath = path.join(process.cwd(), 'data', 'scheduler-project.registry.json');
  const projectRegistry = JSON.parse(fs.readFileSync(projectPath, 'utf8')) as ProjectRegistryFile;

  const projectCounts: SeedCounts = { inserted: 0, kept: 0, overwritten: 0 };
  for (const project of projectRegistry.projects) {
    const existing = await getSchedulerProjectById(pool, project.id);
    if (existing && !force) {
      projectCounts.kept += 1;
      console.log(`↷ Kept existing business ${project.id}`);
      continue;
    }
    await upsertSchedulerProject(pool, project);
    projectCounts[existing ? 'overwritten' : 'inserted'] += 1;
    console.log(`✅ ${existing ? 'Overwrote' : 'Inserted'} business ${project.id}`);
  }

  const repoPath = path.join(process.cwd(), 'data', 'scheduler-project-repo.registry.json');
  const repoRegistry = JSON.parse(fs.readFileSync(repoPath, 'utf8')) as RepoRegistryFile;

  const repoCounts: SeedCounts = { inserted: 0, kept: 0, overwritten: 0 };
  for (const repo of repoRegistry.repos) {
    const existing = await getSchedulerProjectRepoById(pool, repo.id);
    if (existing && !force) {
      repoCounts.kept += 1;
      console.log(`↷ Kept existing repo ${repo.id}`);
      continue;
    }
    await upsertSchedulerProjectRepo(pool, {
      id: repo.id,
      schedulerProjectId: repo.schedulerProjectId,
      expressRepoName: repo.expressRepoName,
      executionType: repo.executionType,
      productionBaseUrl: repo.productionBaseUrl ?? null,
      defaultPort: repo.defaultPort ?? null,
      healthPath: repo.healthPath,
    });
    repoCounts[existing ? 'overwritten' : 'inserted'] += 1;
    console.log(`✅ ${existing ? 'Overwrote' : 'Inserted'} repo ${repo.id}`);
  }

  const taskCounts = await upsertTasksFromRegistryFile(pool, 'data/tasks.registry.json', { force });

  console.log(`✅ Seed complete — ${formatCounts('businesses', projectCounts)}; ${formatCounts('repos', repoCounts)}; ${formatCounts('tasks', taskCounts)}`);
  await pool.end();
};

main().catch((error) => {
  console.error('❌ Seed failed', error);
  process.exit(1);
});
