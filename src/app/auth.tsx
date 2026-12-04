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
  const [offline, setOffline] = useState<string | null>(null);

  const setUser = useCallback((u: PublicUser | null) => { setUserState(u); applyTheme(u?.prefs.theme); }, []);

  const refresh = useCallback(async () => {
    if (!getToken()) { setUser(null); return; }
    try {
      const r = await api<{ user: PublicUser; unreadNotifications: number }>('GET', '/me');
      setUser(r.user); setUnread(r.unreadNotifications); setOffline(null);
    } catch (e: any) {
      // 401s are handled by the unauthorized listener; anything else means we couldn't reach the bank, so keep the session
      if (e?.status !== 401) setOffline(e?.message || 'We couldn’t reach the bank. Check your connection and try again.');
    }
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

  if (ready && !user && offline && getToken()) {
    return (
      <main className="offline" id="main" data-testid="app-offline">
        <h1>We couldn&rsquo;t reach the bank</h1>
        <p>Check your connection and try again. You&rsquo;re still signed in.</p>
        <button type="button" className="bob-btn bob-btn--primary" data-testid="app-offline-retry" onClick={() => { setReady(false); refresh().finally(() => setReady(true)); }}>Try again</button>
      </main>
    );
  }
  return <Ctx.Provider value={{ user, ready, unread, signIn, signOut, refresh, setUser: setUser as (u: PublicUser) => void, notice, setNotice }}>{children}</Ctx.Provider>;
}
