import { MotionConfig } from 'motion/react';
import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from 'react';
import { useAccess, useAuth } from '@/auth';
import { useToast } from '@/components/common/toastContext';
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar';
import { Spinner } from '@/components/ui/spinner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { useShellShortcuts } from '@/hooks/useShellShortcuts';
import { useThemeMode } from '@/hooks/useThemeMode';
import { useI18n } from '@/i18n';
import { APP_PREFERENCES } from '@/lib/appPreferences';
import { DEFAULT_VIEW, NAV_ITEMS } from '@/lib/navigation';
import {
  closeOpenTabs,
  ensureTabOpen,
  setTabPinned,
  type CloseTabScope,
} from '@/lib/openTabs';
import type { DashboardFilters, DashboardView } from '@/types/dashboard';
import { LoginPage } from './LoginPage';
import { OpenTabsBar } from './OpenTabsBar';
import { SidebarNav } from './SidebarNav';
import { TopBar } from './TopBar';

const LazyGlobalSearchDialog = lazy(() =>
  import('./GlobalSearchDialog').then((m) => ({
    default: m.GlobalSearchDialog,
  })),
);
const LazyLockScreenDialog = lazy(() =>
  import('./LockScreenDialog').then((m) => ({ default: m.LockScreenDialog })),
);
const LazyLockScreenOverlay = lazy(() =>
  import('./LockScreenOverlay').then((m) => ({ default: m.LockScreenOverlay })),
);
const LazyPreferencesDrawer = lazy(() =>
  import('./PreferencesDrawer').then((m) => ({ default: m.PreferencesDrawer })),
);

interface AdminShellProps {
  activeView: DashboardView;
  filters: DashboardFilters;
  isInitialLoading: boolean;
  isRefreshing: boolean;
  liveAnnouncement: string;
  onSelectView: (view: DashboardView) => void;
  onChangeFilters: (patch: Partial<DashboardFilters>) => void;
  onResetFilters: () => void;
  onRefresh: () => void;
  /** Lock main canvas to viewport height on desktop so list pages scroll inside their table. */
  fixedViewport?: boolean;
  children: ReactNode;
}

const SIDEBAR_DIMENSIONS = {
  '--sidebar-width': '14rem',
  '--sidebar-width-icon': 'calc(3.5rem + 1px)',
} as CSSProperties;

const MAIN_CONTENT_STYLE: CSSProperties = {
  paddingBottom: 'max(1.75rem, env(safe-area-inset-bottom, 0px))',
};

