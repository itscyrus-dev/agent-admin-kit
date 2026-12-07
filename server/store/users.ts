import { randomUUID } from 'node:crypto';
import type { PageResult } from '@shared/api';
import type { AuthUserProfile, PermissionCode, UpdateProfileInput } from '@shared/auth';
import type {
  CreateUserInput,
  EntityStatus,
  SystemUser,
  UpdateUserInput,
} from '@shared/rbac';
import { hashPassword } from '@server/lib/password';
import type { StoreAccess, StoredRole, StoredUser } from './types';

export interface ListUsersFilter {
  page: number;
  pageSize: number;
  keyword?: string;
  status?: EntityStatus;
  departmentId?: string;
  roleId?: string;
  createdFrom?: number;
  createdTo?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export function createUsersStore(store: StoreAccess) {
  function toSystemUser(user: StoredUser): SystemUser {
    const dept = store.data.departments.find((d) => d.id === user.departmentId);
    const roleMap = new Map(store.data.roles.map((r) => [r.id, r]));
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

  function getDepartmentSubtreeIds(rootId: string): Set<string> {
    const result = new Set<string>([rootId]);
    let added = true;
    while (added) {
      added = false;
      for (const dept of store.data.departments) {
        if (dept.parentId && result.has(dept.parentId) && !result.has(dept.id)) {
          result.add(dept.id);
          added = true;
        }
      }
    }
    return result;
  }

  return {
    getRawUsers(): readonly StoredUser[] {
      return store.data.users;
    },

    findUserByLogin(identifier: string): StoredUser | undefined {
      const normalized = identifier.trim().toLowerCase();
      return store.data.users.find(
        (user) =>
          user.username.toLowerCase() === normalized ||
          user.email.toLowerCase() === normalized,
      );
    },

    getUserRecordById(id: string): StoredUser | undefined {
      return store.data.users.find((user) => user.id === id);
    },

    touchUserLogin(id: string): StoredUser | undefined {
      const user = store.data.users.find((u) => u.id === id);
      if (!user) return undefined;
      user.lastLoginAt = Date.now();
      store.markChanged();
      return user;
    },

    toAuthUserProfile(
      user: StoredUser,
      permissions: PermissionCode[],
    ): AuthUserProfile {
      const dept = store.data.departments.find((d) => d.id === user.departmentId);
      const assignedRoles = store.data.roles.filter(
        (role) => role.status === 'active' && user.roleIds.includes(role.id),
      );
      return {
        id: user.id,
        username: user.username,
        name: user.name,
        email: user.email,
        phone: user.phone ?? '',
        bio: user.bio ?? '',
        departmentId: user.departmentId,
        departmentName: dept?.name ?? 'Unassigned',
        roles: assignedRoles.map((r) => r.code),
        roleNames: assignedRoles.map((r) => r.name),
        permissions,
      };
    },

    listUsers(filter: ListUsersFilter): PageResult<SystemUser> {
      const keyword = filter.keyword?.trim().toLowerCase();
      const deptIds = filter.departmentId
        ? getDepartmentSubtreeIds(filter.departmentId)
        : null;

      let items = store.data.users.map((u) => toSystemUser(u));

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

      if (filter.createdFrom !== undefined) {
        const createdFrom = filter.createdFrom;
        items = items.filter((u) => u.createdAt >= createdFrom);
      }

      if (filter.createdTo !== undefined) {
        const createdTo = filter.createdTo;
        items = items.filter((u) => u.createdAt <= createdTo);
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
    },

    getUserById(id: string): SystemUser | undefined {
      const user = store.data.users.find((u) => u.id === id);
      return user ? toSystemUser(user) : undefined;
    },

    hasUsername(username: string, excludeId?: string): boolean {
      const normalized = username.trim().toLowerCase();
      return store.data.users.some(
        (u) =>
          u.id !== excludeId &&
          (u.username.toLowerCase() === normalized ||
            u.email.toLowerCase() === normalized),
      );
    },

    hasEmail(email: string, excludeId?: string): boolean {
      const normalized = email.trim().toLowerCase();
      return store.data.users.some(
        (u) =>
          u.id !== excludeId &&
          (u.email.toLowerCase() === normalized ||
            u.username.toLowerCase() === normalized),
      );
    },

    countActiveSuperAdmins(excludeUserId?: string): number {
      const superRole = store.data.roles.find((r) => r.code === 'super');
      if (!superRole) return 0;
      return store.data.users.filter(
        (u) =>
          u.id !== excludeUserId &&
          u.status === 'active' &&
          u.roleIds.includes(superRole.id),
      ).length;
    },

    isUserSuperAdmin(userId: string): boolean {
      const superRole = store.data.roles.find((r) => r.code === 'super');
      if (!superRole) return false;
      const user = store.data.users.find((u) => u.id === userId);
      return Boolean(user && user.roleIds.includes(superRole.id));
    },

    async createUser(input: CreateUserInput): Promise<SystemUser> {
      const now = Date.now();
      const record: StoredUser = {
        id: `usr-${randomUUID()}`,
        username: input.username.trim(),
        name: input.name.trim(),
        email: input.email.trim().toLowerCase(),
        phone: input.phone.trim(),
        bio: '',
        passwordHash: await hashPassword(input.password),
        departmentId: input.departmentId,
        roleIds: [...new Set(input.roleIds)],
        status: input.status,
        remark: input.remark.trim(),
        lastLoginAt: null,
        createdAt: now,
        updatedAt: now,
      };
      store.data.users.push(record);
      store.markChanged();
      return toSystemUser(record);
    },

    async updateUser(
      id: string,
      input: UpdateUserInput,
    ): Promise<SystemUser | undefined> {
      const user = store.data.users.find((u) => u.id === id);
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
      store.markChanged();
      return toSystemUser(user);
    },

    updateUserProfile(id: string, input: UpdateProfileInput): StoredUser | undefined {
      const user = store.data.users.find((u) => u.id === id);
      if (!user) return undefined;

      user.name = input.name.trim();
      user.email = input.email.trim().toLowerCase();
      user.phone = input.phone.trim();
      user.bio = input.bio.trim();
      user.updatedAt = Date.now();
      store.markChanged();
      return user;
    },

    async updateUserPassword(
      id: string,
      newPassword: string,
    ): Promise<StoredUser | undefined> {
      const user = store.data.users.find((u) => u.id === id);
      if (!user) return undefined;

      user.passwordHash = await hashPassword(newPassword);
      user.updatedAt = Date.now();
      store.markChanged();
      return user;
    },

    updateUserStatus(id: string, status: EntityStatus): SystemUser | undefined {
      const user = store.data.users.find((u) => u.id === id);
      if (!user) return undefined;
      user.status = status;
      user.updatedAt = Date.now();
      store.markChanged();
      return toSystemUser(user);
    },

    deleteUser(id: string): boolean {
      const idx = store.data.users.findIndex((u) => u.id === id);
      if (idx === -1) return false;
      store.data.users.splice(idx, 1);
      store.markChanged();
      return true;
    },
  };
}
