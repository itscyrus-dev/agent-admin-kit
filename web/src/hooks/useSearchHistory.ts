import { useCallback, useState } from 'react';
import type { DashboardView } from '@shared/dashboard';
import { isDashboardView } from '@/lib/navigation';

const HISTORY_KEY = 'react-admin-search-history';
const MAX_HISTORY = 5;

function readHistory(): DashboardView[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (id): id is DashboardView => typeof id === 'string' && isDashboardView(id),
    );
  } catch {
    return [];
  }
}

export function useSearchHistory() {
  const [history, setHistory] = useState<DashboardView[]>(readHistory);

  const pushHistory = useCallback((view: DashboardView) => {
    setHistory((prev) => {
      const next = [view, ...prev.filter((id) => id !== view)].slice(0, MAX_HISTORY);
      try {
        window.localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }, []);

  const clearHistory = useCallback(() => {
    setHistory([]);
    try {
      window.localStorage.removeItem(HISTORY_KEY);
    } catch {
      // Ignore storage errors
    }
  }, []);

  return { history, pushHistory, clearHistory };
}
