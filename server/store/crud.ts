import { randomUUID } from 'node:crypto';
import type { z } from 'zod';
import type { PageResult } from '@shared/api';
import {
  crudResourceNameSchema,
  type CrudRecord,
  type crudQuerySchema,
} from '@shared/crud';
import { repository } from '@server/store/repository';

type CrudQuery = z.infer<typeof crudQuerySchema>;

export function createCrudStore(resource: string) {
  const table = `crud_${crudResourceNameSchema.parse(resource).replaceAll('-', '_')}`;
  const columns =
    'id, data, created_at::float8 AS "createdAt", updated_at::float8 AS "updatedAt"';

  return {
    async list({
      page,
      pageSize,
      keyword = '',
    }: CrudQuery): Promise<PageResult<CrudRecord>> {
      const client = repository.getCurrentClient();
      const search = keyword.toLowerCase();
      const filter = "position($1 in lower(coalesce(data->>'name', ''))) > 0";
      const local = client
        ? []
        : repository
            .getLocalCrudRecords(resource)
            .filter((row) =>
              String(row.data.name ?? '')
                .toLowerCase()
                .includes(search),
            )
            .sort((a, b) => b.createdAt - a.createdAt || b.id.localeCompare(a.id));
      const total = client
        ? ((
            await client.query<{ count: number }>(
              `SELECT count(*)::float8 AS count FROM ${table} WHERE ${filter}`,
              [search],
            )
          ).rows[0]?.count ?? 0)
        : local.length;
      const totalPages = Math.max(1, Math.ceil(total / pageSize));
      const currentPage = Math.min(page, totalPages);
      const offset = (currentPage - 1) * pageSize;
      const items = client
        ? (
            await client.query<CrudRecord>(
              `SELECT ${columns} FROM ${table}
             WHERE ${filter} ORDER BY created_at DESC, id DESC LIMIT $2 OFFSET $3`,
              [search, pageSize, offset],
            )
          ).rows
        : local.slice(offset, offset + pageSize);
      return { items, total, totalPages, page: currentPage, pageSize };
    },

    async get(id: string): Promise<CrudRecord | undefined> {
      const client = repository.getCurrentClient();
      if (client)
        return (
          await client.query<CrudRecord>(
            `SELECT ${columns} FROM ${table} WHERE id = $1`,
            [id],
          )
        ).rows[0];
      return repository.getLocalCrudRecords(resource).find((row) => row.id === id);
    },

    async create(data: CrudRecord['data']): Promise<CrudRecord> {
      const now = Date.now();
      const record = { id: randomUUID(), data, createdAt: now, updatedAt: now };
      const client = repository.getCurrentClient();
      if (client) {
        await client.query(
          `INSERT INTO ${table} (id, data, created_at, updated_at)
          VALUES ($1, $2::jsonb, $3, $3)`,
          [record.id, JSON.stringify(data), now],
        );
      } else {
        repository.setLocalCrudRecords(resource, [
          ...repository.getLocalCrudRecords(resource),
          record,
        ]);
      }
      return record;
    },

    async update(
      id: string,
      data: CrudRecord['data'],
    ): Promise<CrudRecord | undefined> {
      const now = Date.now();
      const client = repository.getCurrentClient();
      if (client)
        return (
          await client.query<CrudRecord>(
            `UPDATE ${table}
        SET data = data || $2::jsonb, updated_at = $3 WHERE id = $1 RETURNING ${columns}`,
            [id, JSON.stringify(data), now],
          )
        ).rows[0];

      const items = repository.getLocalCrudRecords(resource);
      const previous = items.find((item) => item.id === id);
      if (!previous) return undefined;
      const updated = {
        ...previous,
        data: { ...previous.data, ...data },
        updatedAt: now,
      };
      repository.setLocalCrudRecords(
        resource,
        items.map((item) => (item.id === id ? updated : item)),
      );
      return updated;
    },

    async remove(id: string): Promise<boolean> {
      const client = repository.getCurrentClient();
      if (client)
        return (
          (await client.query(`DELETE FROM ${table} WHERE id = $1`, [id])).rowCount ===
          1
        );
      const current = repository.getLocalCrudRecords(resource);
      const remaining = current.filter((row) => row.id !== id);
      if (current.length === remaining.length) return false;
      repository.setLocalCrudRecords(resource, remaining);
      return true;
    },
  };
}
