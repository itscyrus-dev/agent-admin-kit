import type { PageQuery, PageResult } from '@shared/api';
import type {
  AuthMeResponseData,
  LoginRequest,
  LoginResponseData,
  RefreshResponseData,
  RefreshTokenRequest,
} from '@shared/auth';
import type {
  DashboardFilters,
  DashboardSnapshot,
  WorkspaceMetadata,
} from '@shared/dashboard';
import type {
  CasbinEnforceRequest,
  CasbinEnforceResult,
  CasbinPoliciesSnapshot,
  CasbinPolicyRule,
  CreateDepartmentInput,
  CreateDictItemInput,
  CreateDictTypeInput,
  CreateMenuInput,
  CreateRoleInput,
  CreateUserInput,
  DepartmentNode,
  DictItem,
  DictType,
  EntityStatus,
  MenuNode,
  SystemRole,
  SystemUser,
  UpdateDepartmentInput,
  UpdateDictItemInput,
  UpdateDictTypeInput,
  UpdateMenuInput,
  UpdateRoleInput,
  UpdateUserInput,
} from '@shared/rbac';
import type { UploadedFileRecord } from '@shared/upload';
import { http } from './http';

export interface DeleteEntityResult {
  id: string;
  deleted: boolean;
}

export interface LogoutResult {
  loggedOut: boolean;
}

export interface UserListParams extends Partial<PageQuery> {
  status?: EntityStatus | 'all' | '';
  departmentId?: string;
  roleId?: string;
}

export interface RoleListParams {
  keyword?: string;
  status?: EntityStatus | 'all' | '';
}

export interface RolePoliciesData {
  roleId: string;
  roleCode: string;
  permissions: string[];
  casbinPolicies: CasbinPolicyRule[];
}

export interface MenuListParams {
  keyword?: string;
  status?: EntityStatus | 'all' | '';
}

export interface DepartmentListParams {
  keyword?: string;
  status?: EntityStatus | 'all' | '';
}

export interface DictTypeListParams {
  keyword?: string;
  status?: EntityStatus | 'all' | '';
}

function normalizeStatusParam(
  status: EntityStatus | 'all' | '' | undefined,
): EntityStatus | undefined {
  if (status === 'active' || status === 'disabled') {
    return status;
  }
  return undefined;
}

export const authApi = {
  login(input: LoginRequest): Promise<LoginResponseData> {
    return http.post<LoginResponseData>('/auth/login', input, {
      skipAuth: true,
      skipAuthRefresh: true,
    });
  },

  refresh(input: RefreshTokenRequest): Promise<RefreshResponseData> {
    return http.post<RefreshResponseData>('/auth/refresh', input, {
      skipAuth: true,
      skipAuthRefresh: true,
    });
  },

  logout(refreshToken?: string | null): Promise<LogoutResult> {
    return http.post<LogoutResult>(
      '/auth/logout',
      refreshToken ? { refreshToken } : {},
      { skipAuthRefresh: true },
    );
  },

  me(): Promise<AuthMeResponseData> {
    return http.get<AuthMeResponseData>('/auth/me');
  },
};

export const usersApi = {
  list(params: UserListParams = {}): Promise<PageResult<SystemUser>> {
    return http.get<PageResult<SystemUser>>('/system/users', {
      query: {
        page: params.page,
        pageSize: params.pageSize,
        keyword: params.keyword,
        sortBy: params.sortBy,
        sortOrder: params.sortOrder,
        status: normalizeStatusParam(params.status),
        departmentId: params.departmentId,
        roleId: params.roleId,
      },
    });
  },

  exportPage(params: UserListParams): Promise<{ items: SystemUser[] }> {
    return http.post('/system/users/export', {
      ...params,
      status: normalizeStatusParam(params.status),
    });
  },

  create(input: CreateUserInput): Promise<SystemUser> {
    return http.post<SystemUser>('/system/users', input);
  },

  update(id: string, input: UpdateUserInput): Promise<SystemUser> {
    return http.put<SystemUser>(`/system/users/${encodeURIComponent(id)}`, input);
  },

  updateStatus(id: string, status: EntityStatus): Promise<SystemUser> {
    return http.patch<SystemUser>(`/system/users/${encodeURIComponent(id)}/status`, {
      status,
    });
  },

  remove(id: string): Promise<DeleteEntityResult> {
    return http.delete<DeleteEntityResult>(`/system/users/${encodeURIComponent(id)}`);
  },
};

export const rolesApi = {
  list(params: RoleListParams = {}): Promise<SystemRole[]> {
    return http.get<SystemRole[]>('/system/roles', {
      query: {
        keyword: params.keyword,
        status: normalizeStatusParam(params.status),
      },
    });
  },

  create(input: CreateRoleInput): Promise<SystemRole> {
    return http.post<SystemRole>('/system/roles', input);
  },

  update(id: string, input: UpdateRoleInput): Promise<SystemRole> {
    return http.put<SystemRole>(`/system/roles/${encodeURIComponent(id)}`, input);
  },

  remove(id: string): Promise<DeleteEntityResult> {
    return http.delete<DeleteEntityResult>(`/system/roles/${encodeURIComponent(id)}`);
  },

  getPolicies(id: string): Promise<RolePoliciesData> {
    return http.get<RolePoliciesData>(
      `/system/roles/${encodeURIComponent(id)}/policies`,
    );
  },

  updatePolicies(id: string, permissions: string[]): Promise<SystemRole> {
    return http.put<SystemRole>(`/system/roles/${encodeURIComponent(id)}/policies`, {
      permissions,
    });
  },
};

