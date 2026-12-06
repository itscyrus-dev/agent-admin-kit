import { randomUUID } from 'node:crypto';
import { Queue, Worker, type JobsOptions } from 'bullmq';
import { PgBoss, type JobWithMetadata } from 'pg-boss';
import { z } from 'zod';
import { getDatabaseUrl } from '@server/db/pool';
import { createRedisClient } from '@server/lib/redis';
import { performJob, validateJob, type JobName } from './registry';
import type {
  CronSchedule,
  JobAttempt,
  ObserveAttempt,
  QueueSnapshot,
  WorkerSchedule,
} from './telemetry';

const settingsSchema = z.object({
  driver: z.enum(['redis', 'postgres']),
  namespace: z
    .string()
    .regex(/^[a-z][a-z0-9_]{0,47}$/)
    .default('agent_admin_jobs'),
  concurrency: z.coerce.number().int().min(1).max(32).default(2),
});

const name = 'jobs';
const hour = 3_600;
const redisPolicy: JobsOptions = {
  attempts: 3,
  backoff: { type: 'exponential', delay: 5_000 },
  removeOnComplete: { age: 24 * hour, count: 10_000 },
  removeOnFail: { age: 7 * 24 * hour, count: 10_000 },
};
const postgresPolicy = {
  retryLimit: 2,
  retryDelay: 5,
  retryBackoff: true,
  retentionSeconds: 7 * 24 * hour,
  deleteAfterSeconds: 7 * 24 * hour,
  expireInSeconds: 300,
};

