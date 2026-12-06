import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';
import { mkdir, open, readFile, rename, rm } from 'node:fs/promises';
import { isDeepStrictEqual } from 'node:util';
import type { PoolClient } from 'pg';
import { z } from 'zod';
import path from 'node:path';
import type { PageResult } from '@shared/api';
import type { AuditEntry, AuditQuery } from '@shared/audit';
import type { CrudRecord } from '@shared/crud';
import {
  PERMISSION_CODES,
  type AuthUserProfile,
  type PermissionCode,
} from '@shared/auth';
import type {
  CreateDepartmentInput,
  CreateDictItemInput,
  CreateDictTypeInput,
  CreateMenuInput,
  CreateRoleInput,
  CreateUserInput,
  DepartmentNode,
  DictItem,
  DictType,
  EntityStatus,
  MenuNode,
  SystemRole,
  SystemUser,
  UpdateDepartmentInput,
  UpdateDictItemInput,
  UpdateDictTypeInput,
  UpdateMenuInput,
  UpdateRoleInput,
  UpdateUserInput,
} from '@shared/rbac';
import type { UploadedFileRecord } from '@shared/upload';
import { isDemoMode, isProduction, validateServerConfig } from '@server/config';
import { runMigrations } from '@server/db/migrate';
import { loadStoreFromPostgres, saveStoreChanges } from '@server/db/pgSync';
import { getReadPool, isPostgresConfigured, waitForDatabase } from '@server/db/pool';
import { inTransaction } from '@server/db/transaction';
import { hashPassword, verifyPassword } from '@server/lib/password';
import { insertAudit, listAudit } from '@server/store/audit';

export interface StoredUser {
  id: string;
  username: string;
  name: string;
  email: string;
  phone: string;
  passwordHash: string;
  departmentId: string;
  roleIds: string[];
  status: EntityStatus;
  remark: string;
  lastLoginAt: number | null;
  createdAt: number;
  updatedAt: number;
}

export interface StoredRole {
  id: string;
  code: string;
  name: string;
  description: string;
  status: EntityStatus;
  builtIn: boolean;
  permissions: string[];
  createdAt: number;
  updatedAt: number;
}

export type StoredMenu = Omit<MenuNode, 'children'>;
export type StoredDepartment = Omit<DepartmentNode, 'memberCount' | 'children'>;
export type StoredDictType = Omit<DictType, 'itemCount'>;

export interface StoreData {
  users: StoredUser[];
  roles: StoredRole[];
  menus: StoredMenu[];
  departments: StoredDepartment[];
  dictTypes: StoredDictType[];
  dictItems: DictItem[];
  uploads: UploadedFileRecord[];
  sessions?: AuthSession[];
  auditEntries?: AuditEntry[];
  uploadContents?: Record<string, string>;
  generatedResources?: Record<string, CrudRecord[]>;
}

interface AuthSession {
  id: string;
  userId: string;
  expiresAt: number;
}

interface StoreRequest {
  data: StoreData;
  client?: PoolClient;
  pendingUploads: Map<string, Buffer>;
  changed: boolean;
  readOnly: boolean;
}

