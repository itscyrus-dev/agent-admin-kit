import { z } from 'zod';
import { pageQuerySchema } from '@shared/api';
import { auditEntrySchema, auditQuerySchema } from '@shared/audit';
import { crudQuerySchema } from '@shared/crud';
import { generatedResources } from '@server/generated/crud';
import { loginSchema, refreshTokenSchema } from '@shared/auth';
import {
  casbinEnforceSchema,
  createDepartmentSchema,
  createDictItemSchema,
  createDictTypeSchema,
  createMenuSchema,
  createRoleSchema,
  createUserSchema,
  updateDepartmentSchema,
  updateDictItemSchema,
  updateDictTypeSchema,
  updateMenuSchema,
  updateRolePoliciesSchema,
  updateRoleSchema,
  updateStatusSchema,
  updateUserSchema,
} from '@shared/rbac';
import { UPLOAD_ALLOWED_MIME_TYPES, UPLOAD_MAX_SIZE_BYTES } from '@shared/upload';

const string = z.string();
const number = z.number();
const count = z.number().int().nonnegative();
const strings = z.array(string);
const status = updateStatusSchema.shape.status;
const identity = z.object({ id: string, name: string });
const profile = identity.extend({
  username: string,
  email: string,
  avatar: string.optional(),
  departmentId: string,
  departmentName: string,
  roles: strings,
  roleNames: strings,
  permissions: strings,
});
const user = profile.omit({ avatar: true, roles: true, permissions: true }).extend({
  phone: string,
  roleIds: strings,
  roleCodes: strings,
  status,
  remark: string,
  lastLoginAt: number.nullable(),
  createdAt: number,
  updatedAt: number,
});
const role = createRoleSchema.omit({ permissions: true }).extend({
  id: string,
  builtIn: z.boolean(),
  userCount: count,
  permissions: strings,
  createdAt: number,
  updatedAt: number,
});
const menu = createMenuSchema.extend({ id: string });
const department = createDepartmentSchema.extend({
  id: string,
  memberCount: count,
  createdAt: number,
});
const references = new Map<object, string>([
  [menu, 'MenuNode'],
  [department, 'DepartmentNode'],
]);

function responseSchema(schema: z.ZodType) {
  return z.toJSONSchema(schema, {
    override: ({ zodSchema, jsonSchema }) => {
      const reference = references.get(zodSchema);
      if (!reference) return;
      for (const key of Object.keys(jsonSchema)) delete jsonSchema[key];
      jsonSchema.$ref = `#/components/schemas/${reference}`;
    },
  });
}

function treeSchema(schema: z.ZodObject, name: string) {
  const result = z.toJSONSchema(schema);
  return {
    ...result,
    properties: {
      ...result.properties,
      children: { type: 'array', items: { $ref: `#/components/schemas/${name}` } },
    },
  };
}

const dictType = createDictTypeSchema.extend({
  id: string,
  createdAt: number,
  itemCount: count,
});
const dictItem = createDictItemSchema.extend({ id: string, typeCode: string });
const casbinPolicy = casbinEnforceSchema;
const upload = z.object({
  id: string,
  originalName: string,
  mimeType: string,
  size: count,
  url: string,
  previewDataUrl: string.optional(),
  uploadedAt: number,
  uploadedBy: string,
});
const token = z.object({
  accessToken: string,
  tokenType: z.literal('Bearer'),
  expiresIn: count,
});
const health = z.object({ status: z.literal('ok'), service: string, uptimeSec: count });
const removed = z.object({ id: string, deleted: z.literal(true) });
const filters = z.object({ keyword: string.optional(), status: status.optional() });
const trees = filters.extend({ tree: z.enum(['1', 'true', '0', 'false']).optional() });

