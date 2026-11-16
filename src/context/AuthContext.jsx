import { useEffect, useState, useRef } from 'react';
import { AuthContext } from './auth-context';
import { authRequest } from '../lib/auth-api';
// Preserve existing consumer imports while exposing the provider separately.
// eslint-disable-next-line react-refresh/only-export-components
export { useAuth } from './auth-context';
export function AuthProvider({ children }) {
  const sessionVersion = useRef(0);
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    const version = sessionVersion.current;
    // Remove the old mock login state; credentials are held only in HttpOnly cookies.
    try {
      localStorage.removeItem('authToken');
      localStorage.removeItem('user');
    } catch { /* Cookie sessions also work when device storage is blocked. */ }
    authRequest('/me', { signal: controller.signal }).then((data) => {
      if (!controller.signal.aborted && version === sessionVersion.current) { setUser(data.user); setAuthError(null); }
    }).catch((error) => {
      if (!controller.signal.aborted && version === sessionVersion.current) { setUser(null); if (error.status !== 401) setAuthError('Unable to check your sign-in status.'); }
    }).finally(() => { if (!controller.signal.aborted && version === sessionVersion.current) setLoading(false); });
    return () => controller.abort();
  }, []);
  const login = async (credentials) => {
    sessionVersion.current++;
    const data = await authRequest('/login', { method: 'POST', body: credentials });
    setUser(data.user); setLoading(false); setAuthError(null); return data.user;
  };
  const refreshUser = async () => {
    const version = sessionVersion.current;
    const data = await authRequest('/me');
    if(version===sessionVersion.current)setUser(data.user); return data.user;
  };
  const logout = async () => {
    sessionVersion.current++;
    try {
      await authRequest('/logout', { method: 'POST' });
      setUser(null); setLoading(false); setAuthError(null);
      return true;
    } catch { setAuthError('Sign out failed. Please try again.'); return false; }
  };
  return <AuthContext.Provider value={{ user, loading, authError, login, logout, refreshUser, isAuthenticated: !!user }}>
    {authError && <p role="alert" className="bg-amber-50 p-3 text-center text-sm">{authError}</p>}
    {children}
  </AuthContext.Provider>;
}