export interface ListUsersFilter {
  page: number;
  pageSize: number;
  keyword?: string;
  status?: EntityStatus;
  departmentId?: string;
  roleId?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

const requestRejected = Symbol('request rejected');
const EMPTY_STORE = {
  users: [],
  roles: [],
  menus: [],
  departments: [],
  dictTypes: [],
  dictItems: [],
  uploads: [],
} satisfies StoreData;
const DEMO_PASSWORD = '123456';
const SEED_USER_ID = /^usr-0(?:0[1-9]|1[0-4])$/;
const bootstrapAdminSchema = z.object({
  username: z.string().trim().min(2).max(40),
  email: z.email().max(80),
  password: z.string().trim().min(16).max(128),
});

const ADMIN_PERMISSIONS: PermissionCode[] = [
  'dashboard:overview:view',
  'dashboard:analytics:view',
  'system:user:read',
  'system:user:create',
  'system:user:update',
  'system:user:export',
  'system:role:read',
  'system:menu:read',
  'system:dept:read',
  'system:dept:create',
  'system:dept:update',
  'system:dict:read',
  'system:dict:create',
  'system:dict:update',
  'file:upload:read',
  'file:upload:create',
  // <demos-only>
  'demo:components:view',
  'demo:access:view',
  // </demos-only>
];

const VIEWER_PERMISSIONS: PermissionCode[] = [
  'dashboard:overview:view',
  'dashboard:analytics:view',
  'system:user:read',
  'system:dept:read',
  'system:dict:read',
  'file:upload:read',
  // <demos-only>
  'demo:components:view',
  'demo:access:view',
  // </demos-only>
];

const SEEDED_SVG_PREVIEW = `data:image/svg+xml;base64,${Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128" fill="none"><rect width="128" height="128" rx="24" fill="#111111"/><rect x="28" y="28" width="32" height="32" rx="6" fill="#FAFAFA"/><rect x="68" y="28" width="32" height="32" rx="6" fill="#525252"/><rect x="28" y="68" width="32" height="32" rx="6" fill="#525252"/><rect x="68" y="68" width="32" height="32" rx="6" fill="#FAFAFA"/></svg>`,
  'utf8',
).toString('base64')}`;

async function createSeedData(demo: boolean): Promise<StoreData> {
  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;
  const baseTime = now - 90 * dayMs;

  const departments: StoredDepartment[] = [
    {
      id: 'dept-hq',
      parentId: null,
      name: 'Headquarters',
      code: 'HQ',
      leader: 'Alex Rivera',
      email: 'hq@acme.dev',
      order: 1,
      status: 'active',
      createdAt: baseTime,
    },
    {
      id: 'dept-eng',
      parentId: 'dept-hq',
      name: 'Platform Engineering',
      code: 'ENG',
      leader: 'Elena Vance',
      email: 'engineering@acme.dev',
      order: 1,
      status: 'active',
      createdAt: baseTime + dayMs,
    },
    {
      id: 'dept-ops',
      parentId: 'dept-hq',
      name: 'Product & Operations',
      code: 'OPS',
      leader: 'Maya Lin',
      email: 'ops@acme.dev',
      order: 2,
      status: 'active',
      createdAt: baseTime + 2 * dayMs,
    },
    {
      id: 'dept-sec',
      parentId: 'dept-hq',
      name: 'Security & Finance',
      code: 'SEC',
      leader: 'Nora Okafor',
      email: 'security@acme.dev',
      order: 3,
      status: 'active',
      createdAt: baseTime + 3 * dayMs,
    },
    {
      id: 'dept-cs',
      parentId: 'dept-hq',
      name: 'Customer Success',
      code: 'CS',
      leader: 'Grace Kim',
      email: 'success@acme.dev',
      order: 4,
      status: 'active',
      createdAt: baseTime + 4 * dayMs,
    },
  ];

  const roles: StoredRole[] = [
    {
      id: 'role-super',
      code: 'super',
      name: 'Super Admin',
      description:
        'Unrestricted platform ownership with full Casbin policy administration.',
      status: 'active',
      builtIn: true,
      permissions: [...PERMISSION_CODES],
      createdAt: baseTime,
      updatedAt: baseTime,
    },
    {
      id: 'role-admin',
      code: 'admin',
      name: 'Operations Admin',
      description:
        'Manages users, departments, dictionaries, and uploads without destructive or policy-editing privileges.',
      status: 'active',
      builtIn: true,
      permissions: [...ADMIN_PERMISSIONS],
      createdAt: baseTime + dayMs,
      updatedAt: baseTime + dayMs,
    },
    {
      id: 'role-viewer',
      code: 'viewer',
      name: 'Read-Only Viewer',
      description:
        'Read-only access to dashboards, user directory, departments, dictionaries, and demos.',
      status: 'active',
      builtIn: true,
      permissions: [...VIEWER_PERMISSIONS],
      createdAt: baseTime + 2 * dayMs,
      updatedAt: baseTime + 2 * dayMs,
    },
  ];

  const defaultPasswordHash = demo ? await hashPassword(DEMO_PASSWORD) : '';

  const userSeeds: Array<{
    id: string;
    username: string;
    name: string;
    email: string;
    phone: string;
    departmentId: string;
    roleIds: string[];
    status: EntityStatus;
    remark: string;
    lastLoginHoursAgo: number | null;
    createdOffsetDays: number;
  }> = [
    {
      id: 'usr-001',
      username: 'super',
      name: 'Alex Rivera',
      email: 'super@acme.dev',
      phone: '+1-415-555-0101',
      departmentId: 'dept-hq',
      roleIds: ['role-super'],
      status: 'active',
      remark: 'Platform owner and primary super administrator',
      lastLoginHoursAgo: 1,
      createdOffsetDays: 0,
    },
    {
      id: 'usr-002',
      username: 'admin',
      name: 'Maya Lin',
      email: 'admin@acme.dev',
      phone: '+1-415-555-0102',
      departmentId: 'dept-ops',
      roleIds: ['role-admin'],
      status: 'active',
      remark: 'Operations admin managing daily workspace workflows',
      lastLoginHoursAgo: 2,
      createdOffsetDays: 2,
    },
    {
      id: 'usr-003',
      username: 'viewer',
      name: 'Grace Kim',
      email: 'viewer@acme.dev',
      phone: '+1-415-555-0103',
      departmentId: 'dept-cs',
      roleIds: ['role-viewer'],
      status: 'active',
      remark: 'Read-only stakeholder and audit reviewer',
      lastLoginHoursAgo: 5,
      createdOffsetDays: 4,
    },
    {
      id: 'usr-004',
      username: 'elena.vance',
      name: 'Elena Vance',
      email: 'elena.vance@acme.dev',
      phone: '+1-415-555-0104',
      departmentId: 'dept-eng',
      roleIds: ['role-admin'],
      status: 'active',
      remark: 'VP of Platform Engineering',
      lastLoginHoursAgo: 3,
      createdOffsetDays: 7,
    },
    {
      id: 'usr-005',
      username: 'marcus.chen',
      name: 'Marcus Chen',
      email: 'marcus.chen@acme.dev',
      phone: '+1-415-555-0105',
      departmentId: 'dept-eng',
      roleIds: ['role-admin'],
      status: 'active',
      remark: 'Staff Infrastructure Engineer',
      lastLoginHoursAgo: 4,
      createdOffsetDays: 10,
    },
    {
      id: 'usr-006',
      username: 'clara.lindqvist',
      name: 'Clara Lindqvist',
      email: 'clara.lindqvist@acme.dev',
      phone: '+46-8-555-0106',
      departmentId: 'dept-ops',
      roleIds: ['role-admin'],
      status: 'active',
      remark: 'Head of Product Operations',
      lastLoginHoursAgo: 6,
      createdOffsetDays: 14,
    },
    {
      id: 'usr-007',
      username: 'devon.brooks',
      name: 'Devon Brooks',
      email: 'devon.brooks@acme.dev',
      phone: '+1-212-555-0107',
      departmentId: 'dept-ops',
      roleIds: ['role-viewer'],
      status: 'active',
      remark: 'Revenue Operations Analyst',
      lastLoginHoursAgo: 12,
      createdOffsetDays: 18,
    },
    {
      id: 'usr-008',
      username: 'hannah.sato',
      name: 'Hannah Sato',
      email: 'hannah.sato@acme.dev',
      phone: '+81-3-5555-0108',
      departmentId: 'dept-eng',
      roleIds: ['role-viewer'],
      status: 'active',
      remark: 'Data & Telemetry Analyst',
      lastLoginHoursAgo: 9,
      createdOffsetDays: 22,
    },
    {
      id: 'usr-009',
      username: 'lukas.weber',
      name: 'Lukas Weber',
      email: 'lukas.weber@acme.dev',
      phone: '+49-30-555-0109',
      departmentId: 'dept-sec',
      roleIds: ['role-admin'],
      status: 'active',
      remark: 'Principal Security Architect',
      lastLoginHoursAgo: 8,
      createdOffsetDays: 26,
    },
    {
      id: 'usr-010',
      username: 'priya.nair',
      name: 'Priya Nair',
      email: 'priya.nair@acme.dev',
      phone: '+65-6555-0110',
      departmentId: 'dept-cs',
      roleIds: ['role-viewer'],
      status: 'active',
      remark: 'Enterprise Onboarding Lead',
      lastLoginHoursAgo: 16,
      createdOffsetDays: 30,
    },
    {
      id: 'usr-011',
      username: 'mateo.morales',
      name: 'Mateo Morales',
      email: 'mateo.morales@acme.dev',
      phone: '+1-512-555-0111',
      departmentId: 'dept-eng',
      roleIds: ['role-viewer'],
      status: 'disabled',
      remark: 'Site Reliability Engineer (temporarily inactive)',
      lastLoginHoursAgo: 120,
      createdOffsetDays: 35,
    },
    {
      id: 'usr-012',
      username: 'sophie.laurent',
      name: 'Sophie Laurent',
      email: 'sophie.laurent@acme.dev',
      phone: '+33-1-5555-0112',
      departmentId: 'dept-cs',
      roleIds: ['role-viewer'],
      status: 'active',
      remark: 'EMEA Customer Success Manager',
      lastLoginHoursAgo: 18,
      createdOffsetDays: 40,
    },
    {
      id: 'usr-013',
      username: 'daniel.park',
      name: 'Daniel Park',
      email: 'daniel.park@acme.dev',
      phone: '+82-2-5555-0113',
      departmentId: 'dept-eng',
      roleIds: ['role-admin'],
      status: 'active',
      remark: 'Platform Engineering Manager',
      lastLoginHoursAgo: 7,
      createdOffsetDays: 46,
    },
    {
      id: 'usr-014',
      username: 'nora.okafor',
      name: 'Nora Okafor',
      email: 'nora.okafor@acme.dev',
      phone: '+44-20-5555-0114',
      departmentId: 'dept-sec',
      roleIds: ['role-admin'],
      status: 'active',
      remark: 'Director of Security & Finance',
      lastLoginHoursAgo: 11,
      createdOffsetDays: 52,
    },
  ];

  const users: StoredUser[] = userSeeds.map((seed) => {
    const createdAt = baseTime + seed.createdOffsetDays * dayMs;
    return {
      id: seed.id,
      username: seed.username,
      name: seed.name,
      email: seed.email,
      phone: seed.phone,
      passwordHash: defaultPasswordHash,
      departmentId: seed.departmentId,
      roleIds: [...seed.roleIds],
      status: seed.status,
      remark: seed.remark,
      lastLoginAt:
        seed.lastLoginHoursAgo === null
          ? null
          : now - seed.lastLoginHoursAgo * 60 * 60 * 1000,
      createdAt,
      updatedAt: createdAt,
    };
  });

  const menus: StoredMenu[] = [
    // Directory: Dashboard
    {
      id: 'menu-dir-dashboard',
      parentId: null,
      type: 'directory',
      title: 'Dashboard',
      titleZh: '仪表盘',
      path: '/dashboard',
      icon: 'home',
      order: 1,
      status: 'active',
      visible: true,
    },
    {
      id: 'menu-overview',
      parentId: 'menu-dir-dashboard',
      type: 'menu',
      title: 'Executive Overview',
      titleZh: '概览工作台',
      path: '/dashboard/overview',
      viewId: 'overview',
      permission: 'dashboard:overview:view',
      icon: 'home',
      order: 1,
      status: 'active',
      visible: true,
    },
    {
      id: 'menu-analytics',
      parentId: 'menu-dir-dashboard',
      type: 'menu',
      title: 'Analytics',
      titleZh: '数据分析',
      path: '/dashboard/analytics',
      viewId: 'analytics',
      permission: 'dashboard:analytics:view',
      icon: 'chart-bar',
      order: 2,
      status: 'active',
      visible: true,
    },

    // Directory: System Management
    {
      id: 'menu-dir-system',
      parentId: null,
      type: 'directory',
      title: 'System Management',
      titleZh: '系统管理',
      path: '/system',
      icon: 'settings',
      order: 2,
      status: 'active',
      visible: true,
    },
    {
      id: 'menu-system-users',
      parentId: 'menu-dir-system',
      type: 'menu',
      title: 'Users',
      titleZh: '用户管理',
      path: '/system/users',
      viewId: 'system-users',
      permission: 'system:user:read',
      icon: 'users',
      order: 1,
      status: 'active',
      visible: true,
    },
    {
      id: 'btn-user-create',
      parentId: 'menu-system-users',
      type: 'button',
      title: 'Create User',
      titleZh: '新增用户',
      path: '',
      permission: 'system:user:create',
      order: 1,
      status: 'active',
      visible: false,
    },
    {
      id: 'btn-user-update',
      parentId: 'menu-system-users',
      type: 'button',
      title: 'Edit User',
      titleZh: '编辑用户',
      path: '',
      permission: 'system:user:update',
      order: 2,
      status: 'active',
      visible: false,
    },
    {
      id: 'btn-user-delete',
      parentId: 'menu-system-users',
      type: 'button',
      title: 'Delete User',
      titleZh: '删除用户',
      path: '',
      permission: 'system:user:delete',
      order: 3,
      status: 'active',
      visible: false,
    },
    {
      id: 'btn-user-export',
      parentId: 'menu-system-users',
      type: 'button',
      title: 'Export Users',
      titleZh: '导出用户',
      path: '',
      permission: 'system:user:export',
      order: 4,
      status: 'active',
      visible: false,
    },

    {
      id: 'menu-system-roles',
      parentId: 'menu-dir-system',
      type: 'menu',
      title: 'Roles & Casbin',
      titleZh: '角色与权限',
      path: '/system/roles',
      viewId: 'system-roles',
      permission: 'system:role:read',
      icon: 'shield',
      order: 2,
      status: 'active',
      visible: true,
    },
    {
      id: 'btn-role-create',
      parentId: 'menu-system-roles',
      type: 'button',
      title: 'Create Role',
      titleZh: '新增角色',
      path: '',
      permission: 'system:role:create',
      order: 1,
      status: 'active',
      visible: false,
    },
    {
      id: 'btn-role-update',
      parentId: 'menu-system-roles',
      type: 'button',
      title: 'Edit Role',
      titleZh: '编辑角色',
      path: '',
      permission: 'system:role:update',
      order: 2,
      status: 'active',
      visible: false,
    },
    {
      id: 'btn-role-delete',
      parentId: 'menu-system-roles',
      type: 'button',
      title: 'Delete Role',
      titleZh: '删除角色',
      path: '',
      permission: 'system:role:delete',
      order: 3,
      status: 'active',
      visible: false,
    },
    {
      id: 'btn-role-assign',
      parentId: 'menu-system-roles',
      type: 'button',
      title: 'Assign Policies',
      titleZh: '分配策略',
      path: '',
      permission: 'system:role:assign',
      order: 4,
      status: 'active',
      visible: false,
    },

    {
      id: 'menu-system-menus',
      parentId: 'menu-dir-system',
      type: 'menu',
      title: 'Menus',
      titleZh: '菜单管理',
      path: '/system/menus',
      viewId: 'system-menus',
      permission: 'system:menu:read',
      icon: 'menu-2',
      order: 3,
      status: 'active',
      visible: true,
    },
    {
      id: 'btn-menu-create',
      parentId: 'menu-system-menus',
      type: 'button',
      title: 'Create Menu',
      titleZh: '新增菜单',
      path: '',
      permission: 'system:menu:create',
      order: 1,
      status: 'active',
      visible: false,
    },
    {
      id: 'btn-menu-update',
      parentId: 'menu-system-menus',
      type: 'button',
      title: 'Edit Menu',
      titleZh: '编辑菜单',
      path: '',
      permission: 'system:menu:update',
      order: 2,
      status: 'active',
      visible: false,
    },
    {
      id: 'btn-menu-delete',
      parentId: 'menu-system-menus',
      type: 'button',
      title: 'Delete Menu',
      titleZh: '删除菜单',
      path: '',
      permission: 'system:menu:delete',
      order: 3,
      status: 'active',
      visible: false,
    },

    {
      id: 'menu-system-departments',
      parentId: 'menu-dir-system',
      type: 'menu',
      title: 'Departments',
      titleZh: '部门管理',
      path: '/system/departments',
      viewId: 'system-departments',
      permission: 'system:dept:read',
      icon: 'building',
      order: 4,
      status: 'active',
      visible: true,
    },
    {
      id: 'btn-dept-create',
      parentId: 'menu-system-departments',
      type: 'button',
      title: 'Create Department',
      titleZh: '新增部门',
      path: '',
      permission: 'system:dept:create',
      order: 1,
      status: 'active',
      visible: false,
    },
    {
      id: 'btn-dept-update',
      parentId: 'menu-system-departments',
      type: 'button',
      title: 'Edit Department',
      titleZh: '编辑部门',
      path: '',
      permission: 'system:dept:update',
      order: 2,
      status: 'active',
      visible: false,
    },
    {
      id: 'btn-dept-delete',
      parentId: 'menu-system-departments',
      type: 'button',
      title: 'Delete Department',
      titleZh: '删除部门',
      path: '',
      permission: 'system:dept:delete',
      order: 3,
      status: 'active',
      visible: false,
    },

    {
      id: 'menu-system-dicts',
      parentId: 'menu-dir-system',
      type: 'menu',
      title: 'Dictionaries',
      titleZh: '字典管理',
      path: '/system/dicts',
      viewId: 'system-dicts',
      permission: 'system:dict:read',
      icon: 'book',
      order: 5,
      status: 'active',
      visible: true,
    },
    {
      id: 'btn-dict-create',
      parentId: 'menu-system-dicts',
      type: 'button',
      title: 'Create Dictionary',
      titleZh: '新增字典',
      path: '',
      permission: 'system:dict:create',
      order: 1,
      status: 'active',
      visible: false,
    },
    {
      id: 'btn-dict-update',
      parentId: 'menu-system-dicts',
      type: 'button',
      title: 'Edit Dictionary',
      titleZh: '编辑字典',
      path: '',
      permission: 'system:dict:update',
      order: 2,
      status: 'active',
      visible: false,
    },
    {
      id: 'btn-dict-delete',
      parentId: 'menu-system-dicts',
      type: 'button',
      title: 'Delete Dictionary',
      titleZh: '删除字典',
      path: '',
      permission: 'system:dict:delete',
      order: 3,
      status: 'active',
      visible: false,
    },

    // <demos-only>
    // Directory: Demos & Kit
    {
      id: 'menu-dir-demos',
      parentId: null,
      type: 'directory',
      title: 'Demos & Kit',
      titleZh: '组件与演示',
      path: '/demos',
      icon: 'components',
      order: 3,
      status: 'active',
      visible: true,
    },
    {
      id: 'menu-components',
      parentId: 'menu-dir-demos',
      type: 'menu',
      title: 'Component Kit',
      titleZh: '通用组件与上传',
      path: '/demos/components',
      viewId: 'components',
      permission: 'demo:components:view',
      icon: 'components',
      order: 1,
      status: 'active',
      visible: true,
    },
    // </demos-only>
    {
      id: 'btn-upload-read',
      // <demos-only:replace with="      parentId: 'menu-dir-system',">
      parentId: 'menu-components',
      // </demos-only:replace>
      type: 'button',
      title: 'View Uploads',
      titleZh: '查看上传记录',
      path: '',
      permission: 'file:upload:read',
      order: 1,
      status: 'active',
      visible: false,
    },
    {
      id: 'btn-upload-create',
      // <demos-only:replace with="      parentId: 'menu-dir-system',">
      parentId: 'menu-components',
      // </demos-only:replace>
      type: 'button',
      title: 'Upload File',
      titleZh: '上传文件',
      path: '',
      permission: 'file:upload:create',
      order: 2,
      status: 'active',
      visible: false,
    },
    {
      id: 'btn-upload-delete',
      // <demos-only:replace with="      parentId: 'menu-dir-system',">
      parentId: 'menu-components',
      // </demos-only:replace>
      type: 'button',
      title: 'Delete File',
      titleZh: '删除文件',
      path: '',
      permission: 'file:upload:delete',
      order: 3,
      status: 'active',
      visible: false,
    },
    // <demos-only>
    {
      id: 'menu-access-demo',
      parentId: 'menu-dir-demos',
      type: 'menu',
      title: 'Access & Casbin',
      titleZh: '权限演示',
      path: '/demos/access',
      viewId: 'access-demo',
      permission: 'demo:access:view',
      icon: 'lock',
      order: 2,
      status: 'active',
      visible: true,
    },
    // </demos-only>
  ];

  const dictTypes: StoredDictType[] = [
    {
      id: 'dict-user-status',
      code: 'user_status',
      name: 'User Status',
      nameZh: '用户状态',
      status: 'active',
      remark: 'Account lifecycle states for platform operators',
      createdAt: baseTime,
    },
    {
      id: 'dict-role-scope',
      code: 'role_scope',
      name: 'Role Data Scope',
      nameZh: '角色数据范围',
      status: 'active',
      remark: 'Row-level data visibility scope bound to roles',
      createdAt: baseTime + dayMs,
    },
    {
      id: 'dict-dept-level',
      code: 'department_level',
      name: 'Department Level',
      nameZh: '部门层级',
      status: 'active',
      remark: 'Organizational hierarchy classification',
      createdAt: baseTime + 2 * dayMs,
    },
    {
      id: 'dict-order-priority',
      code: 'order_priority',
      name: 'Order Priority',
      nameZh: '工单优先级',
      status: 'active',
      remark: 'Operational SLA priority tiers',
      createdAt: baseTime + 3 * dayMs,
    },
  ];

  const dictItems: DictItem[] = [
    // user_status
    {
      id: 'di-us-1',
      typeCode: 'user_status',
      label: 'Active',
      labelZh: '启用',
      value: 'active',
      color: 'success',
      order: 1,
      status: 'active',
      remark: 'Account can sign in and access authorized routes',
    },
    {
      id: 'di-us-2',
      typeCode: 'user_status',
      label: 'Disabled',
      labelZh: '停用',
      value: 'disabled',
      color: 'danger',
      order: 2,
      status: 'active',
      remark: 'Account is blocked from authentication',
    },
    {
      id: 'di-us-3',
      typeCode: 'user_status',
      label: 'Invited',
      labelZh: '待激活',
      value: 'invited',
      color: 'warning',
      order: 3,
      status: 'active',
      remark: 'Invitation sent, awaiting first sign-in',
    },

    // role_scope
    {
      id: 'di-rs-1',
      typeCode: 'role_scope',
      label: 'All Departments',
      labelZh: '全部数据',
      value: 'all',
      color: 'accent',
      order: 1,
      status: 'active',
      remark: 'Cross-organization read/write visibility',
    },
    {
      id: 'di-rs-2',
      typeCode: 'role_scope',
      label: 'Department & Subtree',
      labelZh: '本部门及以下',
      value: 'dept_and_children',
      color: 'success',
      order: 2,
      status: 'active',
      remark: 'Visible to assigned department and descendant teams',
    },
    {
      id: 'di-rs-3',
      typeCode: 'role_scope',
      label: 'Own Department',
      labelZh: '仅本部门',
      value: 'dept_only',
      color: 'default',
      order: 3,
      status: 'active',
      remark: 'Scoped strictly to the operator’s own department',
    },
    {
      id: 'di-rs-4',
      typeCode: 'role_scope',
      label: 'Self Only',
      labelZh: '仅本人',
      value: 'self',
      color: 'warning',
      order: 4,
      status: 'active',
      remark: 'Only records authored or owned by the current user',
    },

    // department_level
    {
      id: 'di-dl-1',
      typeCode: 'department_level',
      label: 'Headquarters',
      labelZh: '总部',
      value: 'hq',
      color: 'accent',
      order: 1,
      status: 'active',
      remark: 'Top-level corporate headquarters node',
    },
    {
      id: 'di-dl-2',
      typeCode: 'department_level',
      label: 'Division',
      labelZh: '事业部',
      value: 'division',
      color: 'success',
      order: 2,
      status: 'active',
      remark: 'Primary business or engineering division',
    },
    {
      id: 'di-dl-3',
      typeCode: 'department_level',
      label: 'Team',
      labelZh: '职能团队',
      value: 'team',
      color: 'default',
      order: 3,
      status: 'active',
      remark: 'Execution squad under a division',
    },

    // order_priority
    {
      id: 'di-op-1',
      typeCode: 'order_priority',
      label: 'Low',
      labelZh: '低',
      value: 'low',
      color: 'default',
      order: 1,
      status: 'active',
      remark: 'Standard backlog priority (72h SLA)',
    },
    {
      id: 'di-op-2',
      typeCode: 'order_priority',
      label: 'Normal',
      labelZh: '普通',
      value: 'normal',
      color: 'accent',
      order: 2,
      status: 'active',
      remark: 'Routine operational priority (24h SLA)',
    },
    {
      id: 'di-op-3',
      typeCode: 'order_priority',
      label: 'High',
      labelZh: '高',
      value: 'high',
      color: 'warning',
      order: 3,
      status: 'active',
      remark: 'Elevated customer-impacting issue (4h SLA)',
    },
    {
      id: 'di-op-4',
      typeCode: 'order_priority',
      label: 'Urgent',
      labelZh: '紧急',
      value: 'urgent',
      color: 'danger',
      order: 4,
      status: 'active',
      remark: 'Immediate incident response required (30m SLA)',
    },
  ];

  const uploads: UploadedFileRecord[] = [
    {
      id: 'file-001',
      originalName: 'brand-monochrome-mark.svg',
      mimeType: 'image/svg+xml',
      size: 412,
      url: '/api/v1/uploads/file-001',
      previewDataUrl: SEEDED_SVG_PREVIEW,
      uploadedBy: 'Alex Rivera',
      uploadedAt: now - 3 * dayMs,
    },
    {
      id: 'file-002',
      originalName: 'q4-security-audit-summary.pdf',
      mimeType: 'application/pdf',
      size: 248_320,
      url: '/api/v1/uploads/file-002',
      uploadedBy: 'Maya Lin',
      uploadedAt: now - dayMs,
    },
  ];

  return {
    users: demo ? users : [],
    roles,
    menus,
    departments: demo
      ? departments
      : [
          {
            id: 'dept-hq',
            parentId: null,
            name: 'Headquarters',
            code: 'HQ',
            leader: '',
            email: '',
            order: 1,
            status: 'active',
            createdAt: now,
          },
        ],
    dictTypes: demo ? dictTypes : [],
    dictItems: demo ? dictItems : [],
    uploads: demo ? uploads : [],
  };
}

function isPersistenceEnabled(): boolean {
  return process.env.DISABLE_FILE_PERSIST !== '1';
}

function isValidStoreData(raw: unknown): raw is StoreData {
  if (!raw || typeof raw !== 'object') return false;
  const candidate = raw as Partial<StoreData>;
  return (
    Array.isArray(candidate.users) &&
    candidate.users.length > 0 &&
    Array.isArray(candidate.roles) &&
    candidate.roles.length > 0 &&
    Array.isArray(candidate.menus) &&
    Array.isArray(candidate.departments) &&
    Array.isArray(candidate.dictTypes) &&
    Array.isArray(candidate.dictItems) &&
    Array.isArray(candidate.uploads)
  );
}

async function prepareStore(existing: StoreData): Promise<StoreData> {
  const empty = (Object.keys(EMPTY_STORE) as (keyof typeof EMPTY_STORE)[]).every(
    (key) => existing[key].length === 0,
  );
  const data = empty ? await createSeedData(isDemoMode()) : structuredClone(existing);

  if (!isDemoMode() && isProduction()) {
    for (const user of data.users) {
      if (
        user.status === 'active' &&
        SEED_USER_ID.test(user.id) &&
        (await verifyPassword(DEMO_PASSWORD, user.passwordHash))
      ) {
        user.status = 'disabled';
        user.updatedAt = Date.now();
      }
    }
  }

  const superRole = data.roles.find(
    (role) => role.code === 'super' && role.status === 'active',
  );
  if (!superRole) throw new Error('The active Super Admin role is required.');

  if (
    !data.users.some(
      (user) => user.status === 'active' && user.roleIds.includes(superRole.id),
    )
  ) {
    const input = bootstrapAdminSchema.safeParse({
      username: process.env.BOOTSTRAP_ADMIN_USERNAME ?? 'owner',
      email: process.env.BOOTSTRAP_ADMIN_EMAIL,
      password: process.env.BOOTSTRAP_ADMIN_PASSWORD,
    });
    const department = data.departments.find((entry) => entry.status === 'active');
    if (!input.success || !department) {
      throw new Error(
        'Set BOOTSTRAP_ADMIN_EMAIL and a BOOTSTRAP_ADMIN_PASSWORD of at least 16 characters to initialize an active Super Admin.',
      );
    }
    const { username, email, password } = input.data;
    const identifiers = [username.toLowerCase(), email.toLowerCase()];
    if (
      data.users.some(
        (user) =>
          identifiers.includes(user.username.toLowerCase()) ||
          identifiers.includes(user.email.toLowerCase()),
      )
    ) {
      throw new Error('The bootstrap administrator username and email must be unused.');
    }

    const now = Date.now();
    data.users.push({
      id: `usr-${randomUUID()}`,
      username,
      name: username,
      email: email.toLowerCase(),
      phone: '',
      passwordHash: await hashPassword(password),
      departmentId: department.id,
      roleIds: [superRole.id],
      status: 'active',
      remark: '',
      lastLoginAt: null,
      createdAt: now,
      updatedAt: now,
    });
  }
  return data;
}

async function writeStoreFile(filename: string, snapshot: StoreData): Promise<void> {
  const directory = path.dirname(filename);
  await mkdir(directory, { recursive: true, mode: 0o700 });
  const temporary = `${filename}.${randomUUID()}.tmp`;
  try {
    const file = await open(temporary, 'wx', 0o600);
    try {
      await file.writeFile(JSON.stringify(snapshot, null, 2), 'utf8');
      await file.sync();
    } finally {
      await file.close();
    }
    await rename(temporary, filename);
  } finally {
    await rm(temporary, { force: true });
  }
}

class Repository {
  private readonly requests = new AsyncLocalStorage<StoreRequest>();
  private localData: StoreData = structuredClone(EMPTY_STORE);
  private opening?: Promise<void>;
  private writing = Promise.resolve();
  private readonly snapshots: Partial<
    Record<'primary' | 'replica', { revision: string; data: StoreData }>
  > = {};

  private get storeFile(): string {
    return path.resolve(process.env.STORE_FILE || path.join('data', 'store.json'));
  }

  private get request(): StoreRequest {
    const request = this.requests.getStore();
    if (!request) throw new Error('A repository request is required.');
    return request;
  }

  private get data(): StoreData {
    return this.request.data;
  }

  getCurrentClient(): PoolClient | undefined {
    return this.request.client;
  }

  initialize(): Promise<void> {
    this.opening ??= this.open().catch((error: unknown) => {
      this.opening = undefined;
      throw error;
    });
    return this.opening;
  }

  private async open(): Promise<void> {
    validateServerConfig();
    if (isPostgresConfigured()) {
      await waitForDatabase();
      if (process.env.AUTO_MIGRATE !== '0') await runMigrations();
      await inTransaction(false, async (client) => {
        await client.query(
          "SELECT pg_advisory_xact_lock(hashtext('agent-admin-kit:store'))",
        );
        const before = await loadStoreFromPostgres(client);
        const after = await prepareStore(before);
        await saveStoreChanges(client, before, after);
      });
      return;
    }

    let before: StoreData = structuredClone(EMPTY_STORE);
    if (isPersistenceEnabled()) {
      let content: string | undefined;
      try {
        content = await readFile(this.storeFile, 'utf8');
      } catch (error) {
        if (!(error instanceof Error && 'code' in error && error.code === 'ENOENT'))
          throw error;
      }
      if (content !== undefined) {
        const parsed: unknown = JSON.parse(content);
        if (!isValidStoreData(parsed))
          throw new Error('Invalid store file. Restore it from a backup.');
        before = parsed;
      }
    }
    const after = await prepareStore(before);
    if (isPersistenceEnabled() && !isDeepStrictEqual(before, after)) {
      await writeStoreFile(this.storeFile, after);
    }
    this.localData = after;
  }

  private async postgresReadSnapshot(
    client: PoolClient,
    source: 'primary' | 'replica' = 'primary',
  ): Promise<StoreData> {
    const { rows } = await client.query<{ revision: string }>(
      'SELECT revision FROM app_store_revision WHERE singleton',
    );
    const revision = rows[0]?.revision;
    if (revision === undefined)
      throw new Error('PostgreSQL store revision is missing.');

    const previous = this.snapshots[source];
    if (previous?.revision === revision) return previous.data;
    const data = await loadStoreFromPostgres(client);
    this.snapshots[source] = { revision, data };
    return data;
  }

  async withRequest(write: boolean, run: () => Promise<boolean>): Promise<void> {
    await this.initialize();
    if (isPostgresConfigured()) {
      await inTransaction(!write, async (client) => {
        // Other API instances must validate writes against the latest committed state.
        if (write)
          await client.query(
            "SELECT pg_advisory_xact_lock(hashtext('agent-admin-kit:store'))",
          );
        const before = write
          ? await loadStoreFromPostgres(client)
          : await this.postgresReadSnapshot(client);
        const data = write ? structuredClone(before) : before;
        const request = {
          data,
          client,
          pendingUploads: new Map<string, Buffer>(),
          changed: false,
          readOnly: !write,
        };

        const success = await this.requests.run(request, run);
        if (!success) throw requestRejected;
        if (request.changed) await saveStoreChanges(client, before, data);
        for (const [id, content] of request.pendingUploads) {
          await client.query(
            'INSERT INTO upload_contents (upload_id, content) VALUES ($1, $2)',
            [id, content],
          );
        }
      }).catch((error: unknown) => {
        if (error !== requestRejected) throw error;
      });
      return;
    }

    const runLocal = async () => {
      const data = write ? structuredClone(this.localData) : this.localData;
      const request = {
        data,
        pendingUploads: new Map<string, Buffer>(),
        changed: false,
        readOnly: !write,
      };
      const success = await this.requests.run(request, run);
      if (success && request.changed) {
        if (isPersistenceEnabled()) await writeStoreFile(this.storeFile, data);
        this.localData = data;
      }
    };
    if (!write) return runLocal();
    const pending = this.writing.then(runLocal);
    this.writing = pending.catch(() => {});
    return pending;
  }

  // Only call after the route checks the current principal and grants on the primary.
  async readBusiness<T>(
    consistency: string | undefined,
    read: () => T | Promise<T>,
  ): Promise<T> {
    const scope = this.request;
    const pool = scope.readOnly && consistency !== 'primary' ? getReadPool() : null;
    if (!scope.client || !pool) return read();

    const result = await inTransaction(
      true,
      async (client) =>
        this.requests.run({ ...scope, client }, async () => ({ value: await read() })),
      pool,
    ).catch((error: unknown) => {
      console.warn('[agent-admin-api] Read replica unavailable, using primary', {
        code: error instanceof Error && 'code' in error ? error.code : undefined,
      });
      return undefined;
    });
    return result ? result.value : read();
  }

  async readBusinessSnapshot<T>(
    consistency: string | undefined,
    read: () => T,
  ): Promise<T> {
    const primary = this.request.client;
    return this.readBusiness(consistency, async () => {
      const scope = this.request;
      if (!scope.client || scope.client === primary) return read();
      const data = await this.postgresReadSnapshot(scope.client, 'replica');
      return this.requests.run({ ...scope, data }, read);
    });
  }

  getLocalCrudRecords(resource: string): readonly CrudRecord[] {
    const records = this.data.generatedResources;
    return records && Object.hasOwn(records, resource) ? (records[resource] ?? []) : [];
  }

  setLocalCrudRecords(resource: string, records: CrudRecord[]): void {
    (this.data.generatedResources ??= {})[resource] = records;
    this.markChanged();
  }

  async appendAuditEntry(entry: AuditEntry): Promise<void> {
    const { client } = this.request;
    if (client) {
      await insertAudit(client, entry);
      return;
    }
    (this.data.auditEntries ??= []).push(entry);
    this.markChanged();
  }

  async appendFailedAuditEntry(entry: AuditEntry): Promise<void> {
    if (isPostgresConfigured()) {
      await inTransaction(false, (client) => insertAudit(client, entry));
      return;
    }
    await this.withRequest(true, async () => {
      await this.appendAuditEntry(entry);
      return true;
    });
  }

  listAuditEntries(query: AuditQuery): Promise<PageResult<AuditEntry>> {
    return listAudit(this.request.client, this.data.auditEntries ?? [], query);
  }

  private markChanged(): void {
    this.request.changed = true;
  }

  async createSession(session: AuthSession): Promise<void> {
    const { client } = this.request;
    const now = Date.now();
    if (client) {
      await client.query('DELETE FROM auth_sessions WHERE expires_at <= $1', [now]);
      await client.query(
        'INSERT INTO auth_sessions (id, user_id, expires_at) VALUES ($1, $2, $3)',
        [session.id, session.userId, session.expiresAt],
      );
      return;
    }
    this.data.sessions = (this.data.sessions ?? []).filter(
      (existing) => existing.expiresAt > now,
    );
    this.data.sessions.push(session);
    this.markChanged();
  }

  async hasSession(id: string, userId: string): Promise<boolean> {
    const { client } = this.request;
    const now = Date.now();
    if (client) {
      const result = await client.query(
        'SELECT 1 FROM auth_sessions WHERE id = $1 AND user_id = $2 AND expires_at > $3',
        [id, userId, now],
      );
      return result.rowCount === 1;
    }
    return (
      this.data.sessions?.some(
        (session) =>
          session.id === id && session.userId === userId && session.expiresAt > now,
      ) ?? false
    );
  }

  async revokeSession(id: string, userId: string): Promise<void> {
    const { client } = this.request;
    if (client) {
      await client.query('DELETE FROM auth_sessions WHERE id = $1 AND user_id = $2', [
        id,
        userId,
      ]);
      return;
    }
    if (
      !this.data.sessions?.some(
        (session) => session.id === id && session.userId === userId,
      )
    )
      return;
    this.data.sessions = this.data.sessions.filter(
      (session) => session.id !== id || session.userId !== userId,
    );
    this.markChanged();
  }

  async revokeUserSessions(userId: string): Promise<void> {
    const { client } = this.request;
    if (client) {
      await client.query('DELETE FROM auth_sessions WHERE user_id = $1', [userId]);
      return;
    }
    if (!this.data.sessions?.some((session) => session.userId === userId)) return;
    this.data.sessions = this.data.sessions.filter(
      (session) => session.userId !== userId,
    );
    this.markChanged();
  }

  // ---- Raw accessors (for Casbin hydration) ----

  getRawUsers(): readonly StoredUser[] {
    return this.data.users;
  }

  getRawRoles(): readonly StoredRole[] {
    return this.data.roles;
  }

  // ---- Auth helpers ----

  findUserByLogin(identifier: string): StoredUser | undefined {
    const normalized = identifier.trim().toLowerCase();
    return this.data.users.find(
      (user) =>
        user.username.toLowerCase() === normalized ||
        user.email.toLowerCase() === normalized,
    );
  }

  getUserRecordById(id: string): StoredUser | undefined {
    return this.data.users.find((user) => user.id === id);
  }

  touchUserLogin(id: string): StoredUser | undefined {
    const user = this.data.users.find((u) => u.id === id);
    if (!user) return undefined;
    user.lastLoginAt = Date.now();
    this.markChanged();
    return user;
  }

  toAuthUserProfile(user: StoredUser, permissions: PermissionCode[]): AuthUserProfile {
    const dept = this.data.departments.find((d) => d.id === user.departmentId);
    const assignedRoles = this.data.roles.filter(
      (role) => role.status === 'active' && user.roleIds.includes(role.id),
    );
    return {
      id: user.id,
      username: user.username,
      name: user.name,
      email: user.email,
      departmentId: user.departmentId,
      departmentName: dept?.name ?? 'Unassigned',
      roles: assignedRoles.map((r) => r.code),
      roleNames: assignedRoles.map((r) => r.name),
      permissions,
    };
  }

  // ---- Users CRUD ----

  private toSystemUser(user: StoredUser): SystemUser {
    const dept = this.data.departments.find((d) => d.id === user.departmentId);
    const roleMap = new Map(this.data.roles.map((r) => [r.id, r]));
    const matchedRoles = user.roleIds
      .map((id) => roleMap.get(id))
      .filter((r): r is StoredRole => r !== undefined);

    return {
      id: user.id,
      username: user.username,
      name: user.name,
      email: user.email,
      phone: user.phone,
      departmentId: user.departmentId,
      departmentName: dept?.name ?? 'Unassigned',
      roleIds: [...user.roleIds],
      roleCodes: matchedRoles.map((r) => r.code),
      roleNames: matchedRoles.map((r) => r.name),
      status: user.status,
      remark: user.remark,
      lastLoginAt: user.lastLoginAt,
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };
  }

  private getDepartmentSubtreeIds(rootId: string): Set<string> {
    const result = new Set<string>([rootId]);
    let added = true;
    while (added) {
      added = false;
      for (const dept of this.data.departments) {
        if (dept.parentId && result.has(dept.parentId) && !result.has(dept.id)) {
          result.add(dept.id);
          added = true;
        }
      }
    }
    return result;
  }

  listUsers(filter: ListUsersFilter): PageResult<SystemUser> {
    const keyword = filter.keyword?.trim().toLowerCase();
    const deptIds = filter.departmentId
      ? this.getDepartmentSubtreeIds(filter.departmentId)
      : null;

    let items = this.data.users.map((u) => this.toSystemUser(u));

    if (keyword) {
      items = items.filter(
        (u) =>
          u.username.toLowerCase().includes(keyword) ||
          u.name.toLowerCase().includes(keyword) ||
          u.email.toLowerCase().includes(keyword) ||
          u.phone.toLowerCase().includes(keyword) ||
          u.departmentName.toLowerCase().includes(keyword),
      );
    }

    if (filter.status) {
      items = items.filter((u) => u.status === filter.status);
    }

    if (deptIds) {
      items = items.filter((u) => deptIds.has(u.departmentId));
    }

    if (filter.roleId) {
      const targetRoleId = filter.roleId;
      items = items.filter(
        (u) => u.roleIds.includes(targetRoleId) || u.roleCodes.includes(targetRoleId),
      );
    }

    if (filter.sortBy) {
      const dir = filter.sortOrder === 'desc' ? -1 : 1;
      const sortBy = filter.sortBy;
      items.sort((a, b) => {
        switch (sortBy) {
          case 'name':
            return a.name.localeCompare(b.name) * dir;
          case 'username':
            return a.username.localeCompare(b.username) * dir;
          case 'email':
            return a.email.localeCompare(b.email) * dir;
          case 'status':
            return a.status.localeCompare(b.status) * dir;
          case 'lastLoginAt':
            return ((a.lastLoginAt ?? 0) - (b.lastLoginAt ?? 0)) * dir;
          case 'updatedAt':
            return (a.updatedAt - b.updatedAt) * dir;
          case 'createdAt':
          default:
            return (a.createdAt - b.createdAt) * dir;
        }
      });
    }

    const total = items.length;
    const totalPages = Math.max(1, Math.ceil(total / filter.pageSize));
    const page = Math.min(Math.max(1, filter.page), totalPages);
    const start = (page - 1) * filter.pageSize;
    const pagedItems = items.slice(start, start + filter.pageSize);

    return {
      items: pagedItems,
      page,
      pageSize: filter.pageSize,
      total,
      totalPages,
    };
  }

  getUserById(id: string): SystemUser | undefined {
    const user = this.data.users.find((u) => u.id === id);
    return user ? this.toSystemUser(user) : undefined;
  }

  hasUsername(username: string, excludeId?: string): boolean {
    const normalized = username.trim().toLowerCase();
    return this.data.users.some(
      (u) =>
        u.id !== excludeId &&
        (u.username.toLowerCase() === normalized ||
          u.email.toLowerCase() === normalized),
    );
  }

  hasEmail(email: string, excludeId?: string): boolean {
    const normalized = email.trim().toLowerCase();
    return this.data.users.some(
      (u) =>
        u.id !== excludeId &&
        (u.email.toLowerCase() === normalized ||
          u.username.toLowerCase() === normalized),
    );
  }

  countActiveSuperAdmins(excludeUserId?: string): number {
    const superRole = this.data.roles.find((r) => r.code === 'super');
    if (!superRole) return 0;
    return this.data.users.filter(
      (u) =>
        u.id !== excludeUserId &&
        u.status === 'active' &&
        u.roleIds.includes(superRole.id),
    ).length;
  }

  isUserSuperAdmin(userId: string): boolean {
    const superRole = this.data.roles.find((r) => r.code === 'super');
    if (!superRole) return false;
    const user = this.data.users.find((u) => u.id === userId);
    return Boolean(user && user.roleIds.includes(superRole.id));
  }

  async createUser(input: CreateUserInput): Promise<SystemUser> {
    const now = Date.now();
    const record: StoredUser = {
      id: `usr-${randomUUID()}`,
      username: input.username.trim(),
      name: input.name.trim(),
      email: input.email.trim().toLowerCase(),
      phone: input.phone.trim(),
      passwordHash: await hashPassword(input.password),
      departmentId: input.departmentId,
      roleIds: [...new Set(input.roleIds)],
      status: input.status,
      remark: input.remark.trim(),
      lastLoginAt: null,
      createdAt: now,
      updatedAt: now,
    };
    this.data.users.push(record);
    this.markChanged();
    return this.toSystemUser(record);
  }

  async updateUser(
    id: string,
    input: UpdateUserInput,
  ): Promise<SystemUser | undefined> {
    const user = this.data.users.find((u) => u.id === id);
    if (!user) return undefined;

    if (input.name !== undefined) user.name = input.name.trim();
    if (input.email !== undefined) user.email = input.email.trim().toLowerCase();
    if (input.phone !== undefined) user.phone = input.phone.trim();
    if (input.departmentId !== undefined) user.departmentId = input.departmentId;
    if (input.roleIds !== undefined) user.roleIds = [...new Set(input.roleIds)];
    if (input.status !== undefined) user.status = input.status;
    if (input.remark !== undefined) user.remark = input.remark.trim();
    if (input.password !== undefined && input.password.length > 0) {
      user.passwordHash = await hashPassword(input.password);
    }
    user.updatedAt = Date.now();
    this.markChanged();
    return this.toSystemUser(user);
  }

  updateUserStatus(id: string, status: EntityStatus): SystemUser | undefined {
    const user = this.data.users.find((u) => u.id === id);
    if (!user) return undefined;
    user.status = status;
    user.updatedAt = Date.now();
    this.markChanged();
    return this.toSystemUser(user);
  }

  deleteUser(id: string): boolean {
    const idx = this.data.users.findIndex((u) => u.id === id);
    if (idx === -1) return false;
    this.data.users.splice(idx, 1);
    this.markChanged();
    return true;
  }

  // ---- Roles CRUD ----

  private toSystemRole(role: StoredRole): SystemRole {
    const userCount = this.data.users.filter((u) => u.roleIds.includes(role.id)).length;
    return {
      id: role.id,
      code: role.code,
      name: role.name,
      description: role.description,
      status: role.status,
      builtIn: role.builtIn,
      userCount,
      permissions: [...role.permissions],
      createdAt: role.createdAt,
      updatedAt: role.updatedAt,
    };
  }

  listRoles(filter?: { keyword?: string; status?: EntityStatus }): SystemRole[] {
    const keyword = filter?.keyword?.trim().toLowerCase();
    let roles = this.data.roles.map((r) => this.toSystemRole(r));
    if (keyword) {
      roles = roles.filter(
        (r) =>
          r.name.toLowerCase().includes(keyword) ||
          r.code.toLowerCase().includes(keyword) ||
          r.description.toLowerCase().includes(keyword),
      );
    }
    if (filter?.status) {
      roles = roles.filter((r) => r.status === filter.status);
    }
    return roles;
  }

  getRoleById(id: string): SystemRole | undefined {
    const role = this.data.roles.find((r) => r.id === id);
    return role ? this.toSystemRole(role) : undefined;
  }

  hasRoleCode(code: string, excludeId?: string): boolean {
    const normalized = code.trim().toLowerCase();
    return this.data.roles.some(
      (r) => r.id !== excludeId && r.code.toLowerCase() === normalized,
    );
  }

  hasAllRoleIds(roleIds: string[]): boolean {
    const existing = new Set(this.data.roles.map((r) => r.id));
    return roleIds.every((id) => existing.has(id));
  }

  createRole(input: CreateRoleInput): SystemRole {
    const now = Date.now();
    const record: StoredRole = {
      id: `role-${randomUUID()}`,
      code: input.code.trim().toLowerCase(),
      name: input.name.trim(),
      description: input.description.trim(),
      status: input.status,
      builtIn: false,
      permissions: [...new Set(input.permissions)],
      createdAt: now,
      updatedAt: now,
    };
    this.data.roles.push(record);
    this.markChanged();
    return this.toSystemRole(record);
  }

  updateRole(id: string, input: UpdateRoleInput): SystemRole | undefined {
    const role = this.data.roles.find((r) => r.id === id);
    if (!role) return undefined;

    if (input.name !== undefined) role.name = input.name.trim();
    if (input.description !== undefined) role.description = input.description.trim();
    if (input.status !== undefined) role.status = input.status;
    if (input.permissions !== undefined) {
      role.permissions = [...new Set(input.permissions)];
    }
    role.updatedAt = Date.now();
    this.markChanged();
    return this.toSystemRole(role);
  }

  updateRolePolicies(id: string, permissions: string[]): SystemRole | undefined {
    const role = this.data.roles.find((r) => r.id === id);
    if (!role) return undefined;
    role.permissions = [...new Set(permissions)];
    role.updatedAt = Date.now();
    this.markChanged();
    return this.toSystemRole(role);
  }

  deleteRole(id: string): boolean {
    const idx = this.data.roles.findIndex((r) => r.id === id);
    if (idx === -1) return false;
    this.data.roles.splice(idx, 1);
    for (const user of this.data.users) {
      if (user.roleIds.includes(id)) {
        user.roleIds = user.roleIds.filter((rid) => rid !== id);
        user.updatedAt = Date.now();
      }
    }
    this.markChanged();
    return true;
  }

  // ---- Menus CRUD ----

  private buildMenuTree(items: StoredMenu[]): MenuNode[] {
    const nodeMap = new Map<string, MenuNode>();
    for (const item of items) {
      nodeMap.set(item.id, { ...item, children: [] });
    }
    const roots: MenuNode[] = [];
    for (const item of items) {
      const node = nodeMap.get(item.id);
      if (!node) continue;
      if (item.parentId && nodeMap.has(item.parentId)) {
        nodeMap.get(item.parentId)!.children!.push(node);
      } else {
        roots.push(node);
      }
    }
    const sortNodes = (nodes: MenuNode[]): MenuNode[] => {
      nodes.sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
      for (const node of nodes) {
        if (node.children && node.children.length > 0) {
          sortNodes(node.children);
        } else {
          delete node.children;
        }
      }
      return nodes;
    };
    return sortNodes(roots);
  }

  listMenus(filter?: {
    keyword?: string;
    status?: EntityStatus;
    tree?: boolean;
  }): MenuNode[] {
    const keyword = filter?.keyword?.trim().toLowerCase();
    let items = [...this.data.menus];

    if (filter?.status) {
      items = items.filter((m) => m.status === filter.status);
    }

    if (keyword) {
      const matchedIds = new Set(
        items
          .filter(
            (m) =>
              m.title.toLowerCase().includes(keyword) ||
              m.titleZh.toLowerCase().includes(keyword) ||
              m.path.toLowerCase().includes(keyword) ||
              (m.permission ?? '').toLowerCase().includes(keyword),
          )
          .map((m) => m.id),
      );
      if (filter?.tree) {
        const byId = new Map(items.map((m) => [m.id, m]));
        for (const id of [...matchedIds]) {
          let current = byId.get(id);
          while (current?.parentId) {
            matchedIds.add(current.parentId);
            current = byId.get(current.parentId);
          }
        }
      }
      items = items.filter((m) => matchedIds.has(m.id));
    }

    if (filter?.tree) {
      return this.buildMenuTree(items);
    }

    return items
      .map((m) => ({ ...m }))
      .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title));
  }

  getMenuById(id: string): MenuNode | undefined {
    const found = this.data.menus.find((m) => m.id === id);
    return found ? { ...found } : undefined;
  }

  hasMenuChildren(id: string): boolean {
    return this.data.menus.some((m) => m.parentId === id);
  }

  isMenuDescendant(ancestorId: string, candidateId: string): boolean {
    if (ancestorId === candidateId) return true;
    const byId = new Map(this.data.menus.map((m) => [m.id, m]));
    let current = byId.get(candidateId);
    while (current?.parentId) {
      if (current.parentId === ancestorId) return true;
      current = byId.get(current.parentId);
    }
    return false;
  }

  createMenu(input: CreateMenuInput): MenuNode {
    const record: StoredMenu = {
      id: `menu-${randomUUID()}`,
      parentId: input.parentId,
      type: input.type,
      title: input.title.trim(),
      titleZh: input.titleZh.trim(),
      path: input.path.trim(),
      viewId: input.viewId,
      permission: input.permission,
      icon: input.icon,
      order: input.order,
      status: input.status,
      visible: input.visible,
    };
    this.data.menus.push(record);
    this.markChanged();
    return { ...record };
  }

  updateMenu(id: string, input: UpdateMenuInput): MenuNode | undefined {
    const menu = this.data.menus.find((m) => m.id === id);
    if (!menu) return undefined;

    if (input.parentId !== undefined) menu.parentId = input.parentId;
    if (input.type !== undefined) menu.type = input.type;
    if (input.title !== undefined) menu.title = input.title.trim();
    if (input.titleZh !== undefined) menu.titleZh = input.titleZh.trim();
    if (input.path !== undefined) menu.path = input.path.trim();
    if (input.viewId !== undefined) menu.viewId = input.viewId;
    if (input.permission !== undefined) menu.permission = input.permission;
    if (input.icon !== undefined) menu.icon = input.icon;
    if (input.order !== undefined) menu.order = input.order;
    if (input.status !== undefined) menu.status = input.status;
    if (input.visible !== undefined) menu.visible = input.visible;

    this.markChanged();
    return { ...menu };
  }

  deleteMenu(id: string): boolean {
    const idx = this.data.menus.findIndex((m) => m.id === id);
    if (idx === -1) return false;
    this.data.menus.splice(idx, 1);
    this.markChanged();
    return true;
  }

  // ---- Departments CRUD ----

  private toDepartmentNode(dept: StoredDepartment): DepartmentNode {
    const memberCount = this.data.users.filter(
      (u) => u.departmentId === dept.id,
    ).length;
    return {
      ...dept,
      memberCount,
    };
  }

  private buildDepartmentTree(items: DepartmentNode[]): DepartmentNode[] {
    const nodeMap = new Map<string, DepartmentNode>();
    for (const item of items) {
      nodeMap.set(item.id, { ...item, children: [] });
    }
    const roots: DepartmentNode[] = [];
    for (const item of items) {
      const node = nodeMap.get(item.id);
      if (!node) continue;
      if (item.parentId && nodeMap.has(item.parentId)) {
        nodeMap.get(item.parentId)!.children!.push(node);
      } else {
        roots.push(node);
      }
    }
    const sortNodes = (nodes: DepartmentNode[]): DepartmentNode[] => {
      nodes.sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
      for (const node of nodes) {
        if (node.children && node.children.length > 0) {
          sortNodes(node.children);
        } else {
          delete node.children;
        }
      }
      return nodes;
    };
    return sortNodes(roots);
  }

  listDepartments(filter?: {
    keyword?: string;
    status?: EntityStatus;
    tree?: boolean;
  }): DepartmentNode[] {
    const keyword = filter?.keyword?.trim().toLowerCase();
    let items = this.data.departments.map((d) => this.toDepartmentNode(d));

    if (filter?.status) {
      items = items.filter((d) => d.status === filter.status);
    }

    if (keyword) {
      const matchedIds = new Set(
        items
          .filter(
            (d) =>
              d.name.toLowerCase().includes(keyword) ||
              d.code.toLowerCase().includes(keyword) ||
              d.leader.toLowerCase().includes(keyword),
          )
          .map((d) => d.id),
      );
      if (filter?.tree) {
        const byId = new Map(items.map((d) => [d.id, d]));
        for (const id of [...matchedIds]) {
          let current = byId.get(id);
          while (current?.parentId) {
            matchedIds.add(current.parentId);
            current = byId.get(current.parentId);
          }
        }
      }
      items = items.filter((d) => matchedIds.has(d.id));
    }

    if (filter?.tree) {
      return this.buildDepartmentTree(items);
    }

    return items.sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
  }

  getDepartmentById(id: string): DepartmentNode | undefined {
    const dept = this.data.departments.find((d) => d.id === id);
    return dept ? this.toDepartmentNode(dept) : undefined;
  }

  hasDepartmentCode(code: string, excludeId?: string): boolean {
    const normalized = code.trim().toLowerCase();
    return this.data.departments.some(
      (d) => d.id !== excludeId && d.code.toLowerCase() === normalized,
    );
  }

  hasDepartmentChildren(id: string): boolean {
    return this.data.departments.some((d) => d.parentId === id);
  }

  hasDepartmentMembers(id: string): boolean {
    return this.data.users.some((u) => u.departmentId === id);
  }

  isDepartmentDescendant(ancestorId: string, candidateId: string): boolean {
    if (ancestorId === candidateId) return true;
    const byId = new Map(this.data.departments.map((d) => [d.id, d]));
    let current = byId.get(candidateId);
    while (current?.parentId) {
      if (current.parentId === ancestorId) return true;
      current = byId.get(current.parentId);
    }
    return false;
  }

  createDepartment(input: CreateDepartmentInput): DepartmentNode {
    const record: StoredDepartment = {
      id: `dept-${randomUUID()}`,
      parentId: input.parentId,
      name: input.name.trim(),
      code: input.code.trim().toUpperCase(),
      leader: input.leader.trim(),
      email: input.email.trim(),
      order: input.order,
      status: input.status,
      createdAt: Date.now(),
    };
    this.data.departments.push(record);
    this.markChanged();
    return this.toDepartmentNode(record);
  }

  updateDepartment(
    id: string,
    input: UpdateDepartmentInput,
  ): DepartmentNode | undefined {
    const dept = this.data.departments.find((d) => d.id === id);
    if (!dept) return undefined;

    if (input.parentId !== undefined) dept.parentId = input.parentId;
    if (input.name !== undefined) dept.name = input.name.trim();
    if (input.code !== undefined) dept.code = input.code.trim().toUpperCase();
    if (input.leader !== undefined) dept.leader = input.leader.trim();
    if (input.email !== undefined) dept.email = input.email.trim();
    if (input.order !== undefined) dept.order = input.order;
    if (input.status !== undefined) dept.status = input.status;

    this.markChanged();
    return this.toDepartmentNode(dept);
  }

  deleteDepartment(id: string): boolean {
    const idx = this.data.departments.findIndex((d) => d.id === id);
    if (idx === -1) return false;
    this.data.departments.splice(idx, 1);
    this.markChanged();
    return true;
  }

  // ---- Dictionaries CRUD ----

  private toDictType(type: StoredDictType): DictType {
    const itemCount = this.data.dictItems.filter(
      (i) => i.typeCode === type.code,
    ).length;
    return {
      ...type,
      itemCount,
    };
  }

  listDictTypes(filter?: { keyword?: string; status?: EntityStatus }): DictType[] {
    const keyword = filter?.keyword?.trim().toLowerCase();
    let types = this.data.dictTypes.map((t) => this.toDictType(t));
    if (keyword) {
      types = types.filter(
        (t) =>
          t.code.toLowerCase().includes(keyword) ||
          t.name.toLowerCase().includes(keyword) ||
          t.nameZh.toLowerCase().includes(keyword),
      );
    }
    if (filter?.status) {
      types = types.filter((t) => t.status === filter.status);
    }
    return types;
  }

  getDictTypeById(id: string): DictType | undefined {
    const found = this.data.dictTypes.find((t) => t.id === id);
    return found ? this.toDictType(found) : undefined;
  }

  getDictTypeByCode(code: string): DictType | undefined {
    const found = this.data.dictTypes.find((t) => t.code === code);
    return found ? this.toDictType(found) : undefined;
  }

  hasDictTypeCode(code: string, excludeId?: string): boolean {
    const normalized = code.trim().toLowerCase();
    return this.data.dictTypes.some(
      (t) => t.id !== excludeId && t.code.toLowerCase() === normalized,
    );
  }

  createDictType(input: CreateDictTypeInput): DictType {
    const record: StoredDictType = {
      id: `dict-${randomUUID()}`,
      code: input.code.trim().toLowerCase(),
      name: input.name.trim(),
      nameZh: input.nameZh.trim(),
      status: input.status,
      remark: input.remark.trim(),
      createdAt: Date.now(),
    };
    this.data.dictTypes.push(record);
    this.markChanged();
    return this.toDictType(record);
  }

  updateDictType(id: string, input: UpdateDictTypeInput): DictType | undefined {
    const record = this.data.dictTypes.find((t) => t.id === id);
    if (!record) return undefined;

    if (input.name !== undefined) record.name = input.name.trim();
    if (input.nameZh !== undefined) record.nameZh = input.nameZh.trim();
    if (input.status !== undefined) record.status = input.status;
    if (input.remark !== undefined) record.remark = input.remark.trim();

    this.markChanged();
    return this.toDictType(record);
  }

  deleteDictType(id: string): boolean {
    const idx = this.data.dictTypes.findIndex((t) => t.id === id);
    if (idx === -1) return false;
    const [removed] = this.data.dictTypes.splice(idx, 1);
    if (removed) {
      this.data.dictItems = this.data.dictItems.filter(
        (item) => item.typeCode !== removed.code,
      );
    }
    this.markChanged();
    return true;
  }

  listDictItems(typeCode: string): DictItem[] {
    return this.data.dictItems
      .filter((item) => item.typeCode === typeCode)
      .map((item) => ({ ...item }))
      .sort((a, b) => a.order - b.order || a.label.localeCompare(b.label));
  }

  getDictItemById(typeCode: string, itemId: string): DictItem | undefined {
    const found = this.data.dictItems.find(
      (item) => item.typeCode === typeCode && item.id === itemId,
    );
    return found ? { ...found } : undefined;
  }

  hasDictItemValue(typeCode: string, value: string, excludeId?: string): boolean {
    const normalized = value.trim().toLowerCase();
    return this.data.dictItems.some(
      (item) =>
        item.typeCode === typeCode &&
        item.id !== excludeId &&
        item.value.toLowerCase() === normalized,
    );
  }

  createDictItem(typeCode: string, input: CreateDictItemInput): DictItem {
    const record: DictItem = {
      id: `di-${randomUUID()}`,
      typeCode,
      label: input.label.trim(),
      labelZh: input.labelZh.trim(),
      value: input.value.trim(),
      color: input.color,
      order: input.order,
      status: input.status,
      remark: input.remark.trim(),
    };
    this.data.dictItems.push(record);
    this.markChanged();
    return { ...record };
  }

  updateDictItem(
    typeCode: string,
    itemId: string,
    input: UpdateDictItemInput,
  ): DictItem | undefined {
    const item = this.data.dictItems.find(
      (i) => i.typeCode === typeCode && i.id === itemId,
    );
    if (!item) return undefined;

    if (input.label !== undefined) item.label = input.label.trim();
    if (input.labelZh !== undefined) item.labelZh = input.labelZh.trim();
    if (input.value !== undefined) item.value = input.value.trim();
    if (input.color !== undefined) item.color = input.color;
    if (input.order !== undefined) item.order = input.order;
    if (input.status !== undefined) item.status = input.status;
    if (input.remark !== undefined) item.remark = input.remark.trim();

    this.markChanged();
    return { ...item };
  }

  deleteDictItem(typeCode: string, itemId: string): boolean {
    const idx = this.data.dictItems.findIndex(
      (i) => i.typeCode === typeCode && i.id === itemId,
    );
    if (idx === -1) return false;
    this.data.dictItems.splice(idx, 1);
    this.markChanged();
    return true;
  }

  // ---- Uploads CRUD ----

  listUploads(): UploadedFileRecord[] {
    return [...this.data.uploads]
      .sort((a, b) => b.uploadedAt - a.uploadedAt)
      .map((item) => ({ ...item }));
  }

  getUploadById(id: string): UploadedFileRecord | undefined {
    const found = this.data.uploads.find((item) => item.id === id);
    return found ? { ...found } : undefined;
  }

  createUpload(
    input: Omit<UploadedFileRecord, 'id' | 'url' | 'uploadedAt'>,
    content: Buffer,
  ): UploadedFileRecord {
    const id = `file-${randomUUID()}`;
    const record: UploadedFileRecord = {
      id,
      originalName: input.originalName,
      mimeType: input.mimeType,
      size: input.size,
      url: `/api/v1/uploads/${id}/content`,
      previewDataUrl: input.previewDataUrl,
      uploadedBy: input.uploadedBy,
      uploadedAt: Date.now(),
    };
    if (this.request.client) {
      this.request.pendingUploads.set(id, content);
    } else {
      (this.data.uploadContents ??= {})[id] = content.toString('base64');
    }
    this.data.uploads.unshift(record);
    this.markChanged();
    return { ...record };
  }

  async getUploadContent(id: string): Promise<Buffer | undefined> {
    const { client } = this.request;
    if (client) {
      const result = await client.query<{ content: Buffer }>(
        'SELECT content FROM upload_contents WHERE upload_id = $1',
        [id],
      );
      return result.rows[0]?.content;
    }
    const content = this.data.uploadContents?.[id];
    return content === undefined ? undefined : Buffer.from(content, 'base64');
  }

  deleteUpload(id: string): boolean {
    const idx = this.data.uploads.findIndex((item) => item.id === id);
    if (idx === -1) return false;
    this.data.uploads.splice(idx, 1);
    if (this.data.uploadContents) delete this.data.uploadContents[id];
    this.markChanged();
    return true;
  }
}

export const repository = new Repository();
