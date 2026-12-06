import type {
  DashboardFilters,
  DashboardSnapshot,
  WorkspaceMetadata,
} from '@shared/dashboard';
import { dashboardApi } from './adminApi';
import { WORKSPACE_CATALOG } from './filters';
import { HttpApiError, getAccessToken, isAbortError } from './http';
import { buildMockDashboardSnapshot } from './mockData';

export { isAbortError };

export class ApiRequestError extends Error {
  readonly status: number | null;
  readonly isNetworkError: boolean;

  constructor(message: string, status: number | null = null, isNetworkError = false) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
    this.isNetworkError = isNetworkError;
  }
}

export function isRemoteApiEnabled(): boolean {
  return Boolean(getAccessToken());
}

export async function fetchWorkspaces(
  signal?: AbortSignal,
): Promise<WorkspaceMetadata[]> {
  if (!getAccessToken()) {
    return [...WORKSPACE_CATALOG];
  }

  try {
    const list = await dashboardApi.getWorkspaces(signal);
    return list.length > 0 ? list : [...WORKSPACE_CATALOG];
  } catch (error) {
    if (isAbortError(error)) {
      throw error;
    }
    if (error instanceof HttpApiError) {
      if (error.isNetworkError || error.status === 401 || error.status === 403) {
        return [...WORKSPACE_CATALOG];
      }
      throw new ApiRequestError(error.message, error.status, error.isNetworkError);
    }
    return [...WORKSPACE_CATALOG];
  }
}

export async function fetchDashboardSnapshot(
  filters: DashboardFilters,
  signal?: AbortSignal,
): Promise<DashboardSnapshot> {
  if (!getAccessToken()) {
    return buildMockDashboardSnapshot(filters);
  }

  try {
    const snapshot = await dashboardApi.getSnapshot(filters, signal);
    return {
      ...snapshot,
      dataSource: 'api',
    };
  } catch (error) {
    if (isAbortError(error)) {
      throw error;
    }
    if (error instanceof HttpApiError) {
      if (error.isNetworkError || error.status === 401) {
        return buildMockDashboardSnapshot(filters);
      }
      throw new ApiRequestError(error.message, error.status, error.isNetworkError);
    }
    throw new ApiRequestError('Unexpected dashboard payload structure.');
  }
}
