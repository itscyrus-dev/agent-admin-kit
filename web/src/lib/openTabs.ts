import type { DashboardView } from '@shared/dashboard';
import { DEFAULT_VIEW } from './navigation';

/** Ensures overview stays pinned at index 0 and appends the active view once without duplicates. */
export function ensureTabOpen(
  tabs: readonly DashboardView[],
  view: DashboardView,
): DashboardView[] {
  const withoutOverview = tabs.filter((item) => item !== DEFAULT_VIEW);
  const normalized: DashboardView[] = [DEFAULT_VIEW, ...withoutOverview];
  if (normalized.includes(view)) {
    return normalized.length === tabs.length &&
      normalized.every((item, idx) => item === tabs[idx])
      ? (tabs as DashboardView[])
      : normalized;
  }
  return [...normalized, view];
}

export interface CloseTabResult {
  nextTabs: DashboardView[];
  nextActiveView: DashboardView;
}

export type CloseTabScope = 'current' | 'left' | 'right' | 'others' | 'all';

export function getClosableTabs(
  tabs: readonly DashboardView[],
  pinnedTabs: readonly DashboardView[],
  anchor: DashboardView,
  scope: CloseTabScope,
): DashboardView[] {
  const anchorIndex = tabs.indexOf(anchor);
  if (anchorIndex === -1) return [];

  return tabs.filter((view, index) => {
    if (view === DEFAULT_VIEW || pinnedTabs.includes(view)) return false;
    switch (scope) {
      case 'current':
        return index === anchorIndex;
      case 'left':
        return index < anchorIndex;
      case 'right':
        return index > anchorIndex;
      case 'others':
        return index !== anchorIndex;
      case 'all':
        return true;
    }
  });
}

export function closeOpenTabs(
  tabs: readonly DashboardView[],
  pinnedTabs: readonly DashboardView[],
  activeView: DashboardView,
  anchor: DashboardView,
  scope: CloseTabScope,
): CloseTabResult {
  const closing = new Set(getClosableTabs(tabs, pinnedTabs, anchor, scope));
  const nextTabs = ensureTabOpen(
    tabs.filter((view) => !closing.has(view)),
    DEFAULT_VIEW,
  );
  if (nextTabs.includes(activeView)) return { nextTabs, nextActiveView: activeView };

  const activeIndex = tabs.indexOf(activeView);
  const nextActiveView =
    tabs.slice(activeIndex + 1).find((view) => !closing.has(view)) ??
    tabs
      .slice(0, activeIndex)
      .reverse()
      .find((view) => !closing.has(view)) ??
    DEFAULT_VIEW;
  return { nextTabs, nextActiveView };
}

export function setTabPinned(
  tabs: readonly DashboardView[],
  pinnedTabs: readonly DashboardView[],
  target: DashboardView,
): { nextTabs: DashboardView[]; nextPinnedTabs: DashboardView[] } {
  const nextPinnedTabs = ensureTabOpen(pinnedTabs, DEFAULT_VIEW);
  if (target === DEFAULT_VIEW || !tabs.includes(target)) {
    return { nextTabs: [...tabs], nextPinnedTabs };
  }

  const wasPinned = nextPinnedTabs.includes(target);
  const updatedPins = wasPinned
    ? nextPinnedTabs.filter((view) => view !== target)
    : [...nextPinnedTabs, target];
  const unpinnedTabs = tabs.filter(
    (view) => view !== target && !updatedPins.includes(view),
  );

  return {
    nextTabs: wasPinned
      ? [...updatedPins, target, ...unpinnedTabs]
      : [...updatedPins, ...unpinnedTabs],
    nextPinnedTabs: updatedPins,
  };
}
