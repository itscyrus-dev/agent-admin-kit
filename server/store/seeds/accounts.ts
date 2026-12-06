import type { EntityStatus } from '@shared/rbac';
import { hashPassword } from '@server/lib/password';
import type { StoredDepartment, StoredUser } from '../types';

export const DEMO_PASSWORD = '123456';

export function createDemoDepartments(
  baseTime: number,
  dayMs: number,
): StoredDepartment[] {
  return [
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
}

export async function createDemoUsers(
  now: number,
  baseTime: number,
  dayMs: number,
): Promise<StoredUser[]> {
  const defaultPasswordHash = await hashPassword(DEMO_PASSWORD);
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

  return userSeeds.map((seed) => {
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
}
