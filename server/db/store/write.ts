import { isDeepStrictEqual } from 'node:util';
import type { PoolClient } from 'pg';
import type { StoreData } from '@server/store/types';

function orderByParentHierarchy<T extends { id: string; parentId: string | null }>(
  items: readonly T[],
): T[] {
  const remaining = new Map(items.map((item) => [item.id, item]));
  const ordered: T[] = [];
  const inserted = new Set<string>();

  let progressed = true;
  while (remaining.size > 0 && progressed) {
    progressed = false;
    for (const [id, item] of remaining) {
      if (
        item.parentId === null ||
        inserted.has(item.parentId) ||
        !remaining.has(item.parentId)
      ) {
        ordered.push(item);
        inserted.add(id);
        remaining.delete(id);
        progressed = true;
      }
    }
  }

  for (const item of remaining.values()) {
    ordered.push(item);
  }
  return ordered;
}

function changedRows<T extends { id: string }>(
  before: readonly T[],
  after: readonly T[],
) {
  const previous = new Map(before.map((row) => [row.id, row]));
  return after.filter((row) => !isDeepStrictEqual(previous.get(row.id), row));
}

export async function saveStoreChanges(
  client: PoolClient,
  before: StoreData,
  snapshot: StoreData,
): Promise<void> {
  const tables = [
    ['dict_items', before.dictItems, snapshot.dictItems],
    ['dict_types', before.dictTypes, snapshot.dictTypes],
    ['uploads', before.uploads, snapshot.uploads],
    ['menus', before.menus, snapshot.menus],
    ['users', before.users, snapshot.users],
    ['roles', before.roles, snapshot.roles],
    ['departments', before.departments, snapshot.departments],
  ] as const;

  for (const [table, previous, next] of tables) {
    const nextIds = new Set(next.map((row) => row.id));
    const deletedIds = previous
      .filter((row) => !nextIds.has(row.id))
      .map((row) => row.id);
    if (deletedIds.length > 0) {
      await client.query(`DELETE FROM ${table} WHERE id = ANY($1)`, [deletedIds]);
    }
  }

  const orderedDepts = orderByParentHierarchy(
    changedRows(before.departments, snapshot.departments),
  );
  for (const d of orderedDepts) {
    await client.query(
      `INSERT INTO departments (id, parent_id, name, code, leader, email, sort_order, status, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       ON CONFLICT (id) DO UPDATE SET
         parent_id = EXCLUDED.parent_id,
         name = EXCLUDED.name,
         code = EXCLUDED.code,
         leader = EXCLUDED.leader,
         email = EXCLUDED.email,
         sort_order = EXCLUDED.sort_order,
         status = EXCLUDED.status,
         created_at = EXCLUDED.created_at`,
      [
        d.id,
        d.parentId,
        d.name,
        d.code,
        d.leader,
        d.email,
        d.order,
        d.status,
        d.createdAt,
      ],
    );
  }

  for (const r of changedRows(before.roles, snapshot.roles)) {
    await client.query(
      `INSERT INTO roles (id, code, name, description, status, built_in, permissions, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9)
       ON CONFLICT (id) DO UPDATE SET
         code = EXCLUDED.code,
         name = EXCLUDED.name,
         description = EXCLUDED.description,
         status = EXCLUDED.status,
         built_in = EXCLUDED.built_in,
         permissions = EXCLUDED.permissions,
         created_at = EXCLUDED.created_at,
         updated_at = EXCLUDED.updated_at`,
      [
        r.id,
        r.code,
        r.name,
        r.description,
        r.status,
        r.builtIn,
        JSON.stringify(r.permissions),
        r.createdAt,
        r.updatedAt,
      ],
    );
  }

  for (const u of changedRows(before.users, snapshot.users)) {
    await client.query(
      `INSERT INTO users (id, username, name, email, phone, password_hash, department_id, role_ids, status, remark, last_login_at, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10, $11, $12, $13)
       ON CONFLICT (id) DO UPDATE SET
         username = EXCLUDED.username,
         name = EXCLUDED.name,
         email = EXCLUDED.email,
         phone = EXCLUDED.phone,
         password_hash = EXCLUDED.password_hash,
         department_id = EXCLUDED.department_id,
         role_ids = EXCLUDED.role_ids,
         status = EXCLUDED.status,
         remark = EXCLUDED.remark,
         last_login_at = EXCLUDED.last_login_at,
         created_at = EXCLUDED.created_at,
         updated_at = EXCLUDED.updated_at`,
      [
        u.id,
        u.username,
        u.name,
        u.email,
        u.phone,
        u.passwordHash,
        u.departmentId,
        JSON.stringify(u.roleIds),
        u.status,
        u.remark,
        u.lastLoginAt,
        u.createdAt,
        u.updatedAt,
      ],
    );
  }

  const orderedMenus = orderByParentHierarchy(
    changedRows(before.menus, snapshot.menus),
  );
  for (const m of orderedMenus) {
    await client.query(
      `INSERT INTO menus (id, parent_id, type, title, title_zh, path, view_id, permission, icon, sort_order, visible, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       ON CONFLICT (id) DO UPDATE SET
         parent_id = EXCLUDED.parent_id,
         type = EXCLUDED.type,
         title = EXCLUDED.title,
         title_zh = EXCLUDED.title_zh,
         path = EXCLUDED.path,
         view_id = EXCLUDED.view_id,
         permission = EXCLUDED.permission,
         icon = EXCLUDED.icon,
         sort_order = EXCLUDED.sort_order,
         visible = EXCLUDED.visible,
         status = EXCLUDED.status`,
      [
        m.id,
        m.parentId,
        m.type,
        m.title,
        m.titleZh,
        m.path,
        m.viewId ?? null,
        m.permission ?? '',
        m.icon ?? '',
        m.order,
        m.visible,
        m.status,
      ],
    );
  }

  for (const dt of changedRows(before.dictTypes, snapshot.dictTypes)) {
    await client.query(
      `INSERT INTO dict_types (id, code, name, name_zh, status, remark, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (id) DO UPDATE SET
         code = EXCLUDED.code,
         name = EXCLUDED.name,
         name_zh = EXCLUDED.name_zh,
         status = EXCLUDED.status,
         remark = EXCLUDED.remark,
         created_at = EXCLUDED.created_at`,
      [dt.id, dt.code, dt.name, dt.nameZh, dt.status, dt.remark, dt.createdAt],
    );
  }

  for (const di of changedRows(before.dictItems, snapshot.dictItems)) {
    await client.query(
      `INSERT INTO dict_items (id, type_code, label, label_zh, value, color, sort_order, status, remark)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       ON CONFLICT (id) DO UPDATE SET
         type_code = EXCLUDED.type_code,
         label = EXCLUDED.label,
         label_zh = EXCLUDED.label_zh,
         value = EXCLUDED.value,
         color = EXCLUDED.color,
         sort_order = EXCLUDED.sort_order,
         status = EXCLUDED.status,
         remark = EXCLUDED.remark`,
      [
        di.id,
        di.typeCode,
        di.label,
        di.labelZh,
        di.value,
        di.color,
        di.order,
        di.status,
        di.remark,
      ],
    );
  }

  for (const up of changedRows(before.uploads, snapshot.uploads)) {
    await client.query(
      `INSERT INTO uploads (id, original_name, mime_type, size, url, preview_data_url, uploaded_by, uploaded_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (id) DO UPDATE SET
         original_name = EXCLUDED.original_name,
         mime_type = EXCLUDED.mime_type,
         size = EXCLUDED.size,
         url = EXCLUDED.url,
         preview_data_url = EXCLUDED.preview_data_url,
         uploaded_by = EXCLUDED.uploaded_by,
         uploaded_at = EXCLUDED.uploaded_at`,
      [
        up.id,
        up.originalName,
        up.mimeType,
        up.size,
        up.url,
        up.previewDataUrl ?? null,
        up.uploadedBy,
        up.uploadedAt,
      ],
    );
  }
}
