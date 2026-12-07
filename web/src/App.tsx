import { Suspense, lazy } from 'react';
import { ForbiddenState, useAccess, useAuth } from '@/auth';
import { EnterReveal, PageReveal } from '@/components/common/MotionPrimitives';
import {
  BlockingError,
  EmptySliceBanner,
  PageSkeleton,
  RefreshWarning,
} from '@/components/common/PageFeedback';
import { FilterNotices } from '@/components/filters/FilterNotices';
import { FilterToolbar } from '@/components/filters/FilterToolbar';
import { AdminShell } from '@/components/shell/AdminShell';
import { useDashboardData } from '@/hooks/useDashboardData';
import { useI18n } from '@/i18n';
import { DEFAULT_VIEW, getRequiredPermission } from '@/lib/navigation';
import { OverviewPage } from '@/pages/OverviewPage';
import type { DashboardView } from '@/types/dashboard';

const FIXED_VIEWPORT_VIEWS = new Set<DashboardView>([
  'system-users',
  'system-roles',
  'system-menus',
  'system-departments',
  // <demos-only>
  'kit-table',
  // </demos-only>
]);

const LazyAnalyticsPage = lazy(() =>
  import('@/pages/AnalyticsPage').then((m) => ({ default: m.AnalyticsPage })),
);
const LazyProfilePage = lazy(() =>
  import('@/pages/ProfilePage').then((m) => ({ default: m.ProfilePage })),
);
const LazySystemUsersPage = lazy(() =>
  import('@/pages/system/SystemUsersPage').then((m) => ({
    default: m.SystemUsersPage,
  })),
);
const LazySystemRolesPage = lazy(() =>
  import('@/pages/system/SystemRolesPage').then((m) => ({
    default: m.SystemRolesPage,
  })),
);
const LazySystemMenusPage = lazy(() =>
  import('@/pages/system/SystemMenusPage').then((m) => ({
    default: m.SystemMenusPage,
  })),
);
const LazySystemDepartmentsPage = lazy(() =>
  import('@/pages/system/SystemDepartmentsPage').then((m) => ({
    default: m.SystemDepartmentsPage,
  })),
);
// <demos-only>
const LazyComponentsKitPage = lazy(() =>
  import('@/pages/demos/ComponentsKitPage').then((m) => ({
    default: m.ComponentsKitPage,
  })),
);
const LazyKitFormsPage = lazy(() =>
  import('@/pages/demos/KitFormsPage').then((m) => ({
    default: m.KitFormsPage,
  })),
);
const LazyKitInputsPage = lazy(() =>
  import('@/pages/demos/KitInputsPage').then((m) => ({
    default: m.KitInputsPage,
  })),
);
const LazyKitChartsPage = lazy(() =>
  import('@/pages/demos/KitChartsPage').then((m) => ({
    default: m.KitChartsPage,
  })),
);
const LazyKitTablePage = lazy(() =>
  import('@/pages/demos/KitTablePage').then((m) => ({
    default: m.KitTablePage,
  })),
);
const LazyKitDisplayPage = lazy(() =>
  import('@/pages/demos/KitDisplayPage').then((m) => ({
    default: m.KitDisplayPage,
  })),
);
const LazyKitOverlaysPage = lazy(() =>
  import('@/pages/demos/KitOverlaysPage').then((m) => ({
    default: m.KitOverlaysPage,
  })),
);
const LazyKitUploadPage = lazy(() =>
  import('@/pages/demos/KitUploadPage').then((m) => ({
    default: m.KitUploadPage,
  })),
);
const LazyAccessControlDemoPage = lazy(() =>
  import('@/pages/demos/AccessControlDemoPage').then((m) => ({
    default: m.AccessControlDemoPage,
  })),
);
// </demos-only>

