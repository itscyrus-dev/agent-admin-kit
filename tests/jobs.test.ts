import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { test } from 'node:test';
import { setTimeout } from 'node:timers/promises';
import { Queue } from 'bullmq';
import { Pool } from 'pg';
import { openJobQueue } from '@server/jobs/queue';
import { createRedisClient } from '@server/lib/redis';

for (const [driver, url] of [
  ['postgres', process.env.TEST_DATABASE_URL],
  ['redis', process.env.TEST_REDIS_URL],
] as const) {
  test(
    `${driver} queue registers schedules and executes a delayed job`,
    {
      skip: !url && `Set the ${driver} test connection to enable integration coverage`,
    },
    async () => {
      assert.ok(url);
      const namespace = `job_test_${randomBytes(8).toString('hex')}`;
      const old = process.env;
      process.env = {
        ...old,
        QUEUE_DRIVER: driver,
        QUEUE_NAMESPACE: namespace,
        QUEUE_DATABASE_URL: url,
        REDIS_URL: url,
        QUEUE_CONCURRENCY: '1',
      };
      let worker: Awaited<ReturnType<typeof openJobQueue>> | undefined;
      let producer: Awaited<ReturnType<typeof openJobQueue>> | undefined;
      try {
        worker = await openJobQueue(true);
        producer = await openJobQueue();
        await worker.schedule({
          id: 'test-schedule',
          cron: '0 0 1 1 *',
          timezone: 'UTC',
          name: 'ping',
          payload: {},
        });
        await worker.schedule({
          id: 'test-schedule',
          cron: '0 1 1 1 *',
          timezone: 'UTC',
          name: 'ping',
          payload: {},
        });
        await worker.startWorker();
        const id = await producer.enqueue('ping', { message: driver }, 150);
        let job = await producer.status(id);
        assert.ok(job);
        const deadline = Date.now() + 12_000;
        while (job?.state !== 'completed' && Date.now() < deadline) {
          await setTimeout(150);
          job = await producer.status(id);
        }
        assert.equal(job?.state, 'completed');
        assert.deepEqual(job.result, { message: driver });
        await worker.unschedule('test-schedule');
      } finally {
        try {
          await producer?.close();
          await worker?.close();
          if (driver === 'postgres') {
            const pool = new Pool({ connectionString: url });
            try {
              await pool.query(`DROP SCHEMA IF EXISTS ${namespace} CASCADE`);
            } finally {
              await pool.end();
            }
          } else {
            const client = createRedisClient(url);
            const queue = new Queue('jobs', { connection: client, prefix: namespace });
            try {
              await queue.obliterate({ force: true });
            } finally {
              await queue.close();
              client.disconnect();
            }
          }
        } finally {
          process.env = old;
        }
      }
    },
  );
}
