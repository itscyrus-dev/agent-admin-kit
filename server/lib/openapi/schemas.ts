import { z } from 'zod';
import {
  casbinEnforceSchema,
  createDepartmentSchema,
  createDictItemSchema,
  createDictTypeSchema,
  createMenuSchema,
  createRoleSchema,
  updateStatusSchema,
} from '@shared/rbac';

export const string = z.string();
export const number = z.number();
export const count = z.number().int().nonnegative();
export const strings = z.array(string);
export const status = updateStatusSchema.shape.status;
const identity = z.object({ id: string, name: string });
export const profile = identity.extend({
  username: string,
  email: string,
  avatar: string.optional(),
  departmentId: string,
  departmentName: string,
  roles: strings,
  roleNames: strings,
  permissions: strings,
});
export const user = profile
  .omit({ avatar: true, roles: true, permissions: true })
  .extend({
    phone: string,
    roleIds: strings,
    roleCodes: strings,
    status,
    remark: string,
    lastLoginAt: number.nullable(),
    createdAt: number,
    updatedAt: number,
  });
export const role = createRoleSchema.omit({ permissions: true }).extend({
  id: string,
  builtIn: z.boolean(),
  userCount: count,
  permissions: strings,
  createdAt: number,
  updatedAt: number,
});
export const menu = createMenuSchema.extend({ id: string });
export const department = createDepartmentSchema.extend({
  id: string,
  memberCount: count,
  createdAt: number,
});
const references = new Map<object, string>([
  [menu, 'MenuNode'],
  [department, 'DepartmentNode'],
]);

export function responseSchema(schema: z.ZodType) {
  return z.toJSONSchema(schema, {
    override: ({ zodSchema, jsonSchema }) => {
      const reference = references.get(zodSchema);
      if (!reference) return;
      for (const key of Object.keys(jsonSchema)) delete jsonSchema[key];
      jsonSchema.$ref = `#/components/schemas/${reference}`;
    },
  });
}

export function treeSchema(schema: z.ZodObject, name: string) {
  const result = z.toJSONSchema(schema);
  return {
    ...result,
    properties: {
      ...result.properties,
      children: { type: 'array', items: { $ref: `#/components/schemas/${name}` } },
    },
  };
}

export const dictType = createDictTypeSchema.extend({
  id: string,
  createdAt: number,
  itemCount: count,
});
export const dictItem = createDictItemSchema.extend({ id: string, typeCode: string });
export const casbinPolicy = casbinEnforceSchema;
export const upload = z.object({
  id: string,
  originalName: string,
  mimeType: string,
  size: count,
  url: string,
  previewDataUrl: string.optional(),
  uploadedAt: number,
  uploadedBy: string,
});
export const token = z.object({
  accessToken: string,
  tokenType: z.literal('Bearer'),
  expiresIn: count,
});
export const health = z.object({
  status: z.literal('ok'),
  service: string,
  uptimeSec: count,
});
export const removed = z.object({ id: string, deleted: z.literal(true) });
export const filters = z.object({
  keyword: string.optional(),
  status: status.optional(),
});
export const trees = filters.extend({
  tree: z.enum(['1', 'true', '0', 'false']).optional(),
});

export const workspace = identity.extend({
  domain: string,
  planTier: z.enum(['Enterprise', 'Pro', 'Starter']),
  description: string,
});
export const dashboardFilters = z.object({
  workspace: string,
  environment: z.enum(['production', 'staging', 'sandbox']),
  region: z.enum(['all', 'na', 'eu', 'apac']),
  days: z.literal([7, 14, 30, 90]),
});
export const snapshot = dashboardFilters.omit({ workspace: true }).extend({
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
