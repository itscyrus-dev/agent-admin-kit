import { isDeepStrictEqual } from 'node:util';
import type { PoolClient } from 'pg';
import type { DashboardView } from '@shared/dashboard';
import type { DictItem, EntityStatus, MenuType } from '@shared/rbac';
import type { UploadedFileRecord } from '@shared/upload';
import type {
  StoreData,
  StoredDepartment,
  StoredDictType,
  StoredMenu,
  StoredRole,
  StoredUser,
} from '@server/store/repository';

function toNumber(val: string | number | null | undefined): number {
  if (typeof val === 'number') return val;
  if (typeof val === 'string') return Number(val) || 0;
  return 0;
}

function toStringArray(val: unknown): string[] {
  if (Array.isArray(val)) {
    return val.filter((item): item is string => typeof item === 'string');
  }
  return [];
}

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

export async function loadStoreFromPostgres(client: PoolClient): Promise<StoreData> {
  const deptRes = await client.query<{
    id: string;
    parent_id: string | null;
    name: string;
    code: string;
    leader: string;
    email: string;
    sort_order: number;
    status: EntityStatus;
    created_at: string;
  }>('SELECT * FROM departments ORDER BY sort_order ASC, id ASC');
  const roleRes = await client.query<{
    id: string;
    code: string;
    name: string;
    description: string;
    status: EntityStatus;
    built_in: boolean;
    permissions: unknown;
    created_at: string;
    updated_at: string;
  }>('SELECT * FROM roles ORDER BY created_at ASC, id ASC');
  const userRes = await client.query<{
    id: string;
    username: string;
    name: string;
    email: string;
    phone: string;
    password_hash: string;
    department_id: string;
    role_ids: unknown;
    status: EntityStatus;
    remark: string;
    last_login_at: string | null;
    created_at: string;
    updated_at: string;
  }>('SELECT * FROM users ORDER BY created_at ASC, id ASC');
  const menuRes = await client.query<{
    id: string;
    parent_id: string | null;
    type: MenuType;
    title: string;
    title_zh: string;
    path: string;
    view_id: DashboardView | null;
    permission: string;
    icon: string;
    sort_order: number;
    visible: boolean;
    status: EntityStatus;
  }>('SELECT * FROM menus ORDER BY sort_order ASC, id ASC');
  const dictTypeRes = await client.query<{
    id: string;
    code: string;
    name: string;
    name_zh: string;
    status: EntityStatus;
    remark: string;
    created_at: string;
  }>('SELECT * FROM dict_types ORDER BY created_at ASC, id ASC');
  const dictItemRes = await client.query<{
    id: string;
    type_code: string;
    label: string;
    label_zh: string;
    value: string;
    color: DictItem['color'];
    sort_order: number;
    status: EntityStatus;
    remark: string;
  }>('SELECT * FROM dict_items ORDER BY sort_order ASC, id ASC');
  const uploadRes = await client.query<{
    id: string;
    original_name: string;
    mime_type: string;
    size: number;
    url: string;
    preview_data_url: string | null;
    uploaded_by: string;
    uploaded_at: string;
  }>('SELECT * FROM uploads ORDER BY uploaded_at DESC');

  const departments: StoredDepartment[] = deptRes.rows.map((r) => ({
    id: r.id,
    parentId: r.parent_id,
    name: r.name,
    code: r.code,
    leader: r.leader,
    email: r.email,
    order: r.sort_order,
    status: r.status,
    createdAt: toNumber(r.created_at),
  }));

  const roles: StoredRole[] = roleRes.rows.map((r) => ({
    id: r.id,
    code: r.code,
    name: r.name,
    description: r.description,
    status: r.status,
    builtIn: r.built_in,
    permissions: toStringArray(r.permissions),
    createdAt: toNumber(r.created_at),
    updatedAt: toNumber(r.updated_at),
  }));

  const users: StoredUser[] = userRes.rows.map((r) => ({
    id: r.id,
    username: r.username,
    name: r.name,
    email: r.email,
    phone: r.phone,
    passwordHash: r.password_hash,
    departmentId: r.department_id,
    roleIds: toStringArray(r.role_ids),
    status: r.status,
    remark: r.remark,
    lastLoginAt: r.last_login_at !== null ? toNumber(r.last_login_at) : null,
    createdAt: toNumber(r.created_at),
    updatedAt: toNumber(r.updated_at),
  }));

  const menus: StoredMenu[] = menuRes.rows.map((r) => ({
    id: r.id,
    parentId: r.parent_id,
    type: r.type,
    title: r.title,
    titleZh: r.title_zh,
    path: r.path,
    ...(r.view_id ? { viewId: r.view_id } : {}),
    ...(r.permission ? { permission: r.permission } : {}),
    ...(r.icon ? { icon: r.icon } : {}),
    order: r.sort_order,
    visible: r.visible,
    status: r.status,
  }));

  const dictTypes: StoredDictType[] = dictTypeRes.rows.map((r) => ({
    id: r.id,
    code: r.code,
    name: r.name,
    nameZh: r.name_zh,
    status: r.status,
    remark: r.remark,
    createdAt: toNumber(r.created_at),
  }));

  const dictItems: DictItem[] = dictItemRes.rows.map((r) => ({
    id: r.id,
    typeCode: r.type_code,
    label: r.label,
    labelZh: r.label_zh,
    value: r.value,
    color: r.color,
    order: r.sort_order,
    status: r.status,
    remark: r.remark,
  }));

  const uploads: UploadedFileRecord[] = uploadRes.rows.map((r) => ({
    id: r.id,
    originalName: r.original_name,
    mimeType: r.mime_type,
    size: r.size,
    url: r.url,
    ...(r.preview_data_url ? { previewDataUrl: r.preview_data_url } : {}),
    uploadedBy: r.uploaded_by,
    uploadedAt: toNumber(r.uploaded_at),
  }));

  return {
    users,
    roles,
    menus,
    departments,
    dictTypes,
    dictItems,
    uploads,
  };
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
