import {
  buildApiDashboardSnapshot,
  WORKSPACE_CATALOG,
} from '@server/lib/dashboardData';

export const dashboardService = {
  listWorkspaces: () => [...WORKSPACE_CATALOG],
  getSnapshot: buildApiDashboardSnapshot,
};
