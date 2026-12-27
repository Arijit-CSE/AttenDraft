import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, getSession, setSession } from './api.js';

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

const jwtExp = (t) => { try { return JSON.parse(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).exp * 1000; } catch { return 0; } };
const valid = (s) => s?.token && s.exp > Date.now();

export function AuthProvider({ children }) {
  const [session, setS] = useState(() => { const s = getSession(); return valid(s) ? s : null; });
  const [expired, setExpired] = useState(false);
  const save = useCallback((s) => { setSession(s); setS(s); }, []);

  const login = async (email, password) => {
    const r = await api.post('/api/auth/login', { email, password }, { auth: false });
    save({ token: r.token, user: r.user, exp: jwtExp(r.token) }); setExpired(false);
  };
  const logout = useCallback(() => save(null), [save]);
  const patchUser = (patch) => save({ ...getSession(), user: { ...getSession().user, ...patch } });

  useEffect(() => {
    const h = () => { save(null); setExpired(true); };
    window.addEventListener('attendraft:unauthorized', h);
    return () => window.removeEventListener('attendraft:unauthorized', h);
  }, [save]);
  // End the session at the token's exact expiry (the API allows no clock skew).
  useEffect(() => {
    if (!session) return undefined;
    const ms = session.exp - Date.now(); if (ms <= 0) { save(null); setExpired(true); return undefined; }
    const t = setTimeout(() => { save(null); setExpired(true); }, Math.min(ms, 2 ** 31 - 1));
    return () => clearTimeout(t);
  }, [session, save]);

  const value = useMemo(() => {
    const u = session?.user;
    return {
      session, user: u, role: u?.role, expired, clearExpired: () => setExpired(false),
      isAdmin: u?.role === 'Admin', isHr: u?.role === 'HR', isStaff: u?.role === 'Admin' || u?.role === 'HR',
      isManager: u?.designation === 'Manager', login, logout, patchUser,
    };
  }, [session]); // eslint-disable-line react-hooks/exhaustive-deps
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
