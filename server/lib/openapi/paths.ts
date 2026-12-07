import { z } from 'zod';
import { pageQuerySchema } from '@shared/api';
import { auditEntrySchema, auditQuerySchema } from '@shared/audit';
import { crudQuerySchema } from '@shared/crud';
import { generatedResources } from '@server/generated/crud';
import {
  changePasswordSchema,
  loginSchema,
  refreshTokenSchema,
  updateProfileSchema,
} from '@shared/auth';
import {
  casbinEnforceSchema,
  createDepartmentSchema,
  createMenuSchema,
  createRoleSchema,
  createUserSchema,
  updateDepartmentSchema,
  updateMenuSchema,
  updateRolePoliciesSchema,
  updateRoleSchema,
  updateStatusSchema,
  updateUserSchema,
} from '@shared/rbac';
import { operation, type Method, type Operation } from './operations';
import {
  string,
  number,
  count,
  strings,
  status,
  profile,
  user,
  role,
  menu,
  department,
  casbinPolicy,
  upload,
  token,
  health,
  removed,
  filters,
  trees,
  workspace,
  dashboardFilters,
  snapshot,
} from './schemas';

export const paths: Record<string, Partial<Record<Method, Operation>>> = {};

function add(
  method: Method,
  path: string,
  summary: string,
  success: z.ZodType | 'binary',
  options: Parameters<typeof operation>[3] = {},
) {
  (paths[path] ??= {})[method] = operation(path, summary, success, options);
}

function crud(
  path: string,
  label: string,
  permission: string,
  schemas: {
    entity: z.ZodType;
    create: z.ZodType;
    update: z.ZodType;
    list?: z.ZodType;
    query?: z.ZodObject;
  },
) {
  const item = `${path}/${path.endsWith('/items') ? '{itemId}' : '{id}'}`;
  add('get', path, `List ${label}`, schemas.list ?? z.array(schemas.entity), {
    permission: `${permission}:read`,
    query: schemas.query,
    errors: path.endsWith('/items') ? [404] : [],
  });
  add('post', path, `Create ${label}`, schemas.entity, {
    permission: `${permission}:create`,
    status: 201,
    body: schemas.create,
    errors: [404, 409],
  });
  add('put', item, `Update ${label}`, schemas.entity, {
    permission: `${permission}:update`,
    body: schemas.update,
    errors: [404, 409],
  });
  add('delete', item, `Delete ${label}`, removed, {
    permission: `${permission}:delete`,
    errors: [400, 404, 409],
  });
}

add('get', '/health/live', 'Check process liveness', health, { public: true });
add(
  'post',
  '/system/users/export',
  'Export a page of users',
  z.object({ items: z.array(user) }),
  {
    permission: 'system:user:export',
    body: pageQuerySchema.extend({
      status: z.enum(['active', 'disabled']).optional(),
      departmentId: z.string().max(64).optional(),
      roleId: z.string().max(64).optional(),
      createdFrom: z.coerce.number().int().nonnegative().optional(),
      createdTo: z.coerce.number().int().nonnegative().optional(),
    }),
  },
);

add(
  'get',
  '/health',
  'Check storage readiness',
  health.extend({
    database: z.object({
      mode: z.enum(['postgres', 'file', 'memory']),
      connected: z.literal(true),
    }),
    timestamp: number,
  }),
  { public: true, errors: [503] },
);
add(
  'post',
  '/auth/login',
  'Create a session',
  token.extend({ refreshToken: string.optional(), user: profile }),
  {
    public: true,
    body: loginSchema,
    browserSession:
      'Set the refresh token in an HttpOnly cookie on same-origin requests.',
    errors: [401, 403, 429],
  },
);
add('post', '/auth/refresh', 'Refresh an access token', token, {
  public: true,
  body: refreshTokenSchema,
  optionalBody: true,
  browserSession:
    'Use the HttpOnly refresh cookie. Otherwise a JSON refreshToken is required.',
  errors: [401, 403],
});
add(
  'post',
  '/auth/logout',
  'Revoke a session and its access tokens',
  z.object({ loggedOut: z.literal(true) }),
  {
    public: true,
    body: refreshTokenSchema,
    optionalBody: true,
    browserSession: 'Revoke the browser session and clear its HttpOnly refresh cookie.',
    errors: [403],
  },
);
add(
  'get',
  '/auth/me',
  'Get the current session principal',
  z.object({ user: profile, casbinRoles: strings }),
);
add(
  'put',
  '/auth/profile',
  'Update the current user profile',
  z.object({ user: profile }),
  {
    body: updateProfileSchema,
    errors: [404, 409],
  },
);
add(
  'put',
  '/auth/password',
  'Change the current user password',
  z.object({ updated: z.literal(true) }),
  {
    body: changePasswordSchema,
    errors: [400, 404],
  },
);

