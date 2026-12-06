import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { isDemoMode, isProduction } from '@server/config';
import { hashPassword, verifyPassword } from '@server/lib/password';
import {
  createDemoDepartments,
  createDemoUsers,
  DEMO_PASSWORD,
} from './seeds/accounts';
import { createDemoDictionaries } from './seeds/dicts';
import { createSeedMenus } from './seeds/menus';
import { createSeedRoles } from './seeds/roles';
import { createDemoUploads } from './seeds/uploads';
import type { StoreData } from './types';

export const EMPTY_STORE = {
  users: [],
  roles: [],
  menus: [],
  departments: [],
  dictTypes: [],
  dictItems: [],
  uploads: [],
} satisfies StoreData;
const SEED_USER_ID = /^usr-0(?:0[1-9]|1[0-4])$/;
const bootstrapAdminSchema = z.object({
  username: z.string().trim().min(2).max(40),
  email: z.email().max(80),
  password: z.string().trim().min(16).max(128),
});

async function createSeedData(demo: boolean): Promise<StoreData> {
  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;
  const baseTime = now - 90 * dayMs;
  const users = demo ? await createDemoUsers(now, baseTime, dayMs) : [];
  const dictionaries = demo
    ? createDemoDictionaries(baseTime, dayMs)
    : { dictTypes: [], dictItems: [] };

  return {
    users,
    roles: createSeedRoles(baseTime, dayMs),
    menus: createSeedMenus(),
    departments: demo
      ? createDemoDepartments(baseTime, dayMs)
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
    ...dictionaries,
    uploads: demo ? createDemoUploads(now, dayMs) : [],
  };
}

export async function prepareStore(existing: StoreData): Promise<StoreData> {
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
