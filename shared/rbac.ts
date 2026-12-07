import { z } from 'zod';
import { firstQueryValue, pageQuerySchema } from './api';
import { PERMISSION_CODES } from './auth';

export type EntityStatus = 'active' | 'disabled';
export type MenuType = 'directory' | 'menu' | 'button';

const emptyToUndefined = (value: unknown) =>
  typeof value === 'string' && value.trim() === '' ? undefined : value;

const optionalEpochMsSchema = z.preprocess(
  (value) => emptyToUndefined(firstQueryValue(value)),
  z.coerce.number().int().nonnegative().optional(),
);

export const listUsersQuerySchema = pageQuerySchema
  .extend({
    status: z.preprocess(emptyToUndefined, z.enum(['active', 'disabled']).optional()),
    departmentId: z.preprocess(emptyToUndefined, z.string().trim().max(64).optional()),
    roleId: z.preprocess(emptyToUndefined, z.string().trim().max(64).optional()),
    createdFrom: optionalEpochMsSchema,
    createdTo: optionalEpochMsSchema,
  })
  .refine(
    (value) =>
      value.createdFrom === undefined ||
      value.createdTo === undefined ||
      value.createdFrom <= value.createdTo,
    {
      message: 'createdFrom must be less than or equal to createdTo',
      path: ['createdTo'],
    },
  );

export const entityListQuerySchema = z.object({
  keyword: z.preprocess(
    (value) => emptyToUndefined(firstQueryValue(value)),
    z.string().trim().optional(),
  ),
  status: z.preprocess(
    firstQueryValue,
    z
      .string()
      .trim()
      .pipe(z.enum(['active', 'disabled']))
      .optional()
      .catch(undefined),
  ),
});

export const treeListQuerySchema = entityListQuerySchema.extend({
  tree: z.preprocess(
    firstQueryValue,
    z
      .string()
      .optional()
      .transform((value) => value === '1' || value === 'true'),
  ),
});

export const listRolesQuerySchema = entityListQuerySchema;
export type EntityListQuery = z.infer<typeof entityListQuerySchema>;
export type TreeListQuery = z.infer<typeof treeListQuerySchema>;
export type ListRolesQuery = z.infer<typeof listRolesQuerySchema>;

export interface SystemUser {
  id: string;
  username: string;
  name: string;
  email: string;
  phone: string;
  departmentId: string;
  departmentName: string;
  roleIds: string[];
  roleCodes: string[];
  roleNames: string[];
  status: EntityStatus;
  remark: string;
  lastLoginAt: number | null;
  createdAt: number;
  updatedAt: number;
}

export const createUserSchema = z.object({
  username: z.string().trim().min(2, 'Username must be at least 2 characters').max(40),
  name: z.string().trim().min(1, 'Display name is required').max(60),
  email: z.string().trim().email('Valid email address is required'),
  phone: z.string().trim().max(30).default(''),
  password: z
    .string()
    .trim()
    .min(12, 'Password must be at least 12 characters')
    .max(128),
  departmentId: z.string().trim().min(1, 'Department is required'),
  roleIds: z.array(z.string().min(1)).min(1, 'At least one role is required'),
  status: z.enum(['active', 'disabled']).default('active'),
  remark: z.string().trim().max(240).default(''),
});

export type CreateUserInput = z.infer<typeof createUserSchema>;

export const updateUserSchema = createUserSchema
  .omit({ password: true, username: true })
  .partial()
  .extend({
    password: createUserSchema.shape.password.optional(),
  });

export type UpdateUserInput = z.infer<typeof updateUserSchema>;

export const updateStatusSchema = z.object({
  status: z.enum(['active', 'disabled']),
});

export interface SystemRole {
  id: string;
  code: string;
  name: string;
  description: string;
  status: EntityStatus;
  builtIn: boolean;
  userCount: number;
  permissions: string[];
  createdAt: number;
  updatedAt: number;
}

