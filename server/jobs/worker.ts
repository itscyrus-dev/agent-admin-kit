import { once } from 'node:events';
import { serve } from '@hono/node-server';
import { z } from 'zod';
import { closePool, isPostgresConfigured } from '@server/db/pool';
import { createWorkerMonitor } from './monitor';
import { openJobQueue } from './queue';
import type { WorkerSchedule } from './telemetry';

const pruneId = 'prune-expired-auth';

async function runWorker() {
  const port = z.coerce
    .number()
    .int()
    .min(1)
    .max(65535)
    .parse(process.env.WORKER_MONITOR_PORT || '9465');
  const host = process.env.WORKER_MONITOR_HOST || '127.0.0.1';
  const queue = await openJobQueue(true);
  const schedules: WorkerSchedule[] = [];
  const cron = process.env.AUTH_PRUNE_CRON?.trim() || '15 3 * * *';
  if (cron !== 'off' && isPostgresConfigured()) {
    schedules.push({
      id: pruneId,
      name: pruneId,
      payload: {},
      cron,
      timezone: process.env.JOB_TIMEZONE || 'UTC',
    });
  }

  let monitor: ReturnType<typeof createWorkerMonitor> | undefined;
  let listener: ReturnType<typeof serve> | undefined;
  const shutdown = async () => {
    try {
      await monitor?.stop();
      await queue.close();
    } finally {
      try {
        if (listener?.listening) {
          const server = listener;
          await new Promise<void>((resolve, reject) => {
            server.close((error) => (error ? reject(error) : resolve()));
          });
        }
      } finally {
        await closePool();
      }
    }
  };
  try {
    monitor = createWorkerMonitor(queue, schedules);
    if (!schedules.some(({ id }) => id === pruneId)) {
      await queue.unschedule(pruneId);
      await monitor.cronWatch.remove(pruneId);
    }
    for (const schedule of schedules) {
      await monitor.cronWatch.register(schedule);
      await queue.schedule(schedule);
    }
    await queue.startWorker(monitor.observe);
    listener = serve({ fetch: monitor.app.fetch, hostname: host, port });
    await once(listener, 'listening');
    await monitor.start();
  } catch (error) {
    await shutdown();
    throw error;
  }

  let closing = false;
  const handleSignal = () => {
    if (closing) return;
    closing = true;
    void shutdown().catch((error: unknown) => {
      console.error('[agent-admin-worker] Shutdown failed:', error);
      process.exitCode = 1;
    });
  };

  process.on('SIGINT', handleSignal);
  process.on('SIGTERM', handleSignal);
  console.log(
    `[agent-admin-worker] Processing jobs with ${queue.driver}. Health and metrics on ${host}:${port}.`,
  );
}

await runWorker().catch((error: unknown) => {
  console.error('[agent-admin-worker]', error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