crud('/system/users', 'users', 'system:user', {
  entity: user,
  create: createUserSchema,
  update: updateUserSchema,
  list: z.object({
    items: z.array(user),
    page: count,
    pageSize: count,
    total: count,
    totalPages: count,
  }),
  query: pageQuerySchema.extend({
    status: status.optional(),
    departmentId: string.optional(),
    roleId: string.optional(),
    createdFrom: z.coerce.number().int().nonnegative().optional(),
    createdTo: z.coerce.number().int().nonnegative().optional(),
  }),
});
add('patch', '/system/users/{id}/status', 'Update account status', user, {
  permission: 'system:user:update',
  body: updateStatusSchema,
  errors: [404],
});
crud('/system/roles', 'roles', 'system:role', {
  entity: role,
  create: createRoleSchema,
  update: updateRoleSchema,
  query: filters,
});
add(
  'get',
  '/system/roles/{id}/policies',
  'List role policies',
  z.object({
    roleId: string,
    roleCode: string,
    permissions: strings,
    casbinPolicies: z.array(casbinPolicy),
  }),
  { permission: 'system:role:read', errors: [404] },
);
add('put', '/system/roles/{id}/policies', 'Replace role policies', role, {
  permission: 'system:role:assign',
  body: updateRolePoliciesSchema,
  errors: [404],
});
crud('/system/menus', 'menus', 'system:menu', {
  entity: menu,
  create: createMenuSchema,
  update: updateMenuSchema,
  query: trees,
});
crud('/system/departments', 'departments', 'system:dept', {
  entity: department,
  create: createDepartmentSchema,
  update: updateDepartmentSchema,
  query: trees,
});

add(
  'get',
  '/rbac/policies',
  'Inspect the RBAC playground policy snapshot',
  z.object({
    model: string,
    policies: z.array(casbinPolicy),
    groupingPolicies: z.array(z.object({ user: string, role: string })),
  }),
  { permission: 'system:rbac:inspect' },
);
add(
  'post',
  '/rbac/enforce',
  'Evaluate a permission in the RBAC playground',
  casbinEnforceSchema.extend({ allowed: z.boolean(), matchedRoles: strings }),
  { body: casbinEnforceSchema, permission: 'system:rbac:inspect' },
);

add('get', '/uploads', 'List file metadata', z.array(upload), {
  permission: 'file:upload:read',
});
add('post', '/uploads', 'Store a file', upload, {
  permission: 'file:upload:create',
  body: 'multipart',
  status: 201,
  errors: [415],
});
add('get', '/uploads/{id}', 'Get file metadata', upload, {
  permission: 'file:upload:read',
  errors: [404],
});
add('get', '/uploads/{id}/content', 'Download a file as an attachment', 'binary', {
  permission: 'file:upload:read',
  errors: [404],
});
add('delete', '/uploads/{id}', 'Delete a file', removed, {
  permission: 'file:upload:delete',
  errors: [404],
});
add(
  'get',
  '/dashboard/workspaces',
  'List sample dashboard workspaces',
  z.array(workspace),
  { permission: 'dashboard:overview:view' },
);
add('get', '/dashboard/snapshot', 'Get sample dashboard metrics', snapshot, {
  permission: 'dashboard:overview:view',
  query: dashboardFilters.partial(),
});

add(
  'get',
  '/system/audit-logs',
  'List management audit events',
  z.object({
    items: z.array(auditEntrySchema),
    page: count,
    pageSize: count,
    total: count,
    totalPages: count,
  }),
  {
    permission: 'system:audit:read',
    query: z.object(auditQuerySchema.shape),
    errors: [400],
  },
);

for (const resource of generatedResources) {
  const { path, permission, record } = resource;
  crud(path, path.slice('/system/'.length), permission, {
    entity: record,
    create: resource.request,
    update: resource.update,
    list: z.object({
      items: z.array(record),
      page: count,
      pageSize: count,
      total: count,
      totalPages: count,
    }),
    query: crudQuerySchema,
  });
  add('get', `${path}/{id}`, 'Get a record', record, {
    permission: `${permission}:read`,
    errors: [400, 404],
  });
}
