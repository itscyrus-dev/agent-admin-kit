import type { PoolClient } from 'pg';
import { getPool } from '@server/db/pool';

export async function inTransaction<T>(
  readOnly: boolean,
  run: (client: PoolClient) => Promise<T>,
  pool = getPool(),
): Promise<T> {
  const client = await pool.connect();
  let discard = false;
  try {
    await client.query(
      readOnly ? 'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY' : 'BEGIN',
    );
    await client.query("SET LOCAL idle_in_transaction_session_timeout = '15s'");
    const result = await run(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch (rollbackError) {
      discard = true;
      console.error('[agent-admin-api] PostgreSQL rollback failed:', rollbackError);
      throw error;
    }
    throw error;
  } finally {
    client.release(discard);
  }
}
