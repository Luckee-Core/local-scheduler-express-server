/**
 * Scheduled task domain types (aligned with local-scheduler-web).
 */

import type { MergedSchedulerProject } from './scheduler-project';
import type { MergedSchedulerProjectRepo } from './scheduler-project-repo';

export type IntervalTaskSchedule = {
  kind: 'interval';
  intervalMinutes: number;
  timezone: string;
  weekdays: number[];
  hourStart: number;
  hourEnd: number;
};

export type DailyTaskSchedule = {
  kind: 'daily';
  hour: number;
  minute: number;
  timezone: string;
  weekdays: number[];
};

export type TaskSchedule = IntervalTaskSchedule | DailyTaskSchedule;

export type TaskWorker = {
  expressRepoName: string;
  defaultPort: number;
  healthPath: string;
  startCommand: string;
};

export type TaskRequest = {
  method: string;
  path: string;
  authEnvKey?: string;
  /**
   * Env var holding a gateway gate secret, sent as `x-dispatcher-gate-secret`. Project jobs use
   * `EXPRESS_GATEWAY_GATE_SECRET`: they go through the express gateway (`/{projectId}/api/...` on 127.0.0.1:3115).
   */
  gateSecretEnvKey?: string;
  /**
   * Drain mode: one run keeps calling the endpoint until the JSON response says nothing is left, for endpoints that
   * process one item per call (e.g. Feature List Manager analyze-due). Omit for a single call per run.
   */
  repeat?: TaskRequestRepeat;
};

export type TaskRequestRepeat = {
  /** Dotted path into the JSON response (e.g. `data.updateId`); the run stops when it is null or missing. */
  untilNull: string;
  /** Most calls in one run (safety cap). */
  maxCalls: number;
};

export type ScheduledTaskLifecycle = 'start_if_needed_stop_if_started' | 'call_only';

export type ScheduledTaskRow = {
  id: string;
  name: string;
  workerProjectId: string;
  schedulerProjectRepoId: string;
  enabled: boolean;
  worker: TaskWorker;
  request: TaskRequest;
  schedule: TaskSchedule;
  lifecycle: ScheduledTaskLifecycle;
  createdAt: string;
  updatedAt: string;
};

export type CreateScheduledTaskInput = {
  id: string;
  name: string;
  workerProjectId: string;
  schedulerProjectRepoId?: string;
  enabled?: boolean;
  worker: TaskWorker;
  request: TaskRequest;
  schedule: TaskSchedule;
  lifecycle?: ScheduledTaskLifecycle;
};

export type UpdateScheduledTaskInput = {
  name?: string;
  workerProjectId?: string;
  schedulerProjectRepoId?: string;
  enabled?: boolean;
  worker?: TaskWorker;
  request?: TaskRequest;
  schedule?: TaskSchedule;
  lifecycle?: ScheduledTaskLifecycle;
};

/** API list/detail shape with machine paths and run metadata. */
export type MergedScheduledTask = {
  id: string;
  name: string;
  workerProjectId: string;
  schedulerProjectRepoId: string;
  schedulerProject: MergedSchedulerProject;
  schedulerProjectRepo: MergedSchedulerProjectRepo;
  executionTarget: string;
  worker: TaskWorker;
  request: TaskRequest;
  schedule: TaskSchedule;
  lifecycle: ScheduledTaskLifecycle;
  enabled: boolean;
  expressDir: string | null;
  port: number;
  nvmSh: string | null;
  nextRunAt: string | null;
  lastRunAt: string | null;
  lastRunStatus: string | null;
};
