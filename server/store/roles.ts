import { randomUUID } from 'node:crypto';
import type {
  CreateRoleInput,
  EntityStatus,
  SystemRole,
  UpdateRoleInput,
} from '@shared/rbac';
import type { StoreAccess, StoredRole } from './types';

export function createRolesStore(store: StoreAccess) {
  function toSystemRole(role: StoredRole): SystemRole {
    const userCount = store.data.users.filter((u) =>
      u.roleIds.includes(role.id),
    ).length;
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

  return {
    getRawRoles(): readonly StoredRole[] {
      return store.data.roles;
    },

    listRoles(filter?: { keyword?: string; status?: EntityStatus }): SystemRole[] {
      const keyword = filter?.keyword?.trim().toLowerCase();
      let roles = store.data.roles.map((r) => toSystemRole(r));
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
    },

    getRoleById(id: string): SystemRole | undefined {
      const role = store.data.roles.find((r) => r.id === id);
      return role ? toSystemRole(role) : undefined;
    },

    hasRoleCode(code: string, excludeId?: string): boolean {
      const normalized = code.trim().toLowerCase();
      return store.data.roles.some(
        (r) => r.id !== excludeId && r.code.toLowerCase() === normalized,
      );
    },

    hasAllRoleIds(roleIds: string[]): boolean {
      const existing = new Set(store.data.roles.map((r) => r.id));
      return roleIds.every((id) => existing.has(id));
    },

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
      store.data.roles.push(record);
      store.markChanged();
      return toSystemRole(record);
    },

    updateRole(id: string, input: UpdateRoleInput): SystemRole | undefined {
      const role = store.data.roles.find((r) => r.id === id);
      if (!role) return undefined;

      if (input.name !== undefined) role.name = input.name.trim();
      if (input.description !== undefined) role.description = input.description.trim();
      if (input.status !== undefined) role.status = input.status;
      if (input.permissions !== undefined) {
        role.permissions = [...new Set(input.permissions)];
      }
      role.updatedAt = Date.now();
      store.markChanged();
      return toSystemRole(role);
    },

    updateRolePolicies(id: string, permissions: string[]): SystemRole | undefined {
      const role = store.data.roles.find((r) => r.id === id);
      if (!role) return undefined;
      role.permissions = [...new Set(permissions)];
      role.updatedAt = Date.now();
      store.markChanged();
      return toSystemRole(role);
    },

    deleteRole(id: string): boolean {
      const idx = store.data.roles.findIndex((r) => r.id === id);
      if (idx === -1) return false;
      store.data.roles.splice(idx, 1);
      for (const user of store.data.users) {
        if (user.roleIds.includes(id)) {
          user.roleIds = user.roleIds.filter((rid) => rid !== id);
          user.updatedAt = Date.now();
        }
      }
      store.markChanged();
      return true;
    },
  };
}
