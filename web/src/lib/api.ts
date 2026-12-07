'use client';

/** Talks to the PayLab API. The dashboard uses a session token, never a secret key. */

export const API_URL = (process.env.NEXT_PUBLIC_API_URL ?? 'https://paylab-api.fly.dev').replace(/\/$/, '');

const TOKEN = 'paylab-token';
const DEMO = 'paylab-demo';

function store() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export const session = {
  token: () => store()?.getItem(TOKEN) ?? null,
  setToken: (t: string) => {
    store()?.setItem(TOKEN, t);
    store()?.removeItem(DEMO);
  },
  isDemo: () => store()?.getItem(DEMO) === '1',
  startDemo: () => {
    store()?.setItem(DEMO, '1');
    store()?.removeItem(TOKEN);
  },
  clear: () => {
    store()?.removeItem(TOKEN);
    store()?.removeItem(DEMO);
  },
};

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly param?: string | null,
  ) {
    super(message);
  }
}

export async function api<T = unknown>(path: string, opts: { method?: string; body?: unknown; auth?: boolean } = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
  const token = session.token();
  if (opts.auth !== false && token) headers.Authorization = `Bearer ${token}`;
  let res: Response;
  try {
    res = await fetch(`${API_URL}${path}`, { method: opts.method ?? 'GET', headers, body: opts.body === undefined ? undefined : JSON.stringify(opts.body) });
  } catch {
    throw new ApiError(0, 'network_error', 'Could not reach the PayLab API. Check your connection, or try the demo.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const e = (data as { error?: { code?: string; message?: string; param?: string } }).error ?? {};
    if (res.status === 401 && opts.auth !== false) session.clear();
    throw new ApiError(res.status, e.code ?? 'error', e.message ?? `Request failed (${res.status}).`, e.param);
  }
  return data as T;
}

export const errorText = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong.');
