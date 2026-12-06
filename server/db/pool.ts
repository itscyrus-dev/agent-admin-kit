import { Pool, type PoolConfig } from 'pg';

let poolInstance: Pool | null = null;
let replicaPool: Pool | null = null;

export function getDatabaseUrl(): string | null {
  const url = process.env.DATABASE_URL?.trim();
  return url ? url : null;
}

export function isPostgresConfigured(): boolean {
  return getDatabaseUrl() !== null;
}

export function getPool(): Pool {
  if (poolInstance) {
    return poolInstance;
  }

  const connectionString = getDatabaseUrl();
  if (!connectionString) {
    throw new Error('DATABASE_URL is not configured.');
  }

  poolInstance = createPool(
    {
      connectionString,
      max: Number(process.env.PG_POOL_MAX) || 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
      statement_timeout: 10_000,
    },
    'primary',
  );
  return poolInstance;
}

function createPool(config: PoolConfig, name: string): Pool {
  const pool = new Pool(config);
  pool.on('error', (error) => {
    console.error(`[agent-admin-api] PostgreSQL ${name} pool error:`, error.message);
  });
  return pool;
}

export function getReadPool(): Pool | null {
  const connectionString = process.env.DATABASE_READ_URL?.trim();
  if (!connectionString || !isPostgresConfigured()) return null;
  replicaPool ??= createPool(
    {
      connectionString,
      max: Number(process.env.PG_READ_POOL_MAX) || 5,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 1_000,
      statement_timeout: 2_000,
    },
    'replica',
  );
  return replicaPool;
}

export async function waitForDatabase(
  maxAttempts = 20,
  delayMs = 1_000,
): Promise<Pool> {
  const pool = getPool();
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      await pool.query('SELECT 1');
      return pool;
    } catch (error) {
      lastError = error;
      if (attempt < maxAttempts) {
        console.log(
          `[react-admin-api] Waiting for PostgreSQL (${attempt}/${maxAttempts})...`,
        );
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error('Unable to connect to PostgreSQL.');
}

export async function checkDatabaseHealth(): Promise<{
  mode: 'postgres' | 'file' | 'memory';
  connected: boolean;
}> {
  if (!isPostgresConfigured()) {
    return {
      mode: process.env.DISABLE_FILE_PERSIST === '1' ? 'memory' : 'file',
      connected: true,
    };
  }

  try {
    await getPool().query('SELECT 1 FROM auth_sessions, app_store_revision LIMIT 0');
    return { mode: 'postgres', connected: true };
  } catch {
    return { mode: 'postgres', connected: false };
  }
}

export async function closePool(): Promise<void> {
  const current = [poolInstance, replicaPool];
  poolInstance = null;
  replicaPool = null;
  await Promise.all(current.map((pool) => pool?.end()));
}
