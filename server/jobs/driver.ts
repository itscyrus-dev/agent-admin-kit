import { performJob, type JobName } from './registry';
import type {
  CronSchedule,
  JobAttempt,
  ObserveAttempt,
  QueueSnapshot,
} from './telemetry';

export const QUEUE_NAME = 'jobs';

export interface QueueJob {
  name: JobName;
  payload: object;
  schedule?: CronSchedule;
}
interface JobSchedule extends CronSchedule {
  job: QueueJob;
}
interface JobStatus {
  id: string;
  name: string;
  state: string;
  attempts: number;
  result?: unknown;
}
export interface QueueBackend {
  enqueue(job: QueueJob, delayMs?: number): Promise<string>;
  status(id: string): Promise<JobStatus | undefined>;
  schedule(schedule: JobSchedule): Promise<void>;
  unschedule(id: string): Promise<void>;
  snapshot(): Promise<QueueSnapshot>;
  startWorker(observe?: ObserveAttempt): Promise<void>;
  close(): Promise<void>;
}

export async function runJob(
  job: QueueJob,
  occurrence: JobAttempt['occurrence'],
  observe?: ObserveAttempt,
): Promise<Record<string, unknown>> {
  const started = performance.now();
  let outcome: JobAttempt['outcome'] = 'failed';
  try {
    const result = await performJob(job.name, job.payload);
    outcome = 'succeeded';
    return result;
  } finally {
    if (observe) {
      try {
        await observe({
          name: job.name,
          outcome,
          durationMs: performance.now() - started,
          schedule: job.schedule,
          occurrence,
        });
      } catch {
        console.error('[agent-admin-worker] Could not record job telemetry');
      }
    }
  }
}