export const menusApi = {
  listTree(params: MenuListParams = {}): Promise<MenuNode[]> {
    return http.get<MenuNode[]>('/system/menus', {
      query: {
        tree: 1,
        keyword: params.keyword,
        status: normalizeStatusParam(params.status),
      },
    });
  },

  listFlat(params: MenuListParams = {}): Promise<MenuNode[]> {
    return http.get<MenuNode[]>('/system/menus', {
      query: {
        keyword: params.keyword,
        status: normalizeStatusParam(params.status),
      },
    });
  },

  create(input: CreateMenuInput): Promise<MenuNode> {
    return http.post<MenuNode>('/system/menus', input);
  },

  update(id: string, input: UpdateMenuInput): Promise<MenuNode> {
    return http.put<MenuNode>(`/system/menus/${encodeURIComponent(id)}`, input);
  },

  remove(id: string): Promise<DeleteEntityResult> {
    return http.delete<DeleteEntityResult>(`/system/menus/${encodeURIComponent(id)}`);
  },
};

export const departmentsApi = {
  listTree(params: DepartmentListParams = {}): Promise<DepartmentNode[]> {
    return http.get<DepartmentNode[]>('/system/departments', {
      query: {
        tree: 1,
        keyword: params.keyword,
        status: normalizeStatusParam(params.status),
      },
    });
  },

  listFlat(params: DepartmentListParams = {}): Promise<DepartmentNode[]> {
    return http.get<DepartmentNode[]>('/system/departments', {
      query: {
        keyword: params.keyword,
        status: normalizeStatusParam(params.status),
      },
    });
  },

  create(input: CreateDepartmentInput): Promise<DepartmentNode> {
    return http.post<DepartmentNode>('/system/departments', input);
  },

  update(id: string, input: UpdateDepartmentInput): Promise<DepartmentNode> {
    return http.put<DepartmentNode>(
      `/system/departments/${encodeURIComponent(id)}`,
      input,
    );
  },

  remove(id: string): Promise<DeleteEntityResult> {
    return http.delete<DeleteEntityResult>(
      `/system/departments/${encodeURIComponent(id)}`,
    );
  },
};

export const dictsApi = {
  listTypes(params: DictTypeListParams = {}): Promise<DictType[]> {
    return http.get<DictType[]>('/system/dicts', {
      query: {
        keyword: params.keyword,
        status: normalizeStatusParam(params.status),
      },
    });
  },

  createType(input: CreateDictTypeInput): Promise<DictType> {
    return http.post<DictType>('/system/dicts', input);
  },

  updateType(id: string, input: UpdateDictTypeInput): Promise<DictType> {
    return http.put<DictType>(`/system/dicts/${encodeURIComponent(id)}`, input);
  },

  removeType(id: string): Promise<DeleteEntityResult> {
    return http.delete<DeleteEntityResult>(`/system/dicts/${encodeURIComponent(id)}`);
  },

  listItems(typeCode: string): Promise<DictItem[]> {
    return http.get<DictItem[]>(`/system/dicts/${encodeURIComponent(typeCode)}/items`);
  },

  createItem(typeCode: string, input: CreateDictItemInput): Promise<DictItem> {
    return http.post<DictItem>(
      `/system/dicts/${encodeURIComponent(typeCode)}/items`,
      input,
    );
  },

  updateItem(
    typeCode: string,
    itemId: string,
    input: UpdateDictItemInput,
  ): Promise<DictItem> {
    return http.put<DictItem>(
      `/system/dicts/${encodeURIComponent(typeCode)}/items/${encodeURIComponent(itemId)}`,
      input,
    );
  },

  removeItem(typeCode: string, itemId: string): Promise<DeleteEntityResult> {
    return http.delete<DeleteEntityResult>(
      `/system/dicts/${encodeURIComponent(typeCode)}/items/${encodeURIComponent(itemId)}`,
    );
  },
};

export const rbacApi = {
  getPolicies(): Promise<CasbinPoliciesSnapshot> {
    return http.get<CasbinPoliciesSnapshot>('/rbac/policies');
  },

  enforce(req: CasbinEnforceRequest): Promise<CasbinEnforceResult> {
    return http.post<CasbinEnforceResult>('/rbac/enforce', req);
  },
};

export const uploadsApi = {
  list(): Promise<UploadedFileRecord[]> {
    return http.get<UploadedFileRecord[]>('/uploads');
  },

  upload(file: File): Promise<UploadedFileRecord> {
    const formData = new FormData();
    formData.append('file', file);
    return http.upload<UploadedFileRecord>('/uploads', formData);
  },

  remove(id: string): Promise<DeleteEntityResult> {
    return http.delete<DeleteEntityResult>(`/uploads/${encodeURIComponent(id)}`);
  },
};

export const dashboardApi = {
  getWorkspaces(signal?: AbortSignal): Promise<WorkspaceMetadata[]> {
    return http.get<WorkspaceMetadata[]>('/dashboard/workspaces', { signal });
  },

  getSnapshot(
    filters: DashboardFilters,
    signal?: AbortSignal,
  ): Promise<DashboardSnapshot> {
    return http.get<DashboardSnapshot>('/dashboard/snapshot', {
      signal,
      query: {
        workspace: filters.workspace,
        environment: filters.environment,
        region: filters.region,
        days: filters.days,
      },
    });
  },
};
