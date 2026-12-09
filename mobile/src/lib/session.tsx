// Which school the family chose and who is signed in. Kept on the phone so the
// app opens straight on the school's home screen next time (the session lasts
// 30 days from the last time the app was used).
import { useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { ApiError, request, schoolPath } from './api';
import { load, save } from './storage';
import type { Family, School } from './types';

type State = { ready: boolean; school: School | null; token: string | null; family: Family | null };
type Session = State & {
  findSchool: (code: string) => Promise<School>;
  chooseSchool: (school: School | null) => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  /** Signed-in call to this school's API; a session that ended sends the family back to sign in. */
  call: <T>(path: string, opts?: { method?: 'GET' | 'POST' | 'DELETE'; body?: unknown }) => Promise<T>;
};

const Ctx = createContext<Session | null>(null);
const K_SCHOOL = 'school';
const K_TOKEN = 'token';
const K_FAMILY = 'family';

export function SessionProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [s, setS] = useState<State>({ ready: false, school: null, token: null, family: null });

  useEffect(() => {
    (async () => {
      const [school, token, family] = await Promise.all([load(K_SCHOOL), load(K_TOKEN), load(K_FAMILY)]);
      const parse = <T,>(v: string | null): T | null => {
        try {
          return v ? (JSON.parse(v) as T) : null;
        } catch {
          return null;
        }
      };
      setS({ ready: true, school: parse<School>(school), token, family: parse<Family>(family) });
      // Refresh the school's name and colours in the background.
      const saved = parse<School>(school);
      if (saved) {
        request<{ school: School }>(schoolPath(saved.slug, 'school'))
          .then(({ school: fresh }) => {
            save(K_SCHOOL, JSON.stringify(fresh));
            setS((p) => ({ ...p, school: fresh }));
          })
          .catch(() => {});
      }
    })();
  }, []);

  const clearSession = useCallback(async () => {
    await Promise.all([save(K_TOKEN, null), save(K_FAMILY, null)]);
    qc.clear();
    setS((p) => ({ ...p, token: null, family: null }));
  }, [qc]);

  const value = useMemo<Session>(() => ({
    ...s,
    findSchool: async (code) => {
      const slug = code.trim().toLowerCase();
      if (!/^[a-z0-9](?:[a-z0-9-]{0,30}[a-z0-9])?$/.test(slug)) throw new ApiError(404, 'not-found', 'There is no school with this code.');
      return (await request<{ school: School }>(schoolPath(slug, 'school'))).school;
    },
    chooseSchool: async (school) => {
      if (s.token && s.school) await request(schoolPath(s.school.slug, 'sign-out'), { method: 'POST', body: {}, token: s.token }).catch(() => {});
      await Promise.all([save(K_SCHOOL, school ? JSON.stringify(school) : null), save(K_TOKEN, null), save(K_FAMILY, null)]);
      qc.clear();
      setS((p) => ({ ...p, school, token: null, family: null }));
    },
    signIn: async (email, password) => {
      if (!s.school) throw new ApiError(400, 'no-school', 'Choose your school first.');
      const r = await request<{ token: string; family: Family }>(schoolPath(s.school.slug, 'sign-in'), { method: 'POST', body: { email, password } });
      await Promise.all([save(K_TOKEN, r.token), save(K_FAMILY, JSON.stringify(r.family))]);
      setS((p) => ({ ...p, token: r.token, family: r.family }));
    },
    signOut: async () => {
      if (s.token && s.school) await request(schoolPath(s.school.slug, 'sign-out'), { method: 'POST', body: {}, token: s.token }).catch(() => {});
      await clearSession();
    },
    call: async (path, opts = {}) => {
      if (!s.school) throw new ApiError(400, 'no-school', 'Choose your school first.');
      try {
        return await request(schoolPath(s.school.slug, path), { ...opts, token: s.token });
      } catch (e) {
        // Session ended, or the school turned the account off: back to sign-in.
        if (e instanceof ApiError && (e.status === 401 || (e.status === 403 && (e.code === 'status' || e.code === 'not-family')))) await clearSession();
        throw e;
      }
    },
  }), [s, qc, clearSession]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSession() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useSession outside SessionProvider');
  return v;
}
