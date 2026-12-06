import type { JobName } from './registry';

export interface CronSchedule {
  id: string;
  cron: string;
  timezone: string;
}

export interface WorkerSchedule extends CronSchedule {
  name: JobName;
  payload: unknown;
}

export interface QueueSnapshot {
  ready: number;
  active: number;
  delayed: number;
  failed: number;
  consuming: boolean;
}

export interface JobAttempt {
  name: string;
  outcome: 'succeeded' | 'failed';
  durationMs: number;
  schedule?: CronSchedule;
  /** BullMQ carries the scheduled time. pg-boss carries the enqueue time. */
  occurrence?: { time: number; exact: boolean };
}

export type ObserveAttempt = (attempt: JobAttempt) => void | Promise<void>;
