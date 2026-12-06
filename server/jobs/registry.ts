import { z } from 'zod';
import { inTransaction } from '@server/db/transaction';

function defineJob<T extends z.ZodObject>(
  schema: T,
  run: (input: z.output<T>) => Promise<Record<string, unknown>>,
) {
  return { schema, perform: (input: unknown) => run(schema.parse(input)) };
}

export const jobs = {
  ping: defineJob(
    z.strictObject({ message: z.string().max(240).default('pong') }),
    async ({ message }) => ({ message }),
  ),
  'prune-expired-auth': defineJob(z.strictObject({}), async () =>
    inTransaction(false, async (client) => {
      const now = Date.now();
      const sessions = await client.query(
        'DELETE FROM auth_sessions WHERE expires_at <= $1',
        [now],
      );
      const limits = await client.query(
        'DELETE FROM auth_login_limits WHERE window_start < $1',
        [now - 60_000],
      );
      return { sessions: sessions.rowCount, loginLimits: limits.rowCount };
    }),
  ),
};

export type JobName = keyof typeof jobs;

export function validateJob(name: string, payload: unknown) {
  if (!Object.hasOwn(jobs, name)) throw new Error(`Unknown job: ${name}`);
  const jobName = name as JobName;
  return { name: jobName, payload: jobs[jobName].schema.parse(payload) };
}

export async function performJob(name: string, payload: unknown) {
  const job = validateJob(name, payload);
  return jobs[job.name].perform(job.payload);
}
