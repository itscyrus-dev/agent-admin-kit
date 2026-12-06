import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAuth } from '@/auth';
import { useI18n } from '@/i18n';
import {
  ApiRequestError,
  fetchDashboardSnapshot,
  fetchWorkspaces,
  isAbortError,
  isRemoteApiEnabled,
} from '@/lib/api';
import {
  DEFAULT_FILTERS,
  DEFAULT_WORKSPACE,
  WORKSPACE_CATALOG,
  filtersEqual,
  getFilterKey,
  parseUrlState,
  serializeUrlState,
} from '@/lib/filters';
import type {
  DashboardFilters,
  DashboardSnapshot,
  DashboardView,
  WorkspaceMetadata,
} from '@/types/dashboard';

export interface DashboardDataState {
  view: DashboardView;
  workspaces: WorkspaceMetadata[];
  workspacesError: string | null;
  activeWorkspace: WorkspaceMetadata;
  filters: DashboardFilters;
  /** Strictly matches `filters`; null while fetching a new filter slice. */
  data: DashboardSnapshot | null;
  isInitialLoading: boolean;
  isRefreshing: boolean;
  error: string | null;
  refreshWarning: string | null;
  filterNotice: string | null;
  liveAnnouncement: string;
  setView: (view: DashboardView) => void;
  setFilters: (patch: Partial<DashboardFilters>) => void;
  resetFilters: () => void;
  refreshNow: () => void;
  dismissFilterNotice: () => void;
}

function replaceUrl(view: DashboardView, filters: DashboardFilters): void {
  const nextSearch = serializeUrlState(view, filters);
  if (window.location.search !== nextSearch) {
    window.history.replaceState(
      null,
      '',
      `${window.location.pathname}${nextSearch}${window.location.hash}`,
    );
  }
}

function pushUrl(view: DashboardView, filters: DashboardFilters): void {
  const nextSearch = serializeUrlState(view, filters);
  if (window.location.search !== nextSearch) {
    window.history.pushState(
      null,
      '',
      `${window.location.pathname}${nextSearch}${window.location.hash}`,
    );
  }
}

