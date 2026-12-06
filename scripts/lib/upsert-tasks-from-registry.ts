import fs from 'fs';
import path from 'path';
import type { Pool } from 'pg';
import { getScheduledTaskById, insertScheduledTask, updateScheduledTask } from '../../src/data/scheduled_tasks';
import type { ScheduledTaskLifecycle, TaskSchedule } from '../../src/model/scheduled-task';

export type TasksRegistryFile = {
  tasks: Array<{
    id: string;
    name: string;
    workerProjectId: string;
    schedulerProjectRepoId?: string;
    schedulerProjectId?: string;
    worker: {
      expressRepoName: string;
      defaultPort: number;
      healthPath: string;
      startCommand: string;
    };
    request: { method: string; path: string; authEnvKey?: string; gateSecretEnvKey?: string };
    schedule: TaskSchedule;
    lifecycle: ScheduledTaskLifecycle;
    enabledByDefault: boolean;
  }>;
};

const readLocalTaskEnabledOverrides = (): Record<string, { enabled?: boolean }> => {
  const localPath = path.join(process.cwd(), 'scheduler.local.json');
  if (!fs.existsSync(localPath)) {
    return {};
  }
  const local = JSON.parse(fs.readFileSync(localPath, 'utf8')) as {
    tasks?: Record<string, { enabled?: boolean }>;
  };
  return local.tasks ?? {};
};

export type SeedCounts = { inserted: number; kept: number; overwritten: number };

/**
 * Seeds scheduled_tasks rows from a tasks registry JSON file (tasks array only).
 * Insert-only by default: existing rows (UI edits to enabled/schedule) are kept.
 * With `force`, existing rows are overwritten from the registry (ADR 014).
 */
export const upsertTasksFromRegistryFile = async (
  pool: Pool,
  registryRelativePath: string,
  { force }: { force: boolean },
): Promise<SeedCounts> => {
  const counts: SeedCounts = { inserted: 0, kept: 0, overwritten: 0 };
  const registryPath = path.join(process.cwd(), registryRelativePath);
  const registry = JSON.parse(fs.readFileSync(registryPath, 'utf8')) as TasksRegistryFile;
  const localEnabled = readLocalTaskEnabledOverrides();

  for (const entry of registry.tasks) {
    const enabled =
      localEnabled[entry.id]?.enabled !== undefined
        ? localEnabled[entry.id].enabled!
        : entry.enabledByDefault;

    const schedulerProjectRepoId =
      entry.schedulerProjectRepoId ?? entry.schedulerProjectId ?? entry.workerProjectId;

    const input = {
      id: entry.id,
      name: entry.name,
      workerProjectId: schedulerProjectRepoId,
      schedulerProjectRepoId,
      enabled,
      worker: entry.worker,
      request: entry.request,
      schedule: entry.schedule,
      lifecycle: entry.lifecycle,
    };

    const existing = await getScheduledTaskById(pool, entry.id);
    if (!existing) {
      await insertScheduledTask(pool, input);
      counts.inserted += 1;
      console.log(`✅ Inserted task ${entry.id}`);
    } else if (force) {
      await updateScheduledTask(pool, entry.id, input);
      counts.overwritten += 1;
      console.log(`✅ Overwrote task ${entry.id}`);
    } else {
      counts.kept += 1;
      console.log(`↷ Kept existing task ${entry.id}`);
    }
  }

  return counts;
};
