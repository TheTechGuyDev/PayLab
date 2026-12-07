'use client';

import { useCallback, useEffect, useState } from 'react';
import { api, errorText, session } from './api';
import { demoAdmin, demoGet } from './demo';

/** Load data from the API, or from sample data in demo mode. */
export function useApi<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    if (!path) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    const load = session.isDemo()
      ? Promise.resolve((path.startsWith('/admin') ? demoAdmin(path) : demoGet(path)) as T)
      : api<T>(path);
    load
      .then((d) => !cancelled && setData(d))
      .catch((e) => !cancelled && setError(errorText(e)))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [path, tick]);

  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { data, error, loading, reload };
}

/** Run a change against the API; in demo mode, pretend it worked and return the demo value. */
export async function mutate<T>(path: string, body: unknown, demoResult: T, method = 'POST'): Promise<T> {
  if (session.isDemo()) {
    await new Promise((r) => setTimeout(r, 400));
    return demoResult;
  }
  return api<T>(path, { method, body });
}

/** Load a cursor-paged list and append more pages on demand. */
export function usePaged<T extends { id: string }>(path: string | null) {
  const first = useApi<{ data: T[]; has_more: boolean; next_cursor: string | null }>(path);
  const [extra, setExtra] = useState<T[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);

  useEffect(() => {
    setExtra([]);
    setCursor(first.data?.next_cursor ?? null);
    setMore(first.data?.has_more ?? false);
  }, [first.data]);

  const loadMore = useCallback(async () => {
    if (!path || !cursor) return;
    setLoadingMore(true);
    try {
      const sep = path.includes('?') ? '&' : '?';
      const next = await api<{ data: T[]; has_more: boolean; next_cursor: string | null }>(`${path}${sep}cursor=${encodeURIComponent(cursor)}`);
      setExtra((e) => [...e, ...next.data]);
      setCursor(next.next_cursor);
      setMore(next.has_more);
    } finally {
      setLoadingMore(false);
    }
  }, [path, cursor]);

  return { rows: [...(first.data?.data ?? []), ...extra], loading: first.loading, error: first.error, reload: first.reload, hasMore: more, loadMore, loadingMore };
}
