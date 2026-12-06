import { CronExpressionParser } from 'cron-parser';
import { getPool, isPostgresConfigured } from '@server/db/pool';
import type { CronSchedule, JobAttempt } from './telemetry';

interface CronScope {
  driver: 'redis' | 'postgres';
  namespace: string;
}
interface CronRun {
  registeredAt: number;
  lastSuccessAt: number | null;
  lastSuccessFor: number | null;
}

function parse(schedule: CronSchedule, at: number) {
  return CronExpressionParser.parse(schedule.cron, {
    tz: schedule.timezone,
    currentDate: new Date(at),
  });
}

export function evaluateCron(
  schedule: CronSchedule,
  run: CronRun,
  now: number,
  graceMs: number,
) {
  const due = parse(schedule, now - graceMs + 1)
    .prev()
    .getTime();
  return {
    nextExecution: parse(schedule, now).next().getTime(),
    overdue:
      due >= run.registeredAt &&
      (run.lastSuccessFor === null || run.lastSuccessFor < due),
  };
}

export function createCronWatch(scope: CronScope) {
  const local = new Map<string, CronRun & CronSchedule>();
  const namespace = [scope.driver, scope.namespace];
  const params = (schedule: CronSchedule) => [
    ...namespace,
    schedule.id,
    schedule.cron,
    schedule.timezone,
  ];

  async function register(schedule: CronSchedule, now = Date.now()) {
    parse(schedule, now).next();
    if (!isPostgresConfigured()) {
      const previous = local.get(schedule.id);
      if (previous?.cron === schedule.cron && previous.timezone === schedule.timezone)
        return;
      local.set(schedule.id, {
        ...schedule,
        registeredAt: now,
        lastSuccessAt: null,
        lastSuccessFor: null,
      });
      return;
    }
    await getPool().query(
      `INSERT INTO worker_cron_runs (driver, queue_namespace, schedule_id, cron, timezone, registered_at)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (driver, queue_namespace, schedule_id) DO UPDATE
         SET cron = EXCLUDED.cron, timezone = EXCLUDED.timezone, registered_at = EXCLUDED.registered_at,
             last_success_at = NULL, last_success_for = NULL
       WHERE (worker_cron_runs.cron, worker_cron_runs.timezone) IS DISTINCT FROM (EXCLUDED.cron, EXCLUDED.timezone)`,
      [...params(schedule), now],
    );
  }

  async function remove(id: string) {
    if (!isPostgresConfigured()) {
      local.delete(id);
      return;
    }
    await getPool().query(
      'DELETE FROM worker_cron_runs WHERE driver = $1 AND queue_namespace = $2 AND schedule_id = $3',
      [...namespace, id],
    );
  }

  async function completed(
    schedule: CronSchedule,
    occurrence: JobAttempt['occurrence'],
    now = Date.now(),
  ) {
    if (!occurrence) return;
    const scheduledFor = occurrence.exact
      ? occurrence.time
      : parse(schedule, occurrence.time + 1)
          .prev()
          .getTime();
    if (!isPostgresConfigured()) {
      const previous = local.get(schedule.id);
      if (
        previous?.cron === schedule.cron &&
        previous.timezone === schedule.timezone &&
        scheduledFor >= previous.registeredAt &&
        scheduledFor >= (previous.lastSuccessFor ?? 0)
      ) {
        previous.lastSuccessFor = scheduledFor;
        previous.lastSuccessAt = now;
      }
      return;
    }
    await getPool().query(
      `UPDATE worker_cron_runs
          SET last_success_for = $6, last_success_at = GREATEST(last_success_at, $7::bigint)
        WHERE driver = $1 AND queue_namespace = $2 AND schedule_id = $3 AND cron = $4 AND timezone = $5
          AND registered_at <= $6 AND (last_success_for IS NULL OR last_success_for <= $6)`,
      [...params(schedule), scheduledFor, now],
    );
  }

  async function read(schedule: CronSchedule): Promise<CronRun | undefined> {
    if (!isPostgresConfigured()) return local.get(schedule.id);
    const { rows } = await getPool().query<CronRun>(
      `SELECT registered_at::float8 AS "registeredAt", last_success_at::float8 AS "lastSuccessAt",
              last_success_for::float8 AS "lastSuccessFor"
         FROM worker_cron_runs
        WHERE driver = $1 AND queue_namespace = $2 AND schedule_id = $3 AND cron = $4 AND timezone = $5`,
      params(schedule),
    );
    return rows[0];
  }

  return { register, remove, completed, read };
}
