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
} from '@server/store/types';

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
