import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCronWatch, evaluateCron } from '@server/jobs/cronWatch';
import { createWorkerMonitor } from '@server/jobs/monitor';
import type { WorkerSchedule } from '@server/jobs/telemetry';

const schedule: WorkerSchedule = {
  id: 'daily-example',
  name: 'ping',
  payload: {},
  cron: '15 3 * * *',
  timezone: 'Asia/Shanghai',
};

test('uses the configured timezone and only accepts success for the relevant Cron occurrence', async () => {
  const env = process.env;
  process.env = { ...env };
  delete process.env.DATABASE_URL;
  try {
    const watch = createCronWatch({ driver: 'redis', namespace: 'test' });
    const registered = Date.parse('2026-12-05T18:00:00Z');
    const due = Date.parse('2026-12-05T19:15:00Z');
    await watch.register(schedule, registered);
    await watch.register(schedule, due + 1000);
    const initial = await watch.read(schedule);
    assert.ok(initial);
    assert.equal(initial.registeredAt, registered);
    assert.equal(evaluateCron(schedule, initial, due + 60_000, 120_000).overdue, false);
    assert.equal(evaluateCron(schedule, initial, due + 120_000, 120_000).overdue, true);

    await watch.completed(schedule, { time: due + 1000, exact: false }, due + 2000);
    const completed = await watch.read(schedule);
    assert.ok(completed);
    assert.equal(completed.lastSuccessFor, due);
    assert.equal(
      evaluateCron(schedule, completed, due + 180_000, 120_000).overdue,
      false,
    );
    assert.equal(
      evaluateCron(schedule, completed, due + 86_400_000 + 120_000, 120_000).overdue,
      true,
    );
  } finally {
    process.env = env;
  }
});

test('worker readiness follows the queue and metrics track failed jobs and attempt outcomes', async () => {
  let disconnected = false;
  const monitor = createWorkerMonitor(
    {
      driver: 'redis',
      namespace: 'test',
      async snapshot() {
        if (disconnected) throw new Error('offline');
        return { ready: 3, active: 1, delayed: 2, failed: 1, consuming: true };
      },
    },
    [],
  );
  assert.equal((await monitor.app.request('/health/ready')).status, 503);
  await monitor.probe();
  assert.equal((await monitor.app.request('/health/ready')).status, 200);
  await monitor.observe({ name: 'ping', outcome: 'failed', durationMs: 25 });
  const response = await monitor.app.request('/metrics');
  const metrics = await response.text();
  assert.match(metrics, /agent_admin_worker_heartbeat_timestamp_seconds\{/);
  assert.match(metrics, /agent_admin_queue_jobs\{[^}]*state="failed"[^}]*\} 1/);
  assert.match(
    metrics,
    /agent_admin_job_attempts_total\{[^}]*job_name="ping"[^}]*outcome="failed"[^}]*\} 1/,
  );
  disconnected = true;
  await monitor.probe();
  assert.equal((await monitor.app.request('/health/live')).status, 200);
  assert.equal((await monitor.app.request('/health/ready')).status, 503);
  assert.match(
    await (await monitor.app.request('/metrics')).text(),
    /agent_admin_worker_ready\{[^}]*\} 0/,
  );
  await monitor.stop();
});
