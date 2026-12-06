import type { PoolClient } from 'pg';
import { getPool } from '@server/db/pool';

export async function inTransaction<T>(
  readOnly: boolean,
  run: (client: PoolClient) => Promise<T>,
): Promise<T> {
  const client = await getPool().connect();
  let discard = false;
  try {
    await client.query(
      readOnly ? 'BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY' : 'BEGIN',
    );
    await client.query("SET LOCAL statement_timeout = '10s'");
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