const workspace = identity.extend({
  domain: string,
  planTier: z.enum(['Enterprise', 'Pro', 'Starter']),
  description: string,
});
const dashboardFilters = z.object({
  workspace: string,
  environment: z.enum(['production', 'staging', 'sandbox']),
  region: z.enum(['all', 'na', 'eu', 'apac']),
  days: z.literal([7, 14, 30, 90]),
});
const snapshot = dashboardFilters.omit({ workspace: true }).extend({
  generatedAt: number,
  from: number,
  workspace,
  dataSource: z.enum(['demo', 'api']),
  overview: z.object({
    mrr: number,
    mrrChangePct: number,
    arr: number,
    netNewMrr: number,
    activeUsers: number,
    activeUsersChangePct: number,
    sessions: number,
    dauMauRatio: number,
    conversionRate: number,
    conversionChangePct: number,
    trialStarts: number,
    paidConversions: number,
    uptimePct: number,
    p95LatencyMs: number,
    incidents: number,
    bounceRate: number,
    avgSessionMinutes: number,
  }),
  timeSeries: z.array(
    z.object({
      id: string,
      label: string,
      dateRange: string,
      revenue: number,
      expansion: number,
      signups: number,
      activations: number,
      conversionRate: number,
    }),
  ),
  retention: z.array(
    z.object({
      day: number,
      label: string,
      cohortSize: number,
      eligible: number,
      retained: number,
      ratio: number.nullable(),
    }),
  ),
  channels: z.array(
    z.object({
      id: string,
      channel: string,
      visitors: number,
      signups: number,
      conversionRate: number,
      revenue: number,
      share: number,
    }),
  ),
  users: z.array(
    identity.extend({
      email: string,
      company: string,
      role: string,
      plan: workspace.shape.planTier,
      status: z.enum(['active', 'trial', 'invited', 'suspended']),
      region: z.enum(['na', 'eu', 'apac']),
      monthlySpend: number,
      sessions: number,
      lastActiveAt: number,
      joinedAt: number,
    }),
  ),
  planRevenue: z.array(
    z.object({
      plan: workspace.shape.planTier,
      customers: number,
      recurringRevenue: number,
      expansionRevenue: number,
      churnedRevenue: number,
      arpu: number,
    }),
  ),
  invoices: z.array(
    z.object({
      id: string,
      customerName: string,
      customerEmail: string,
      plan: workspace.shape.planTier,
      cycle: z.enum(['Monthly', 'Annual']),
      amount: number,
      status: z.enum(['paid', 'pending', 'failed', 'refunded']),
      issuedAt: number,
    }),
  ),
  teamMembers: z.array(
    identity.extend({
      email: string,
      role: z.enum(['Owner', 'Admin', 'Analyst', 'Viewer']),
      department: string,
      mfaEnabled: z.boolean(),
      status: z.enum(['active', 'invited']),
      lastSeenAt: number,
    }),
  ),
});

type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';
type Operation = ReturnType<typeof operation>;
const paths: Record<string, Partial<Record<Method, Operation>>> = {};

const errorSchema = z.toJSONSchema(
  z.object({
    code: z.number().int(),
    message: string,
    error: string,
    data: z.null(),
  }),
);

