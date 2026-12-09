// Talks to the school portal's app API (docs/app-api.md in the repository root).
// Every call after choosing a school goes to /s/<code>/api/app/v1/...; signed-in
// calls carry the session token as "Authorization: Bearer <token>".
import Constants from 'expo-constants';
import { Platform } from 'react-native';

// The web version is served by the portal itself (/app), so it calls the same site.
export const SERVER = (process.env.EXPO_PUBLIC_API_URL || (Platform.OS === 'web' ? '' : 'https://smfp.vercel.app')).replace(/\/+$/, '');

export const APP_VERSION: string = Constants.expoConfig?.version ?? '1.0.0';

export class ApiError extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public field: string | null = null,
  ) {
    super(message);
  }
}

type Options = { method?: 'GET' | 'POST' | 'DELETE'; body?: unknown; token?: string | null };

export async function request<T>(path: string, opts: Options = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
  if (opts.token) headers.Authorization = `Bearer ${opts.token}`;
  let res: Response;
  try {
    res = await fetch(`${SERVER}${path}`, {
      method: opts.method ?? 'GET',
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'offline', 'No connection. Check your internet and try again.');
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    const e = data?.error;
    throw new ApiError(res.status, e?.code ?? 'error', e?.message ?? 'Something went wrong. Try again.', e?.field ?? null);
  }
  return data as T;
}

export const schoolPath = (slug: string, path: string) => `/s/${encodeURIComponent(slug)}/api/app/v1/${path}`;

/** "1.2.10" >= "1.2.9" */
export function versionAtLeast(have: string, need: string) {
  const a = have.split('.').map(Number);
  const b = need.split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) > (b[i] ?? 0);
  }
  return true;
}
