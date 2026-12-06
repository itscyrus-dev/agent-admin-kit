import { newEnforcer, newModelFromString, type Enforcer } from 'casbin';
import {
  PERMISSION_CODES,
  splitPermissionCode,
  type PermissionCode,
} from '@shared/auth';
import type {
  CasbinEnforceResult,
  CasbinGroupingRule,
  CasbinPoliciesSnapshot,
  CasbinPolicyRule,
} from '@shared/rbac';
import { syncCasbinRulesToPostgres } from '@server/db/pgSync';
import { repository } from '@server/store/repository';

export const CASBIN_MODEL_CONF = `[request_definition]
r = sub, obj, act

[policy_definition]
p = sub, obj, act

[role_definition]
g = _, _

[policy_effect]
e = some(where (p.eft == allow))

[matchers]
m = g(r.sub, p.sub) && keyMatch2(r.obj, p.obj) && (r.act == p.act || p.act == "*") || g(r.sub, "role:super")`;

const enforcers = new WeakMap<
  ReturnType<typeof repository.getRawRoles>,
  Promise<Enforcer>
>();
const permissionCodes = new Set<string>(PERMISSION_CODES);

async function buildHydratedEnforcer(): Promise<Enforcer> {
  const model = newModelFromString(CASBIN_MODEL_CONF);
  const enforcer = await newEnforcer(model);

  const roles = repository.getRawRoles();
  const activeRoleById = new Map<string, string>();

  for (const role of roles) {
    if (role.status !== 'active') continue;
    const roleSub = `role:${role.code}`;
    activeRoleById.set(role.id, roleSub);

    for (const permission of role.permissions) {
      if (!permissionCodes.has(permission)) continue;
      const { obj, act } = splitPermissionCode(permission);
      await enforcer.addPolicy(roleSub, obj, act);
    }
  }

  for (const user of repository.getRawUsers()) {
    if (user.status !== 'active') continue;
    const userSub = `user:${user.id}`;
    for (const roleId of user.roleIds) {
      const roleSub = activeRoleById.get(roleId);
      if (roleSub) {
        await enforcer.addGroupingPolicy(userSub, roleSub);
      }
    }
  }

  return enforcer;
}

export function getCasbinEnforcer(): Promise<Enforcer> {
  const roles = repository.getRawRoles();
  const existing = enforcers.get(roles);
  if (existing) return existing;

  const enforcer = buildHydratedEnforcer();
  enforcers.set(roles, enforcer);
  return enforcer;
}

export async function syncCasbinPolicies(): Promise<void> {
  enforcers.delete(repository.getRawRoles());
  const enforcer = await getCasbinEnforcer();
  const client = repository.getCurrentClient();
  if (client) {
    const [policies, groupings] = await Promise.all([
      enforcer.getPolicy(),
      enforcer.getGroupingPolicy(),
    ]);
    await syncCasbinRulesToPostgres(client, policies, groupings);
  }
}

export async function enforcePermission(
  userSub: string,
  obj: string,
  act: string,
): Promise<boolean> {
  const enforcer = await getCasbinEnforcer();
  return enforcer.enforce(userSub, obj, act);
}

export async function getCasbinRolesForUser(userSub: string): Promise<string[]> {
  const enforcer = await getCasbinEnforcer();
  return enforcer.getRolesForUser(userSub);
}

export async function resolveUserPermissions(
  userSub: string,
): Promise<PermissionCode[]> {
  const enforcer = await getCasbinEnforcer();
  const granted: PermissionCode[] = [];
  for (const code of PERMISSION_CODES) {
    const { obj, act } = splitPermissionCode(code);
    const allowed = await enforcer.enforce(userSub, obj, act);
    if (allowed) {
      granted.push(code);
    }
  }
  return granted;
}

export async function getCasbinSnapshot(): Promise<CasbinPoliciesSnapshot> {
  const enforcer = await getCasbinEnforcer();
  const rawPolicies = await enforcer.getPolicy();
  const rawGrouping = await enforcer.getGroupingPolicy();

  const policies: CasbinPolicyRule[] = rawPolicies.map((rule) => ({
    sub: rule[0] ?? '',
    obj: rule[1] ?? '',
    act: rule[2] ?? '',
  }));

  const groupingPolicies: CasbinGroupingRule[] = rawGrouping.map((rule) => ({
    user: rule[0] ?? '',
    role: rule[1] ?? '',
  }));

  return {
    model: CASBIN_MODEL_CONF,
    policies,
    groupingPolicies,
  };
}

export async function simulateEnforce(
  sub: string,
  obj: string,
  act: string,
): Promise<CasbinEnforceResult> {
  const enforcer = await getCasbinEnforcer();
  const allowed = await enforcer.enforce(sub, obj, act);

  const directRoles = await enforcer.getRolesForUser(sub);
  const candidateRoles = new Set<string>(directRoles);
  if (sub.startsWith('role:')) {
    candidateRoles.add(sub);
  }

  const matchedRoles: string[] = [];
  if (allowed) {
    for (const role of candidateRoles) {
      if (role === 'role:super' || (await enforcer.enforce(role, obj, act))) {
        matchedRoles.push(role);
      }
    }
  }

  return {
    sub,
    obj,
    act,
    allowed,
    matchedRoles,
  };
}
