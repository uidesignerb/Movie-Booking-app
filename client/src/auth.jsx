import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, tokenStore } from './api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);

  const refresh = useCallback(async () => {
    if (!tokenStore.get()) { setUser(null); setReady(true); return; }
    try { setUser(await api('/api/users/get-current-user')); } catch { setUser(null); } finally { setReady(true); }
  }, []);

  useEffect(() => {
    refresh();
    const onOut = () => setUser(null);
    window.addEventListener('reelbay:signed-out', onOut);
    return () => window.removeEventListener('reelbay:signed-out', onOut);
  }, [refresh]);

  const signIn = useCallback((data) => { tokenStore.set(data.token); setUser(data.user); }, []);
  const signOut = useCallback(() => { tokenStore.clear(); setUser(null); }, []);
  const value = useMemo(() => ({ user, ready, signIn, signOut, refresh }), [user, ready, signIn, signOut, refresh]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
