import type { PoolClient } from 'pg';

export async function syncCasbinRulesToPostgres(
  client: PoolClient,
  policies: readonly string[][],
  groupings: readonly string[][],
): Promise<void> {
  const rules = [
    ...policies.map(([v0, v1, v2]) => ({ ptype: 'p', v0, v1, v2 })),
    ...groupings.map(([v0, v1]) => ({ ptype: 'g', v0, v1, v2: '' })),
  ];

  await client.query(
    `WITH desired AS (
       SELECT * FROM jsonb_to_recordset($1::jsonb)
         AS rule(ptype text, v0 text, v1 text, v2 text)
     ),
     removed AS (
       DELETE FROM casbin_rule AS existing
       WHERE NOT EXISTS (
         SELECT 1 FROM desired
         WHERE (existing.ptype, existing.v0, existing.v1, existing.v2) =
               (desired.ptype, desired.v0, desired.v1, desired.v2)
       )
     )
     INSERT INTO casbin_rule (ptype, v0, v1, v2)
     SELECT ptype, v0, v1, v2 FROM desired
     EXCEPT SELECT ptype, v0, v1, v2 FROM casbin_rule`,
    [JSON.stringify(rules)],
  );
}
