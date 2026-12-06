import { PgBoss, type JobWithMetadata } from 'pg-boss';
import { getDatabaseUrl } from '@server/db/pool';
import { QUEUE_NAME, runJob, type QueueBackend, type QueueJob } from '../driver';

const hour = 3_600;
const postgresPolicy = {
  retryLimit: 2,
  retryDelay: 5,
  retryBackoff: true,
  retentionSeconds: 7 * 24 * hour,
  deleteAfterSeconds: 7 * 24 * hour,
  expireInSeconds: 300,
};

export async function openPostgresQueue(
  schema: string,
  concurrency: number,
  worker: boolean,
): Promise<QueueBackend> {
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
    await boss.createQueue(QUEUE_NAME, postgresPolicy);
  } catch (error) {
    await boss.stop({ graceful: false });
    throw error;
  }

  let consuming = false;
  return {
    async enqueue(job, delayMs) {
      const id = await boss.send(QUEUE_NAME, job, {
        ...postgresPolicy,
        startAfter: delayMs ? new Date(Date.now() + delayMs) : undefined,
      });
      if (!id) throw new Error('PostgreSQL did not return a job ID.');
      return id;
    },
    async status(id) {
      const [job] = await boss.findJobs<QueueJob>(QUEUE_NAME, { id });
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
      await boss.schedule(QUEUE_NAME, cron, job, {
        key: id,
        tz: timezone,
        ...postgresPolicy,
      });
    },
    async unschedule(id) {
      await boss.unschedule(QUEUE_NAME, id);
    },
    async snapshot() {
      const stats = await boss.getQueue(QUEUE_NAME);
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
        QUEUE_NAME,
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
