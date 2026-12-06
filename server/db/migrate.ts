import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { inTransaction } from '@server/db/transaction';

const MIGRATIONS_DIR = path.resolve(import.meta.dirname, './migrations');

export interface MigrationSummary {
  applied: string[];
  skipped: string[];
}

export async function runMigrations(): Promise<MigrationSummary> {
  return inTransaction(false, async (client) => {
    await client.query(
      "SELECT pg_advisory_xact_lock(hashtext('agent-admin-kit:migrations'))",
    );
    await client.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

    const existingResult = await client.query<{ version: string }>(
      'SELECT version FROM schema_migrations ORDER BY version ASC',
    );
    const appliedSet = new Set(existingResult.rows.map((row) => row.version));

    const files = readdirSync(MIGRATIONS_DIR)
      .filter((file) => file.endsWith('.sql'))
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));

    const applied: string[] = [];
    const skipped: string[] = [];

    for (const file of files) {
      const version = file.split('_')[0] ?? file;
      if (appliedSet.has(version)) {
        skipped.push(file);
        continue;
      }

      const sql = readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');
      await client.query(sql);
      await client.query(
        'INSERT INTO schema_migrations (version, name) VALUES ($1, $2)',
        [version, file],
      );
      appliedSet.add(version);
      applied.push(file);
    }

    return { applied, skipped };
  });
}
