import type { PoolClient } from 'pg';
import type { PageResult } from '@shared/api';
import type { AuditEntry, AuditQuery } from '@shared/audit';

export async function insertAudit(
  client: PoolClient,
  entry: AuditEntry,
): Promise<void> {
  await client.query(
    `INSERT INTO admin_audit_logs (
      id, actor_id, actor_username, action, target_type, target_id,
      outcome, status_code, request_id, changes, created_at
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb, $11)`,
    [
      entry.id,
      entry.actorId,
      entry.actorUsername,
      entry.action,
      entry.targetType,
      entry.targetId,
      entry.outcome,
      entry.statusCode,
      entry.requestId,
      JSON.stringify(entry.changes),
      entry.createdAt,
    ],
  );
}

export async function listAudit(
  client: PoolClient | undefined,
  local: readonly AuditEntry[],
  filters: AuditQuery,
): Promise<PageResult<AuditEntry>> {
  const { page, pageSize, actorId, targetId, action, outcome, requestId, from, to } =
    filters;
  const constraints = [
    ['actor_id =', actorId],
    ['target_id =', targetId],
    ['action =', action],
    ['outcome =', outcome],
    ['request_id =', requestId],
    ['created_at >=', from],
    ['created_at <=', to],
  ] as const;
  const clauses: string[] = [];
  const params: (string | number)[] = [];
  for (const [expression, value] of constraints) {
    if (value === undefined) continue;
    params.push(value);
    clauses.push(`${expression} $${params.length}`);
  }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const matches = client
    ? []
    : local
        .filter(
          (entry) =>
            (actorId === undefined || entry.actorId === actorId) &&
            (targetId === undefined || entry.targetId === targetId) &&
            (action === undefined || entry.action === action) &&
            (outcome === undefined || entry.outcome === outcome) &&
            (requestId === undefined || entry.requestId === requestId) &&
            (from === undefined || entry.createdAt >= from) &&
            (to === undefined || entry.createdAt <= to),
        )
        .sort((a, b) => b.createdAt - a.createdAt || b.id.localeCompare(a.id));

  const total = client
    ? ((
        await client.query<{ count: number }>(
          `SELECT count(*)::float8 AS count FROM admin_audit_logs ${where}`,
          params,
        )
      ).rows[0]?.count ?? 0)
    : matches.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const currentPage = Math.min(page, totalPages);
  const offset = (currentPage - 1) * pageSize;
  const items = client
    ? (
        await client.query<AuditEntry>(
          `SELECT id, actor_id AS "actorId", actor_username AS "actorUsername", action,
            target_type AS "targetType", target_id AS "targetId", outcome,
            status_code AS "statusCode", request_id AS "requestId", changes, created_at::float8 AS "createdAt"
       FROM admin_audit_logs ${where}
      ORDER BY created_at DESC, id DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
          [...params, pageSize, offset],
        )
      ).rows
    : matches.slice(offset, offset + pageSize);
  return { items, total, totalPages, page: currentPage, pageSize };
}