export function useDashboardData(): DashboardDataState {
  const { isAuthenticated, user } = useAuth();
  const { formatTimestamp, t } = useI18n();
  const authIdentity = isAuthenticated ? (user?.id ?? 'authed') : 'guest';
  const initialParsed = useMemo(() => parseUrlState(window.location.search), []);

  const [view, setViewState] = useState<DashboardView>(initialParsed.view);
  const [filters, setFiltersState] = useState<DashboardFilters>(initialParsed.filters);
  const [workspaces, setWorkspaces] = useState<WorkspaceMetadata[]>([
    ...WORKSPACE_CATALOG,
  ]);
  const [workspacesError, setWorkspacesError] = useState<string | null>(null);

  const [loadedPayload, setLoadedPayload] = useState<{
    key: string;
    snapshot: DashboardSnapshot;
  } | null>(null);

  const [isFetching, setIsFetching] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshWarning, setRefreshWarning] = useState<string | null>(null);
  const [urlNormalizedNotice, setUrlNormalizedNotice] = useState(
    initialParsed.wasNormalized,
  );
  const [customFilterNotice, setCustomFilterNotice] = useState<string | null>(null);
  const [liveAnnouncement, setLiveAnnouncement] = useState('');

  const abortRef = useRef<AbortController | null>(null);
  const requestSeqRef = useRef(0);
  const loadedKeyRef = useRef<string | null>(null);
  const viewRef = useRef(view);
  const filtersRef = useRef(filters);

  useEffect(() => {
    loadedKeyRef.current = loadedPayload?.key ?? null;
  }, [loadedPayload]);

  useEffect(() => {
    viewRef.current = view;
  }, [view]);

  useEffect(() => {
    filtersRef.current = filters;
  }, [filters]);

  const currentKey = useMemo(() => getFilterKey(filters), [filters]);
  const matchedData =
    loadedPayload && loadedPayload.key === currentKey ? loadedPayload.snapshot : null;

  useEffect(() => {
    if (initialParsed.wasNormalized) {
      replaceUrl(initialParsed.view, initialParsed.filters);
    }
  }, [initialParsed]);

  useEffect(() => {
    const handlePopState = () => {
      const parsed = parseUrlState(window.location.search);
      if (parsed.wasNormalized) {
        replaceUrl(parsed.view, parsed.filters);
      }
      setViewState(parsed.view);
      setFiltersState((prev) =>
        filtersEqual(prev, parsed.filters) ? prev : parsed.filters,
      );
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const loadWorkspaceCatalog = useCallback(
    (signal?: AbortSignal) => {
      fetchWorkspaces(signal)
        .then((list) => {
          if (signal?.aborted) return;
          setWorkspaces(list);
          setWorkspacesError(null);

          if (list.length > 0) {
            setFiltersState((prev) => {
              if (list.some((item) => item.id === prev.workspace)) return prev;
              const fallbackWorkspace = list[0];
              if (!fallbackWorkspace) return prev;
              const next: DashboardFilters = {
                ...prev,
                workspace: fallbackWorkspace.id,
              };
              replaceUrl(viewRef.current, next);
              setCustomFilterNotice(
                t('filters.workspaceFallback', {
                  id: prev.workspace,
                  name: fallbackWorkspace.name,
                }),
              );
              setLiveAnnouncement(
                t('announce.switchedWorkspace', {
                  name: fallbackWorkspace.name,
                }),
              );
              return next;
            });
          }
        })
        .catch((err: unknown) => {
          if (isAbortError(err)) return;
          const msg =
            err instanceof ApiRequestError ? err.message : t('error.workspaceCatalog');
          setWorkspacesError(msg);
        });
    },
    [t],
  );

  useEffect(() => {
    if (!isAuthenticated || !isRemoteApiEnabled()) return;
    const controller = new AbortController();
    loadWorkspaceCatalog(controller.signal);
    return () => controller.abort();
  }, [isAuthenticated, authIdentity, loadWorkspaceCatalog]);

  const activeWorkspace = useMemo<WorkspaceMetadata>(() => {
    if (matchedData?.workspace && matchedData.workspace.id === filters.workspace) {
      return matchedData.workspace;
    }
    const fromCatalog = workspaces.find((item) => item.id === filters.workspace);
    if (fromCatalog) return fromCatalog;
    return workspaces[0] ?? DEFAULT_WORKSPACE;
  }, [matchedData, workspaces, filters.workspace]);

  useEffect(() => {
    document.title = `${t(`nav.${view}.label`)} · ${activeWorkspace.name} · ${t('brand.name')}`;
  }, [view, activeWorkspace.name, t]);

  const executeFetch = useCallback(
    async (
      targetFilters: DashboardFilters,
      mode: 'filter-change' | 'manual-refresh',
    ) => {
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      const reqSeq = ++requestSeqRef.current;
      const targetKey = getFilterKey(targetFilters);
      const hasMatchingData = loadedKeyRef.current === targetKey;

      setIsFetching(true);
      if (!hasMatchingData) {
        setError(null);
      }
      if (mode === 'manual-refresh') {
        setRefreshWarning(null);
      }

      try {
        const snapshot = await fetchDashboardSnapshot(targetFilters, controller.signal);

        if (controller.signal.aborted || reqSeq !== requestSeqRef.current) {
          return;
        }

        setLoadedPayload({ key: targetKey, snapshot });
        setError(null);
        setRefreshWarning(null);
        setIsFetching(false);

        if (mode === 'manual-refresh') {
          setLiveAnnouncement(
            t('announce.refreshed', {
              time: formatTimestamp(snapshot.generatedAt),
            }),
          );
        } else {
          setLiveAnnouncement(
            t('announce.loaded', {
              workspace: snapshot.workspace.name,
              env: t(`filters.env.${targetFilters.environment}.label`),
              region: t(`filters.region.${targetFilters.region}.label`),
              days: t('filters.days.label', { days: targetFilters.days }),
            }),
          );
        }
      } catch (err: unknown) {
        if (isAbortError(err) || reqSeq !== requestSeqRef.current) {
          return;
        }
        const message =
          err instanceof ApiRequestError ? err.message : t('error.loadMetrics');

        setIsFetching(false);

        if (loadedKeyRef.current === targetKey) {
          setRefreshWarning(t('error.refreshFailed', { message }));
        } else {
          setError(message);
        }
      }
    },
    [formatTimestamp, t],
  );

  useEffect(() => {
    const controller = new AbortController();
    let cancelled = false;
    const targetKey = getFilterKey(filters);
    const reqSeq = ++requestSeqRef.current;

    fetchDashboardSnapshot(filters, controller.signal)
      .then((snapshot) => {
        if (cancelled || reqSeq !== requestSeqRef.current) return;
        setLoadedPayload({ key: targetKey, snapshot });
        setError(null);
        setRefreshWarning(null);
        setIsFetching(false);
      })
      .catch((err: unknown) => {
        if (cancelled || isAbortError(err) || reqSeq !== requestSeqRef.current) {
          return;
        }
        const message =
          err instanceof ApiRequestError ? err.message : t('error.loadMetrics');
        setIsFetching(false);
        setError(message);
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [filters, authIdentity, t]);

  const setView = useCallback(
    (nextView: DashboardView) => {
      setViewState((prev) => {
        if (prev === nextView) return prev;
        pushUrl(nextView, filtersRef.current);
        setLiveAnnouncement(
          t('announce.switchedView', { title: t(`nav.${nextView}.title`) }),
        );
        return nextView;
      });
    },
    [t],
  );

  const setFilters = useCallback((patch: Partial<DashboardFilters>) => {
    setFiltersState((prev) => {
      const next: DashboardFilters = {
        ...prev,
        ...patch,
      };
      if (filtersEqual(prev, next)) {
        return prev;
      }
      pushUrl(viewRef.current, next);
      setUrlNormalizedNotice(false);
      setCustomFilterNotice(null);
      return next;
    });
  }, []);

  const resetFilters = useCallback(() => {
    const defaultWorkspaceId = workspaces[0]?.id ?? DEFAULT_FILTERS.workspace;
    const next: DashboardFilters = {
      ...DEFAULT_FILTERS,
      workspace: defaultWorkspaceId,
    };
    pushUrl(viewRef.current, next);
    setUrlNormalizedNotice(false);
    setCustomFilterNotice(null);
    setFiltersState(next);
    setLiveAnnouncement(t('announce.resetFilters'));
  }, [workspaces, t]);

  const refreshNow = useCallback(() => {
    if (isRemoteApiEnabled() && workspacesError) {
      loadWorkspaceCatalog();
    }
    void executeFetch(filtersRef.current, 'manual-refresh');
  }, [executeFetch, workspacesError, loadWorkspaceCatalog]);

  const dismissFilterNotice = useCallback(() => {
    setUrlNormalizedNotice(false);
    setCustomFilterNotice(null);
  }, []);

  const filterNotice =
    customFilterNotice ?? (urlNormalizedNotice ? t('filters.urlNormalized') : null);

  const isInitialLoading = isFetching && matchedData === null;
  const isRefreshing = isFetching && matchedData !== null;

  return {
    view,
    workspaces,
    workspacesError,
    activeWorkspace,
    filters,
    data: matchedData,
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
  };
}
