import { z } from 'zod';
import { openPostgresQueue } from './drivers/postgres';
import { openRedisQueue } from './drivers/redis';
import { validateJob } from './registry';
import type { WorkerSchedule } from './telemetry';

const settingsSchema = z.object({
  driver: z.enum(['redis', 'postgres']),
  namespace: z
    .string()
    .regex(/^[a-z][a-z0-9_]{0,47}$/)
    .default('agent_admin_jobs'),
  concurrency: z.coerce.number().int().min(1).max(32).default(2),
});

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
