import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, getToken, setToken } from '../api/client';
import type { PublicUser } from '../backend/types';

interface AuthState {
  user: PublicUser | null;
  ready: boolean;
  unread: number;
  signIn: (token: string, user: PublicUser) => void;
  signOut: (reason?: string) => Promise<void>;
  refresh: () => Promise<void>;
  setUser: (u: PublicUser) => void;
  notice: string | null;
  setNotice: (n: string | null) => void;
}
const Ctx = createContext<AuthState>(null as unknown as AuthState);
export const useAuth = () => useContext(Ctx);

function applyTheme(theme?: string) {
  const dark = theme === 'dark' || (theme === 'system' && window.matchMedia?.('(prefers-color-scheme: dark)').matches);
  document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUserState] = useState<PublicUser | null>(null);
  const [ready, setReady] = useState(false);
  const [unread, setUnread] = useState(0);
  const [notice, setNotice] = useState<string | null>(null);

  const setUser = useCallback((u: PublicUser | null) => { setUserState(u); applyTheme(u?.prefs.theme); }, []);

  const refresh = useCallback(async () => {
    if (!getToken()) { setUser(null); return; }
    try {
      const r = await api<{ user: PublicUser; unreadNotifications: number }>('GET', '/me');
      setUser(r.user); setUnread(r.unreadNotifications);
    } catch { /* handled by unauthorized listener */ }
  }, [setUser]);

  useEffect(() => { refresh().finally(() => setReady(true)); }, [refresh]);

  useEffect(() => {
    const onUnauth = (e: Event) => {
      const detail = (e as CustomEvent).detail as { code: string; message: string };
      setToken(null); setUser(null);
      if (detail?.code === 'SESSION_EXPIRED') setNotice(detail.message);
    };
    window.addEventListener('bob:unauthorized', onUnauth);
    return () => window.removeEventListener('bob:unauthorized', onUnauth);
  }, [setUser]);

  const signIn = useCallback((token: string, u: PublicUser) => { setToken(token); setUser(u); setNotice(null); refresh(); }, [setUser, refresh]);
  const signOut = useCallback(async (reason?: string) => {
    try { await api('POST', '/auth/logout'); } catch { /* ignore */ }
    setToken(null); setUser(null); setNotice(reason || null);
  }, [setUser]);

  return <Ctx.Provider value={{ user, ready, unread, signIn, signOut, refresh, setUser: setUser as (u: PublicUser) => void, notice, setNotice }}>{children}</Ctx.Provider>;
}