export function App() {
  const { t } = useI18n();
  const { isAuthenticated, isBootstrapping } = useAuth();
  const { hasPermission } = useAccess();
  const {
    view,
    workspaces,
    workspacesError,
    activeWorkspace,
    filters,
    data,
    isInitialLoading,
    isRefreshing,
    error,
    refreshWarning,
    filterNotice,
    liveAnnouncement,
    setView,
    setFilters,
    resetFilters,
    refreshNow,
    dismissFilterNotice,
  } = useDashboardData();

  const envLabel = t(`filters.env.${filters.environment}.label`);
  const regionLabel = t(`filters.region.${filters.region}.label`);
  const daysLabel = t('filters.days.label', { days: filters.days });
  const contextSummary = `${activeWorkspace.name} · ${envLabel} · ${regionLabel} · ${daysLabel}`;

  const isDashboardView = view === 'overview' || view === 'analytics';
  const requiredPermission = getRequiredPermission(view);
  const isForbidden =
    isAuthenticated &&
    requiredPermission !== undefined &&
    !hasPermission(requiredPermission);
  const isFixedViewport =
    !isBootstrapping && !isForbidden && FIXED_VIEWPORT_VIEWS.has(view);

  const isEmptySlice =
    data !== null &&
    data.overview.activeUsers === 0 &&
    data.timeSeries.length === 0 &&
    data.users.length === 0;

  const renderContent = () => {
    if (isBootstrapping) {
      return (
        <EnterReveal y={8}>
          <PageSkeleton />
        </EnterReveal>
      );
    }

    if (isForbidden && requiredPermission) {
      return (
        <PageReveal viewKey={`forbidden-${view}`}>
          <ForbiddenState
            permission={requiredPermission}
            title={t('forbidden.title')}
            description={t('forbidden.desc')}
            actionLabel={t('forbidden.backToOverview')}
            onBackToOverview={() => setView(DEFAULT_VIEW)}
          />
        </PageReveal>
      );
    }

    if (!isDashboardView) {
      return (
        <PageReveal
          viewKey={view}
          className={isFixedViewport ? 'gap-3 md:min-h-0 md:flex-1' : undefined}
        >
          <Suspense fallback={<PageSkeleton />}>
            {view === 'profile' ? <LazyProfilePage /> : null}
            {view === 'system-users' ? <LazySystemUsersPage /> : null}
            {view === 'system-roles' ? <LazySystemRolesPage /> : null}
            {view === 'system-menus' ? <LazySystemMenusPage /> : null}
            {view === 'system-departments' ? <LazySystemDepartmentsPage /> : null}
            {/* <demos-only> */}
            {view === 'components' ? (
              <LazyComponentsKitPage onNavigate={setView} />
            ) : null}
            {view === 'kit-forms' ? <LazyKitFormsPage /> : null}
            {view === 'kit-inputs' ? <LazyKitInputsPage /> : null}
            {view === 'kit-charts' ? <LazyKitChartsPage /> : null}
            {view === 'kit-table' ? <LazyKitTablePage /> : null}
            {view === 'kit-display' ? <LazyKitDisplayPage /> : null}
            {view === 'kit-overlays' ? <LazyKitOverlaysPage /> : null}
            {view === 'kit-upload' ? <LazyKitUploadPage /> : null}
            {view === 'access-demo' ? <LazyAccessControlDemoPage /> : null}
            {/* </demos-only> */}
          </Suspense>
        </PageReveal>
      );
    }

    if (error && !data) {
      return (
        <BlockingError
          message={error}
          contextSummary={contextSummary}
          onRetry={refreshNow}
          onReset={resetFilters}
        />
      );
    }

    if (isInitialLoading || !data) {
      return (
        <EnterReveal y={8}>
          <PageSkeleton />
        </EnterReveal>
      );
    }

    return (
      <PageReveal viewKey={view}>
        {isEmptySlice ? (
          <EmptySliceBanner
            contextSummary={contextSummary}
            canWiden={filters.region !== 'all'}
            onWiden={() => setFilters({ region: 'all' })}
          />
        ) : null}

        {view === 'overview' ? <OverviewPage data={data} onNavigate={setView} /> : null}

        {view === 'analytics' ? (
          <Suspense fallback={<PageSkeleton />}>
            <LazyAnalyticsPage data={data} />
          </Suspense>
        ) : null}
      </PageReveal>
    );
  };

  return (
    <AdminShell
      activeView={view}
      filters={filters}
      isInitialLoading={isDashboardView ? isInitialLoading : isBootstrapping}
      isRefreshing={isDashboardView ? isRefreshing : false}
      liveAnnouncement={liveAnnouncement}
      onSelectView={setView}
      onChangeFilters={setFilters}
      onResetFilters={resetFilters}
      onRefresh={refreshNow}
      fixedViewport={isFixedViewport}
    >
      {isDashboardView && !isForbidden ? (
        <>
          <EnterReveal y={8}>
            <FilterToolbar
              workspaces={workspaces}
              activeWorkspace={activeWorkspace}
              filters={filters}
              onChange={setFilters}
              onReset={resetFilters}
            />
          </EnterReveal>

          <FilterNotices
            filters={filters}
            filterNotice={filterNotice}
            workspacesError={workspacesError}
            onDismissNotice={dismissFilterNotice}
          />

          {refreshWarning && data ? (
            <RefreshWarning
              message={refreshWarning}
              snapshotAt={data.generatedAt}
              onRetry={refreshNow}
            />
          ) : null}
        </>
      ) : null}

      {renderContent()}
    </AdminShell>
  );
}

export default App;
