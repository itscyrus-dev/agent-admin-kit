import { runMigrations } from './migrate';
import { closePool, isPostgresConfigured, waitForDatabase } from './pool';

async function main() {
  if (!isPostgresConfigured()) {
    console.error(
      '[react-admin-api] DATABASE_URL is required to run PostgreSQL migrations.',
    );
    process.exit(1);
  }

  try {
    const pool = await waitForDatabase();
    const result = await runMigrations(pool);
    console.log(
      `[react-admin-api] Migrations complete (applied: ${result.applied.length}, skipped: ${result.skipped.length}).`,
    );
  } finally {
    await closePool();
  }
}

void main().catch((error: unknown) => {
  console.error('[react-admin-api] Migration runner failed:', error);
  process.exit(1);
});
