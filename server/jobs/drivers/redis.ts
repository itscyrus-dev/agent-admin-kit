import { randomUUID } from 'node:crypto';
import { Queue, Worker, type JobsOptions } from 'bullmq';
import { createRedisClient } from '@server/lib/redis';
import { QUEUE_NAME, runJob, type QueueBackend, type QueueJob } from '../driver';

const hour = 3_600;
const redisPolicy: JobsOptions = {
  attempts: 3,
  backoff: { type: 'exponential', delay: 5_000 },
  removeOnComplete: { age: 24 * hour, count: 10_000 },
  removeOnFail: { age: 7 * 24 * hour, count: 10_000 },
};

export async function openRedisQueue(
  prefix: string,
  concurrency: number,
): Promise<QueueBackend> {
  const producer = createRedisClient(undefined, { enableOfflineQueue: false });
  let queue: Queue<QueueJob, Record<string, unknown>, string> | undefined;
  let worker: Worker<QueueJob, Record<string, unknown>, string> | undefined;
  let consumer: ReturnType<typeof createRedisClient> | undefined;
  try {
    await producer.connect();
    const jobs = new Queue<QueueJob, Record<string, unknown>, string>(QUEUE_NAME, {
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
          QUEUE_NAME,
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
