import { parseArgs } from 'node:util';
import { openJobQueue } from './queue';

try {
  const { positionals, values } = parseArgs({
    allowPositionals: true,
    options: { 'delay-ms': { type: 'string' } },
  });
  const [command, arg, payload, ...extra] = positionals;
  if (
    !arg ||
    extra.length ||
    !['enqueue', 'status'].includes(command ?? '') ||
    (command === 'status' && (payload || values['delay-ms']))
  ) {
    throw new Error(
      'Usage: pnpm jobs:enqueue ping [JSON] [--delay-ms 1000] or pnpm jobs:status <job-id>.',
    );
  }
  const queue = await openJobQueue();
  try {
    if (command === 'enqueue') {
      const data: unknown = payload ? JSON.parse(payload) : {};
      const id = await queue.enqueue(
        arg,
        data,
        values['delay-ms'] === undefined ? undefined : Number(values['delay-ms']),
      );
      console.log(JSON.stringify({ id }));
    } else {
      const job = await queue.status(arg);
      if (!job) throw new Error('Job not found or outside the retention window.');
      console.log(JSON.stringify(job));
    }
  } finally {
    await queue.close();
  }
} catch (error) {
  console.error('[agent-admin-jobs]', error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
