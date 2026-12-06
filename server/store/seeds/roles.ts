import { PERMISSION_CODES, type PermissionCode } from '@shared/auth';
import type { StoredRole } from '../types';

const ADMIN_PERMISSIONS: PermissionCode[] = [
  'dashboard:overview:view',
  'dashboard:analytics:view',
  'system:user:read',
  'system:user:create',
  'system:user:update',
  'system:user:export',
  'system:role:read',
  'system:menu:read',
  'system:dept:read',
  'system:dept:create',
  'system:dept:update',
  'system:dict:read',
  'system:dict:create',
  'system:dict:update',
  'file:upload:read',
  'file:upload:create',
  // <demos-only>
  'demo:components:view',
  'demo:access:view',
  // </demos-only>
];

const VIEWER_PERMISSIONS: PermissionCode[] = [
  'dashboard:overview:view',
  'dashboard:analytics:view',
  'system:user:read',
  'system:dept:read',
  'system:dict:read',
  'file:upload:read',
  // <demos-only>
  'demo:components:view',
  'demo:access:view',
  // </demos-only>
];

export function createSeedRoles(baseTime: number, dayMs: number): StoredRole[] {
  return [
    {
      id: 'role-super',
      code: 'super',
      name: 'Super Admin',
      description:
        'Unrestricted platform ownership with full Casbin policy administration.',
      status: 'active',
      builtIn: true,
      permissions: [...PERMISSION_CODES],
      createdAt: baseTime,
      updatedAt: baseTime,
    },
    {
      id: 'role-admin',
      code: 'admin',
      name: 'Operations Admin',
      description:
        'Manages users, departments, dictionaries, and uploads without destructive or policy-editing privileges.',
      status: 'active',
      builtIn: true,
      permissions: [...ADMIN_PERMISSIONS],
      createdAt: baseTime + dayMs,
      updatedAt: baseTime + dayMs,
    },
    {
      id: 'role-viewer',
      code: 'viewer',
      name: 'Read-Only Viewer',
      description:
        'Read-only access to dashboards, user directory, departments, dictionaries, and demos.',
      status: 'active',
      builtIn: true,
      permissions: [...VIEWER_PERMISSIONS],
      createdAt: baseTime + 2 * dayMs,
      updatedAt: baseTime + 2 * dayMs,
    },
  ];
}