export const createRoleSchema = z.object({
  code: z
    .string()
    .trim()
    .min(2, 'Role code must be at least 2 characters')
    .max(40)
    .regex(/^[a-z0-9_-]+$/i, 'Role code may only contain letters, numbers, - and _'),
  name: z.string().trim().min(1, 'Role name is required').max(60),
  description: z.string().trim().max(240).default(''),
  status: z.enum(['active', 'disabled']).default('active'),
  permissions: z
    .array(z.enum(PERMISSION_CODES))
    .max(PERMISSION_CODES.length)
    .default([]),
});

export type CreateRoleInput = z.infer<typeof createRoleSchema>;

export const updateRoleSchema = createRoleSchema.omit({ code: true }).partial();
export type UpdateRoleInput = z.infer<typeof updateRoleSchema>;

export const updateRolePoliciesSchema = z.object({
  permissions: z.array(z.enum(PERMISSION_CODES)).max(PERMISSION_CODES.length),
});

export type UpdateRolePoliciesInput = z.infer<typeof updateRolePoliciesSchema>;

export interface MenuNode {
  id: string;
  parentId: string | null;
  type: MenuType;
  title: string;
  titleZh: string;
  path: string;
  viewId?: string;
  permission?: string;
  icon?: string;
  order: number;
  status: EntityStatus;
  visible: boolean;
  children?: MenuNode[];
}

export const createMenuSchema = z.object({
  parentId: z.string().nullable().default(null),
  type: z.enum(['directory', 'menu', 'button']),
  title: z.string().trim().min(1, 'Menu title is required').max(60),
  titleZh: z.string().trim().min(1, 'Chinese title is required').max(60),
  path: z.string().trim().max(120).default(''),
  viewId: z.string().trim().max(60).optional(),
  permission: z.string().trim().max(80).optional(),
  icon: z.string().trim().max(40).optional(),
  order: z.coerce.number().int().min(0).max(999).default(1),
  status: z.enum(['active', 'disabled']).default('active'),
  visible: z.boolean().default(true),
});

export type CreateMenuInput = z.infer<typeof createMenuSchema>;
export const updateMenuSchema = createMenuSchema.partial();
export type UpdateMenuInput = z.infer<typeof updateMenuSchema>;

export interface DepartmentNode {
  id: string;
  parentId: string | null;
  name: string;
  code: string;
  leader: string;
  email: string;
  order: number;
  status: EntityStatus;
  memberCount: number;
  createdAt: number;
  children?: DepartmentNode[];
}

export const createDepartmentSchema = z.object({
  parentId: z.string().nullable().default(null),
  name: z.string().trim().min(1, 'Department name is required').max(60),
  code: z.string().trim().min(2, 'Department code is required').max(40),
  leader: z.string().trim().max(60).default(''),
  email: z.string().trim().max(120).default(''),
  order: z.coerce.number().int().min(0).max(999).default(1),
  status: z.enum(['active', 'disabled']).default('active'),
});

export type CreateDepartmentInput = z.infer<typeof createDepartmentSchema>;
export const updateDepartmentSchema = createDepartmentSchema.partial();
export type UpdateDepartmentInput = z.infer<typeof updateDepartmentSchema>;

export interface CasbinPolicyRule {
  sub: string;
  obj: string;
  act: string;
}

export interface CasbinGroupingRule {
  user: string;
  role: string;
}

export interface CasbinPoliciesSnapshot {
  model: string;
  policies: CasbinPolicyRule[];
  groupingPolicies: CasbinGroupingRule[];
}

export const casbinEnforceSchema = z.object({
  sub: z.string().trim().min(1),
  obj: z.string().trim().min(1),
  act: z.string().trim().min(1),
});

export type CasbinEnforceRequest = z.infer<typeof casbinEnforceSchema>;

export interface CasbinEnforceResult {
  sub: string;
  obj: string;
  act: string;
  allowed: boolean;
  matchedRoles: string[];
}
