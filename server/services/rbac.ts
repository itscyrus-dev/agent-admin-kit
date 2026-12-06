import type {
  CasbinEnforceRequest,
  CasbinEnforceResult,
  CasbinGroupingRule,
  CasbinPoliciesSnapshot,
  CasbinPolicyRule,
} from '@shared/rbac';
import { CASBIN_MODEL_CONF, getCasbinEnforcer } from '@server/lib/casbin';

async function listPolicies(): Promise<CasbinPoliciesSnapshot> {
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

async function simulateEnforce({
  sub,
  obj,
  act,
}: CasbinEnforceRequest): Promise<CasbinEnforceResult> {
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

export const rbacService = { listPolicies, simulateEnforce };
