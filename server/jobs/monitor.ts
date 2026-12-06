import {
  Registry,
  Counter,
  Gauge,
  Histogram,
  collectDefaultMetrics,
} from '@prometheus-io/client';
import { Hono } from 'hono';
import { z } from 'zod';
import { ErrorCode } from '@shared/api';
import { fail, ok } from '@server/lib/response';
import { createCronWatch, evaluateCron } from './cronWatch';
import { jobs } from './registry';
import type { JobAttempt, QueueSnapshot, WorkerSchedule } from './telemetry';

interface MonitoredQueue {
  driver: 'redis' | 'postgres';
  namespace: string;
  snapshot: () => Promise<QueueSnapshot>;
}
const pollSeconds = 10;
const staleSeconds = 30;
const defaultGraceSeconds = 120;

export function createWorkerMonitor(
  queue: MonitoredQueue,
  schedules: readonly WorkerSchedule[],
) {
  const registry = new Registry();
  registry.setDefaultLabels({ driver: queue.driver, queue_namespace: queue.namespace });
  collectDefaultMetrics({ register: registry });

  const gauge = <T extends string = never>(
    name: string,
    help: string,
    labelNames: T[] = [],
  ) => new Gauge<T>({ name, help, labelNames, registers: [registry] });
  const ready = gauge(
    'agent_admin_worker_ready',
    'Whether the worker is consuming jobs and monitoring is healthy',
  );
  const heartbeat = gauge(
    'agent_admin_worker_heartbeat_timestamp_seconds',
    'Unix timestamp of the last successful worker probe',
  );
  const counts = gauge(
    'agent_admin_queue_jobs',
    'Queue job count by state. Failed jobs are retained failures.',
    ['state'],
  );
  const overdue = gauge(
    'agent_admin_cron_overdue',
    'Whether the most recent due occurrence passed its grace period without a success',
    ['schedule'],
  );
  const nextCron = gauge(
    'agent_admin_cron_next_timestamp_seconds',
    'Unix timestamp of the next scheduled occurrence',
    ['schedule'],
  );
  const lastCron = gauge(
    'agent_admin_cron_last_success_timestamp_seconds',
    'Unix timestamp of the last recorded scheduled success, or zero',
    ['schedule'],
  );
  const attempts = new Counter({
    name: 'agent_admin_job_attempts_total',
    help: 'Completed job attempts by registered job name and outcome',
    labelNames: ['job_name', 'outcome'] as const,
    registers: [registry],
  });
  const durations = new Histogram({
    name: 'agent_admin_job_duration_seconds',
    help: 'Execution time of a job attempt in seconds',
    labelNames: ['job_name'] as const,
    buckets: [0.01, 0.1, 0.5, 1, 5, 15, 60, 300],
    registers: [registry],
  });
  const cronWriteErrors = new Counter({
    name: 'agent_admin_cron_record_errors_total',
    help: 'Scheduled successes that the worker could not persist',
    registers: [registry],
  });
  const graceSeconds = z.coerce
    .number()
    .int()
    .nonnegative()
    .max(86400)
    .parse(process.env.WORKER_CRON_GRACE_SECONDS || defaultGraceSeconds);
  const cronWatch = createCronWatch(queue);
  const configured = new Map(schedules.map((schedule) => [schedule.id, schedule]));
  const active = () =>
    !stopping && connected && Date.now() - lastProbeAt <= staleSeconds * 1000;
  let connected = false;
  let lastProbeAt = 0;
  let stopping = false;
  let timer: ReturnType<typeof setInterval> | undefined;
  let polling: Promise<void> | undefined;

  async function refresh(): Promise<void> {
    let snapshot: QueueSnapshot;
    try {
      snapshot = await queue.snapshot();
      counts.set({ state: 'ready' }, snapshot.ready);
      counts.set({ state: 'active' }, snapshot.active);
      counts.set({ state: 'delayed' }, snapshot.delayed);
      counts.set({ state: 'failed' }, snapshot.failed);
      const now = Date.now();
      for (const schedule of schedules) {
        const run = await cronWatch.read(schedule);
        if (!run) throw new Error(`Missing Cron registration for ${schedule.id}.`);
        const status = evaluateCron(schedule, run, now, graceSeconds * 1000);
        const label = { schedule: schedule.id };
        overdue.set(label, status.overdue ? 1 : 0);
        nextCron.set(label, status.nextExecution / 1000);
        lastCron.set(label, (run.lastSuccessAt ?? 0) / 1000);
      }
      connected = snapshot.consuming;
      if (connected) {
        lastProbeAt = Date.now();
        heartbeat.set(lastProbeAt / 1000);
      }
    } catch (error) {
      if (connected)
        console.error(
          '[agent-admin-worker] Monitoring probe failed:',
          error instanceof Error ? error.name : 'Error',
        );
      connected = false;
    }
  }

  function probe(): Promise<void> {
    if (stopping) return Promise.resolve();
    polling ??= refresh().finally(() => {
      polling = undefined;
    });
    return polling;
  }

  async function observe(attempt: JobAttempt): Promise<void> {
    const jobName = Object.hasOwn(jobs, attempt.name) ? attempt.name : 'unknown';
    attempts.inc({ job_name: jobName, outcome: attempt.outcome });
    durations.observe({ job_name: jobName }, attempt.durationMs / 1000);
    const schedule = attempt.schedule && configured.get(attempt.schedule.id);
    if (
      attempt.outcome !== 'succeeded' ||
      !schedule ||
      !attempt.schedule ||
      schedule.cron !== attempt.schedule.cron ||
      schedule.timezone !== attempt.schedule.timezone
    )
      return;
    try {
      if (!attempt.occurrence)
        throw new Error('Scheduled occurrence time was not available.');
      await cronWatch.completed(schedule, attempt.occurrence);
    } catch {
      cronWriteErrors.inc();
      console.error('[agent-admin-worker] Could not persist a scheduled success', {
        schedule: schedule.id,
      });
    }
  }

  const app = new Hono();
  app.get('/health/live', (c) => ok(c, { status: 'ok' }));
  app.get('/health/ready', (c) =>
    active()
      ? ok(c, { status: 'ok' })
      : fail(
          c,
          503,
          ErrorCode.SERVICE_UNAVAILABLE,
          'Worker is not ready',
          'SERVICE_UNAVAILABLE',
        ),
  );
  app.get('/metrics', async (c) => {
    ready.set(active() ? 1 : 0);
    const metrics = await registry.metrics();
    return c.body(metrics, 200, {
      'Content-Type': registry.contentType,
      'Cache-Control': 'no-store',
    });
  });

  return {
    app,
    cronWatch,
    observe,
    probe,
    start() {
      timer ??= setInterval(() => void probe(), pollSeconds * 1000);
      timer.unref();
      return probe();
    },
    async stop() {
      stopping = true;
      clearInterval(timer);
      await polling;
    },
  };
}