interface QueueJob {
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
interface Backend {
  enqueue(job: QueueJob, delayMs?: number): Promise<string>;
  status(id: string): Promise<JobStatus | undefined>;
  schedule(schedule: JobSchedule): Promise<void>;
  unschedule(id: string): Promise<void>;
  snapshot(): Promise<QueueSnapshot>;
  startWorker(observe?: ObserveAttempt): Promise<void>;
  close(): Promise<void>;
}

async function runJob(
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

async function openRedisQueue(prefix: string, concurrency: number): Promise<Backend> {
  const producer = createRedisClient(undefined, { enableOfflineQueue: false });
  let queue: Queue<QueueJob, Record<string, unknown>, string> | undefined;
  let worker: Worker<QueueJob, Record<string, unknown>, string> | undefined;
  let consumer: ReturnType<typeof createRedisClient> | undefined;
  try {
    await producer.connect();
    const jobs = new Queue<QueueJob, Record<string, unknown>, string>(name, {
      connection: producer,
      prefix,
      defaultJobOptions: redisPolicy,
    });
    queue = jobs;
    jobs.on('error', (error) => console.error('[agent-admin-queue]', error.message));
    await jobs.waitUntilReady();

    return {
      async enqueue(job, delayMs) {
        const queued = await jobs.add(job.name, job, {
          jobId: randomUUID(),
          delay: delayMs,
        });
        if (!queued.id) throw new Error('Redis did not return a job ID.');
        return queued.id;
      },
      async status(id) {
        const job = await jobs.getJob(id);
        if (!job) return undefined;
        return {
          id,
          name: job.name,
          state: await job.getState(),
          attempts: job.attemptsMade,
          result: job.returnvalue,
        };
      },
      async schedule({ id, cron, timezone, job }) {
        await jobs.upsertJobScheduler(
          id,
          { pattern: cron, tz: timezone },
          {
            name: job.name,
            data: job,
            opts: redisPolicy,
          },
        );
      },
      async unschedule(id) {
        await jobs.removeJobScheduler(id);
      },
      async snapshot() {
        const [counts, paused] = await Promise.all([
          jobs.getJobCounts(
            'wait',
            'paused',
            'prioritized',
            'active',
            'delayed',
            'failed',
          ),
          jobs.isPaused(),
        ]);
        return {
          ready: (counts.wait ?? 0) + (counts.paused ?? 0) + (counts.prioritized ?? 0),
          active: counts.active ?? 0,
          delayed: counts.delayed ?? 0,
          failed: counts.failed ?? 0,
          consuming:
            !paused && worker?.isRunning() === true && consumer?.status === 'ready',
        };
      },
      async startWorker(observe) {
        consumer = createRedisClient(undefined, { maxRetriesPerRequest: null });
        await consumer.connect();
        worker = new Worker<QueueJob, Record<string, unknown>, string>(
          name,
          (job) =>
            runJob(
              job.data,
              job.opts.prevMillis === undefined
                ? undefined
                : { time: job.opts.prevMillis, exact: true },
              observe,
            ),
          { connection: consumer, prefix, concurrency },
        );
        worker.on('error', (error) =>
          console.error('[agent-admin-worker]', error.message),
        );
        await worker.waitUntilReady();
      },
      async close() {
        try {
          await worker?.close();
        } finally {
          consumer?.disconnect();
          try {
            await jobs.close();
          } finally {
            producer.disconnect();
          }
        }
      },
    };
  } catch (error) {
    try {
      await queue?.close();
    } finally {
      producer.disconnect();
    }
    throw error;
  }
}

async function openPostgresQueue(
  schema: string,
  concurrency: number,
  worker: boolean,
): Promise<Backend> {
  const connectionString = process.env.QUEUE_DATABASE_URL?.trim() || getDatabaseUrl();
  if (!connectionString)
    throw new Error('PostgreSQL queues require QUEUE_DATABASE_URL or DATABASE_URL.');
  const boss = new PgBoss({
    connectionString,
    schema,
    schedule: worker,
    max: 5,
    connectionTimeoutMillis: 5_000,
  });
  boss.on('error', (error) => console.error('[agent-admin-queue]', error.message));
  try {
    await boss.start();
    await boss.createQueue(name, postgresPolicy);
  } catch (error) {
    await boss.stop({ graceful: false });
    throw error;
  }

  let consuming = false;
  return {
    async enqueue(job, delayMs) {
      const id = await boss.send(name, job, {
        ...postgresPolicy,
        startAfter: delayMs ? new Date(Date.now() + delayMs) : undefined,
      });
      if (!id) throw new Error('PostgreSQL did not return a job ID.');
      return id;
    },
    async status(id) {
      const [job] = await boss.findJobs<QueueJob>(name, { id });
      if (!job) return undefined;
      return {
        id,
        name: job.data.name,
        state: job.state,
        attempts: job.retryCount + (job.startedOn ? 1 : 0),
        result: job.output,
      };
    },
    async schedule({ id, cron, timezone, job }) {
      await boss.schedule(name, cron, job, {
        key: id,
        tz: timezone,
        ...postgresPolicy,
      });
    },
    async unschedule(id) {
      await boss.unschedule(name, id);
    },
    async snapshot() {
      const stats = await boss.getQueue(name);
      if (!stats) throw new Error('The queue is missing.');
      return {
        ready: stats.readyCount,
        active: stats.activeCount,
        delayed: stats.deferredCount,
        failed: stats.failedCount,
        consuming: consuming && !stats.paused,
      };
    },
    async startWorker(observe) {
      await boss.work(
        name,
        { localConcurrency: concurrency, includeMetadata: true as const },
        async ([job]: JobWithMetadata<QueueJob>[]) => {
          if (!job) return {};
          return runJob(
            job.data,
            { time: job.createdOn.getTime(), exact: false },
            observe,
          );
        },
      );
      consuming = true;
    },
    close: () => {
      consuming = false;
      return boss.stop({ graceful: true, timeout: 30_000 });
    },
  };
}

export async function openJobQueue(worker = false) {
  const settings = settingsSchema.parse({
    driver: process.env.QUEUE_DRIVER,
    namespace: process.env.QUEUE_NAMESPACE || undefined,
    concurrency: process.env.QUEUE_CONCURRENCY || undefined,
  });
  const backend =
    settings.driver === 'redis'
      ? await openRedisQueue(settings.namespace, settings.concurrency)
      : await openPostgresQueue(settings.namespace, settings.concurrency, worker);

  return {
    driver: settings.driver,
    enqueue(name: string, payload: unknown = {}, delayMs?: number) {
      return backend.enqueue(
        validateJob(name, payload),
        z.number().int().nonnegative().optional().parse(delayMs),
      );
    },
    status(id: string) {
      return backend.status(z.uuid().parse(id));
    },
    async schedule(input: WorkerSchedule) {
      const { id, cron, timezone } = input;
      const schedule = { id, cron, timezone };
      const job = validateJob(input.name, input.payload);
      await backend.schedule({ ...schedule, job: { ...job, schedule } });
    },
    namespace: settings.namespace,
    snapshot: backend.snapshot,
    unschedule: backend.unschedule,
    startWorker: backend.startWorker,
    close: backend.close,
  };
}