function operation(
  path: string,
  summary: string,
  success: z.ZodType | 'binary',
  options: {
    status?: 200 | 201;
    body?: z.ZodType | 'multipart';
    optionalBody?: boolean;
    query?: z.ZodObject;
    permission?: string;
    public?: boolean;
    errors?: readonly number[];
  },
) {
  const params = [...path.matchAll(/\{(\w+)\}/g)].map((match) => ({
    name: match[1],
    in: 'path',
    required: true,
    schema: { type: 'string' },
  }));
  const parameters = [
    ...params,
    ...Object.entries(options.query?.shape ?? {}).map(([name, schema]) => ({
      name,
      in: 'query',
      required: false,
      schema: z.toJSONSchema(schema, { io: 'input' }),
    })),
  ];
  const content =
    success === 'binary'
      ? { 'application/octet-stream': { schema: { type: 'string', format: 'binary' } } }
      : {
          'application/json': {
            schema: responseSchema(
              z.object({
                code: z.literal(0),
                message: string,
                error: z.null(),
                data: success,
              }),
            ),
          },
        };
  const responses: Record<number, object> = {
    [options.status ?? 200]: {
      description: options.status === 201 ? 'Created' : 'OK',
      content,
    },
  };
  const errors = new Set([
    500,
    ...(options.public ? [] : [401]),
    ...(options.permission ? [403] : []),
    ...(options.body ? [400, 413] : []),
    ...(options.errors ?? []),
  ]);
  const descriptions: Record<number, string> = {
    400: 'Invalid request',
    401: 'Authentication required or session unavailable',
    403: 'Permission denied',
    404: 'Resource not found',
    409: 'Conflict',
    413: 'Payload too large',
    415: 'Unsupported media type',
    429: 'Login limit reached',
    500: 'Internal error',
    503: 'Storage unavailable',
  };
  for (const code of errors) {
    responses[code] = {
      description: descriptions[code],
      content: { 'application/json': { schema: errorSchema } },
      ...(code === 429
        ? { headers: { 'Retry-After': { schema: { type: 'integer' } } } }
        : {}),
    };
  }

  return {
    summary,
    ...(parameters.length ? { parameters } : {}),
    ...(options.public ? { security: [] } : {}),
    ...(options.permission ? { 'x-required-permission': options.permission } : {}),
    ...(options.body
      ? {
          requestBody: {
            required: !options.optionalBody,
            content:
              options.body === 'multipart'
                ? {
                    'multipart/form-data': {
                      schema: {
                        type: 'object',
                        required: ['file'],
                        properties: {
                          file: {
                            type: 'string',
                            format: 'binary',
                            description: `Up to ${UPLOAD_MAX_SIZE_BYTES} bytes. MIME types: ${UPLOAD_ALLOWED_MIME_TYPES.join(', ')}`,
                          },
                        },
                      },
                    },
                  }
                : {
                    'application/json': {
                      schema: z.toJSONSchema(options.body, { io: 'input' }),
                    },
                  },
          },
        }
      : {}),
    responses,
  };
}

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
  token.extend({ refreshToken: string, user: profile }),
  { public: true, body: loginSchema, errors: [401, 403, 429] },
);
add('post', '/auth/refresh', 'Refresh an access token', token, {
  public: true,
  body: refreshTokenSchema,
  errors: [401],
});
add(
  'post',
  '/auth/logout',
  'Revoke a session and its access tokens',
  z.object({ loggedOut: z.literal(true) }),
  { public: true, body: refreshTokenSchema, optionalBody: true },
);
add(
  'get',
  '/auth/me',
  'Get the current session principal',
  z.object({ user: profile, casbinRoles: strings }),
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
crud('/system/dicts', 'dictionary types', 'system:dict', {
  entity: dictType,
  create: createDictTypeSchema,
  update: updateDictTypeSchema,
  query: filters,
});
crud('/system/dicts/{code}/items', 'dictionary items', 'system:dict', {
  entity: dictItem,
  create: createDictItemSchema,
  update: updateDictItemSchema,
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
);
add(
  'post',
  '/rbac/enforce',
  'Evaluate a permission in the RBAC playground',
  casbinEnforceSchema.extend({ allowed: z.boolean(), matchedRoles: strings }),
  { body: casbinEnforceSchema },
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

export const openApiDocument = {
  openapi: '3.1.0',
  info: { title: 'Agent Admin Kit API', version: '0.1.0' },
  servers: [{ url: '/api/v1' }],
  security: [{ bearerAuth: [] }],
  components: {
    securitySchemes: {
      bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
    },
    schemas: {
      MenuNode: treeSchema(menu, 'MenuNode'),
      DepartmentNode: treeSchema(department, 'DepartmentNode'),
    },
  },
  paths,
};
