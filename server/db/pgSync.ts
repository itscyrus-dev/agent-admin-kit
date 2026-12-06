import type { Pool, PoolClient } from 'pg';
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

export async function loadStoreFromPostgres(pool: Pool): Promise<StoreData | null> {
  const [deptRes, roleRes, userRes, menuRes, dictTypeRes, dictItemRes, uploadRes] =
    await Promise.all([
      pool.query<{
        id: string;
        parent_id: string | null;
        name: string;
        code: string;
        leader: string;
        email: string;
        sort_order: number;
        status: EntityStatus;
        created_at: string;
      }>('SELECT * FROM departments ORDER BY sort_order ASC, id ASC'),
      pool.query<{
        id: string;
        code: string;
        name: string;
        description: string;
        status: EntityStatus;
        built_in: boolean;
        permissions: unknown;
        created_at: string;
        updated_at: string;
      }>('SELECT * FROM roles ORDER BY created_at ASC, id ASC'),
      pool.query<{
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
      }>('SELECT * FROM users ORDER BY created_at ASC, id ASC'),
      pool.query<{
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
      }>('SELECT * FROM menus ORDER BY sort_order ASC, id ASC'),
      pool.query<{
        id: string;
        code: string;
        name: string;
        name_zh: string;
        status: EntityStatus;
        remark: string;
        created_at: string;
      }>('SELECT * FROM dict_types ORDER BY created_at ASC, id ASC'),
      pool.query<{
        id: string;
        type_code: string;
        label: string;
        label_zh: string;
        value: string;
        color: DictItem['color'];
        sort_order: number;
        status: EntityStatus;
        remark: string;
      }>('SELECT * FROM dict_items ORDER BY sort_order ASC, id ASC'),
      pool.query<{
        id: string;
        original_name: string;
        mime_type: string;
        size: number;
        url: string;
        preview_data_url: string | null;
        uploaded_by: string;
        uploaded_at: string;
      }>('SELECT * FROM uploads ORDER BY uploaded_at DESC'),
    ]);

  if (userRes.rows.length === 0 || roleRes.rows.length === 0) {
    return null;
  }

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

async function replaceSnapshotInTx(
  client: PoolClient,
  snapshot: StoreData,
): Promise<void> {
  await client.query(
    'TRUNCATE TABLE dict_items, dict_types, uploads, menus, users, roles, departments CASCADE',
  );

  const orderedDepts = orderByParentHierarchy(snapshot.departments);
  for (const d of orderedDepts) {
    await client.query(
      `INSERT INTO departments (id, parent_id, name, code, leader, email, sort_order, status, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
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

  for (const r of snapshot.roles) {
    await client.query(
      `INSERT INTO roles (id, code, name, description, status, built_in, permissions, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9)`,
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

  for (const u of snapshot.users) {
    await client.query(
      `INSERT INTO users (id, username, name, email, phone, password_hash, department_id, role_ids, status, remark, last_login_at, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10, $11, $12, $13)`,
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

  const orderedMenus = orderByParentHierarchy(snapshot.menus);
  for (const m of orderedMenus) {
    await client.query(
      `INSERT INTO menus (id, parent_id, type, title, title_zh, path, view_id, permission, icon, sort_order, visible, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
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

  for (const dt of snapshot.dictTypes) {
    await client.query(
      `INSERT INTO dict_types (id, code, name, name_zh, status, remark, created_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [dt.id, dt.code, dt.name, dt.nameZh, dt.status, dt.remark, dt.createdAt],
    );
  }

  for (const di of snapshot.dictItems) {
    await client.query(
      `INSERT INTO dict_items (id, type_code, label, label_zh, value, color, sort_order, status, remark)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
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

  for (const up of snapshot.uploads) {
    await client.query(
      `INSERT INTO uploads (id, original_name, mime_type, size, url, preview_data_url, uploaded_by, uploaded_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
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

export async function saveStoreToPostgres(
  pool: Pool,
  snapshot: StoreData,
): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await replaceSnapshotInTx(client, snapshot);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function syncCasbinRulesToPostgres(
  pool: Pool,
  policies: readonly string[][],
  groupings: readonly string[][],
): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('TRUNCATE TABLE casbin_rule RESTART IDENTITY');
    for (const rule of policies) {
      await client.query(
        'INSERT INTO casbin_rule (ptype, v0, v1, v2) VALUES ($1, $2, $3, $4)',
        ['p', rule[0] ?? '', rule[1] ?? '', rule[2] ?? ''],
      );
    }
    for (const rule of groupings) {
      await client.query(
        'INSERT INTO casbin_rule (ptype, v0, v1) VALUES ($1, $2, $3)',
        ['g', rule[0] ?? '', rule[1] ?? ''],
      );
    }
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
