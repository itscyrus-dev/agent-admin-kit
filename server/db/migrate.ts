import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import type { Pool } from 'pg';

const MIGRATIONS_DIR = path.resolve(import.meta.dirname, './migrations');

export interface MigrationSummary {
  applied: string[];
  skipped: string[];
}

export async function runMigrations(pool: Pool): Promise<MigrationSummary> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  const existingResult = await pool.query<{ version: string }>(
    'SELECT version FROM schema_migrations ORDER BY version ASC',
  );
  const appliedSet = new Set(existingResult.rows.map((row) => row.version));

  const files = readdirSync(MIGRATIONS_DIR)
    .filter((file) => file.endsWith('.sql'))
    .sort((a, b) => a.localeCompare(b));

  const applied: string[] = [];
  const skipped: string[] = [];

  for (const file of files) {
    const version = file.split('_')[0] ?? file;
    if (appliedSet.has(version)) {
      skipped.push(file);
      continue;
    }

    const sql = readFileSync(path.join(MIGRATIONS_DIR, file), 'utf8');
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(sql);
      await client.query(
        'INSERT INTO schema_migrations (version, name) VALUES ($1, $2)',
        [version, file],
      );
      await client.query('COMMIT');
      applied.push(file);
      console.log(`[react-admin-api] Applied migration: ${file}`);
    } catch (error) {
      await client.query('ROLLBACK');
      console.error(`[react-admin-api] Migration failed: ${file}`, error);
      throw error;
    } finally {
      client.release();
    }
  }

  return { applied, skipped };
}
