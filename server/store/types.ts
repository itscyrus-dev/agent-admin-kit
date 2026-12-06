import type { PoolClient } from 'pg';
import type { AuditEntry } from '@shared/audit';
import type { CrudRecord } from '@shared/crud';
import type {
  DepartmentNode,
  DictItem,
  DictType,
  EntityStatus,
  MenuNode,
} from '@shared/rbac';
import type { UploadedFileRecord } from '@shared/upload';

export interface StoredUser {
  id: string;
  username: string;
  name: string;
  email: string;
  phone: string;
  passwordHash: string;
  departmentId: string;
  roleIds: string[];
  status: EntityStatus;
  remark: string;
  lastLoginAt: number | null;
  createdAt: number;
  updatedAt: number;
}

export interface StoredRole {
  id: string;
  code: string;
  name: string;
  description: string;
  status: EntityStatus;
  builtIn: boolean;
  permissions: string[];
  createdAt: number;
  updatedAt: number;
}

export type StoredMenu = Omit<MenuNode, 'children'>;
export type StoredDepartment = Omit<DepartmentNode, 'memberCount' | 'children'>;
export type StoredDictType = Omit<DictType, 'itemCount'>;

export interface StoreData {
  users: StoredUser[];
  roles: StoredRole[];
  menus: StoredMenu[];
  departments: StoredDepartment[];
  dictTypes: StoredDictType[];
  dictItems: DictItem[];
  uploads: UploadedFileRecord[];
  sessions?: AuthSession[];
  auditEntries?: AuditEntry[];
  uploadContents?: Record<string, string>;
  generatedResources?: Record<string, CrudRecord[]>;
}

export interface AuthSession {
  id: string;
  userId: string;
  expiresAt: number;
}

export interface StoreAccess {
  // Resolve the state from the active request each time a domain operation uses it.
  readonly data: StoreData;
  markChanged(): void;
}

export interface StoreRequestAccess extends StoreAccess {
  readonly client: PoolClient | undefined;
  readonly pendingUploads: Map<string, Buffer>;
}