export function AdminShell({
  activeView,
  filters,
  isInitialLoading,
  isRefreshing,
  liveAnnouncement,
  onSelectView,
  onChangeFilters,
  onResetFilters,
  onRefresh,
  fixedViewport = false,
  children,
}: AdminShellProps) {
  const { t } = useI18n();
  const {
    theme,
    themePreference,
    palette,
    radius,
    fontSize,
    darkSidebar,
    darkHeader,
    colorWeak,
    grayMode,
    hasCustomPreferences,
    setThemePreference,
    cycleThemePreference,
    setPalette,
    setRadius,
    setFontSize,
    setDarkSidebar,
    setDarkHeader,
    setColorWeak,
    setGrayMode,
    resetPreferences,
  } = useThemeMode();
  const { showToast, clearToasts } = useToast();
  const {
    user,
    isAuthenticated,
    isBootstrapping,
    signedOut,
    lockPasscode,
    rememberedAccount,
    isBlocked,
    login,
    logout,
    lock,
    unlock,
  } = useAuth();
  const { roles, hasPermission } = useAccess();

  const userName = user?.name ?? t('brand.name');
  const userEmail = user?.email ?? rememberedAccount;
  const roleBadge = useMemo(() => {
    if (roles.includes('super')) return t('login.preset.super');
    if (roles.includes('admin')) return t('login.preset.admin');
    if (roles.includes('viewer')) return t('login.preset.viewer');
    return roles[0] ?? t('account.roleOwner');
  }, [roles, t]);

  const allowedViews = useMemo<ReadonlySet<DashboardView> | undefined>(() => {
    if (!isAuthenticated && isBootstrapping) {
      return undefined;
    }
    const allowed = new Set<DashboardView>();
    for (const item of NAV_ITEMS) {
      if (!item.permission || hasPermission(item.permission)) {
        allowed.add(item.id);
      }
    }
    return allowed;
  }, [hasPermission, isAuthenticated, isBootstrapping]);

  const [openTabs, setOpenTabs] = useState<DashboardView[]>(() =>
    ensureTabOpen([], activeView),
  );
  const [pinnedTabs, setPinnedTabs] = useState<DashboardView[]>([DEFAULT_VIEW]);
  const [isMaximized, setIsMaximized] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchMounted, setSearchMounted] = useState(false);
  const [lockDialogOpen, setLockDialogOpen] = useState(false);
  const [lockMounted, setLockMounted] = useState(false);
  const [preferencesOpen, setPreferencesOpen] = useState(false);
  const [preferencesMounted, setPreferencesMounted] = useState(false);

  const openPreferences = useCallback(() => {
    setPreferencesMounted(true);
    setPreferencesOpen(true);
  }, []);

  const visibleTabs = useMemo(
    () => ensureTabOpen(openTabs, activeView),
    [openTabs, activeView],
  );

  const tabStateRef = useRef({
    openTabs: visibleTabs,
    pinnedTabs,
    activeView,
  });

  useEffect(() => {
    tabStateRef.current = { openTabs: visibleTabs, pinnedTabs, activeView };
  }, [visibleTabs, pinnedTabs, activeView]);

  const handleSelectView = useCallback(
    (nextView: DashboardView) => {
      setOpenTabs((prev) => ensureTabOpen(prev, nextView));
      onSelectView(nextView);
    },
    [onSelectView],
  );

  const openSearch = useCallback(() => {
    setSearchMounted(true);
    setSearchOpen(true);
  }, []);

  const toggleSearch = useCallback(() => {
    setSearchMounted(true);
    setSearchOpen((prev) => !prev);
  }, []);

  const openLockDialog = useCallback(() => {
    setLockMounted(true);
    setLockDialogOpen(true);
  }, []);

  const exitMaximize = useCallback(() => {
    setIsMaximized(false);
  }, []);

  useShellShortcuts({
    disabled: isBlocked,
    isMaximized,
    hasModalOpen: searchOpen || lockDialogOpen,
    onToggleSearch: toggleSearch,
    onOpenLock: openLockDialog,
    onExitMaximize: exitMaximize,
  });

  const handleCloseTabs = useCallback(
    (anchor: DashboardView, scope: CloseTabScope) => {
      const current = tabStateRef.current;
      const { nextTabs, nextActiveView } = closeOpenTabs(
        current.openTabs,
        current.pinnedTabs,
        current.activeView,
        anchor,
        scope,
      );
      setOpenTabs(nextTabs);
      if (nextActiveView !== current.activeView) {
        onSelectView(nextActiveView);
      }
    },
    [onSelectView],
  );

  const handleTogglePin = useCallback((target: DashboardView) => {
    const current = tabStateRef.current;
    const { nextTabs, nextPinnedTabs } = setTabPinned(
      current.openTabs,
      current.pinnedTabs,
      target,
    );
    setOpenTabs(nextTabs);
    setPinnedTabs(nextPinnedTabs);
  }, []);

  const handleToggleMaximize = useCallback(() => {
    setIsMaximized((prev) => !prev);
  }, []);

  const handleCopyLink = useCallback(() => {
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(window.location.href).then(() => {
        showToast({
          variant: 'success',
          title: t('toast.linkCopiedTitle'),
          description: t('toast.linkCopiedDescription'),
          duration: 3000,
        });
      });
    }
  }, [showToast, t]);

  const handleLock = useCallback(
    (passcode: string) => {
      setLockDialogOpen(false);
      setSearchOpen(false);
      clearToasts();
      lock(passcode);
    },
    [clearToasts, lock],
  );

  const handleSignOut = useCallback(() => {
    setSearchOpen(false);
    setLockDialogOpen(false);
    clearToasts();
    void logout();
  }, [clearToasts, logout]);

  const handleLogin = useCallback(
    async (payload: { username: string; password: string; remember: boolean }) => {
      const profile = await login(payload);
      setOpenTabs((prev) => ensureTabOpen(prev, DEFAULT_VIEW));
      onSelectView(DEFAULT_VIEW);
      showToast({
        variant: 'success',
        placement: 'top-right',
        title: t('toast.signedInTitle'),
        description: t('toast.signedInDescription', {
          name: profile.name,
        }),
        duration: 4000,
      });
    },
    [login, onSelectView, showToast, t],
  );

  const allowPreferencesDrawer = APP_PREFERENCES.enablePreferencesDrawer;
  const allowThemeToggle =
    APP_PREFERENCES.enablePreferencesDrawer || APP_PREFERENCES.allowThemeToggle;

  const preferencesDrawerNode =
    allowPreferencesDrawer && preferencesMounted ? (
      <Suspense fallback={null}>
        <LazyPreferencesDrawer
          open={preferencesOpen}
          onOpenChange={setPreferencesOpen}
          theme={theme}
          themePreference={themePreference}
          palette={palette}
          radius={radius}
          fontSize={fontSize}
          darkSidebar={darkSidebar}
          darkHeader={darkHeader}
          colorWeak={colorWeak}
          grayMode={grayMode}
          hasCustomPreferences={hasCustomPreferences}
          onChangeThemePreference={setThemePreference}
          onChangePalette={setPalette}
          onChangeRadius={setRadius}
          onChangeFontSize={setFontSize}
          onChangeDarkSidebar={setDarkSidebar}
          onChangeDarkHeader={setDarkHeader}
          onChangeColorWeak={setColorWeak}
          onChangeGrayMode={setGrayMode}
          onResetPreferences={resetPreferences}
          isMaximized={isMaximized}
          onToggleMaximize={signedOut ? undefined : handleToggleMaximize}
        />
      </Suspense>
    ) : null;

  if (signedOut && !isBootstrapping) {
    return (
      <MotionConfig reducedMotion="user">
        <TooltipProvider delayDuration={150}>
          <LoginPage
            defaultAccount={rememberedAccount}
            themePreference={themePreference}
            onCycleTheme={allowThemeToggle ? cycleThemePreference : undefined}
            onOpenPreferences={allowPreferencesDrawer ? openPreferences : undefined}
            onLogin={handleLogin}
          />
          {preferencesDrawerNode}
        </TooltipProvider>
      </MotionConfig>
    );
  }

  if (isBootstrapping || !isAuthenticated) {
    return (
      <MotionConfig reducedMotion="user">
        <div
          aria-busy="true"
          className="flex h-dvh w-full items-center justify-center bg-background text-muted-foreground"
        >
          <Spinner aria-hidden="true" className="size-5" />
        </div>
      </MotionConfig>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
      <TooltipProvider delayDuration={150}>
        <SidebarProvider
          defaultOpen
          inert={isBlocked || undefined}
          data-maximized={isMaximized ? 'true' : 'false'}
          style={SIDEBAR_DIMENSIONS}
          className="h-dvh min-h-0 w-full min-w-0 overflow-hidden bg-background text-foreground"
        >
          <a href="#main-content" className="skip-link visually-hidden">
            {t('common.skipToContent')}
          </a>

          <div
            role="status"
            aria-live="polite"
            aria-atomic="true"
            className="visually-hidden"
          >
            {liveAnnouncement}
          </div>

          {isMaximized ? null : (
            <SidebarNav
              activeView={activeView}
              allowedViews={allowedViews}
              onSelectView={handleSelectView}
            />
          )}

          <div className="flex min-h-0 min-w-0 flex-1 flex-col">
            {isMaximized ? null : (
              <TopBar
                activeView={activeView}
                filters={filters}
                isInitialLoading={isInitialLoading}
                isRefreshing={isRefreshing}
                themePreference={themePreference}
                userName={userName}
                userEmail={userEmail}
                roleBadge={roleBadge}
                onSelectView={handleSelectView}
                onRefresh={onRefresh}
                onCycleTheme={allowThemeToggle ? cycleThemePreference : undefined}
                onOpenPreferences={allowPreferencesDrawer ? openPreferences : undefined}
                onOpenSearch={openSearch}
                onOpenLock={openLockDialog}
                onSignOut={handleSignOut}
              />
            )}

            <OpenTabsBar
              openTabs={visibleTabs}
              pinnedTabs={pinnedTabs}
              activeView={activeView}
              filters={filters}
              isInitialLoading={isInitialLoading}
              isRefreshing={isRefreshing}
              isMaximized={isMaximized}
              onSelectView={handleSelectView}
              onCloseTabs={handleCloseTabs}
              onTogglePin={handleTogglePin}
              onRefresh={onRefresh}
              onToggleMaximize={handleToggleMaximize}
            />

            <SidebarInset
              id="main-content"
              tabIndex={-1}
              className={
                fixedViewport
                  ? 'min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain bg-background outline-none md:overflow-hidden'
                  : 'min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain bg-background outline-none'
              }
            >
              <div
                className={
                  fixedViewport
                    ? 'flex w-full min-w-0 flex-col gap-3 px-3 py-3 sm:px-4 sm:py-3.5 md:min-h-0 md:flex-1 md:overflow-hidden'
                    : 'flex w-full min-w-0 flex-col gap-4 px-3 py-3.5 sm:px-5 sm:py-5'
                }
                style={fixedViewport ? undefined : MAIN_CONTENT_STYLE}
              >
                {children}
              </div>
            </SidebarInset>
          </div>
        </SidebarProvider>

        {searchMounted ? (
          <Suspense fallback={null}>
            <LazyGlobalSearchDialog
              open={searchOpen}
              onOpenChange={setSearchOpen}
              activeView={activeView}
              allowedViews={allowedViews}
              filters={filters}
              themePreference={themePreference}
              isMaximized={isMaximized}
              onSelectView={handleSelectView}
              onChangeFilters={onChangeFilters}
              onResetFilters={onResetFilters}
              onRefresh={onRefresh}
              onCycleTheme={allowThemeToggle ? cycleThemePreference : undefined}
              onOpenLock={openLockDialog}
              onToggleMaximize={handleToggleMaximize}
              onCopyLink={handleCopyLink}
            />
          </Suspense>
        ) : null}

        {lockMounted ? (
          <Suspense fallback={null}>
            <LazyLockScreenDialog
              open={lockDialogOpen}
              onOpenChange={setLockDialogOpen}
              userName={userName}
              onLock={handleLock}
            />
          </Suspense>
        ) : null}

        {lockPasscode !== null ? (
          <Suspense fallback={null}>
            <LazyLockScreenOverlay
              userName={userName}
              expectedPasscode={lockPasscode}
              onUnlock={unlock}
            />
          </Suspense>
        ) : null}

        {preferencesDrawerNode}
      </TooltipProvider>
    </MotionConfig>
  );
}
