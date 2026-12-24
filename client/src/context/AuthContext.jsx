import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { authApi } from '../config/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [organization, setOrganization] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [csrfBootstrapped, setCsrfBootstrapped] = useState(false);
  const [csrfError, setCsrfError] = useState(null);
  const csrfPromiseRef = useRef(null);

  const bootstrapCsrf = useCallback(async () => {
    // Return the same in-flight promise to concurrent callers
    if (csrfPromiseRef.current) {
      return csrfPromiseRef.current;
    }

    const promise = (async () => {
      try {
        const data = await authApi.getCsrfToken();
        if (data.success && data.csrfToken) {
          setCsrfError(null);
          setCsrfBootstrapped(true);
          return data.csrfToken;
        } else {
          throw new Error('CSRF token initialization failed');
        }
      } catch (err) {
        setCsrfError('CSRF token initialization failed');
        setCsrfBootstrapped(false); // Allow retry on next attempt
        throw err;
      }
    })();

    csrfPromiseRef.current = promise;
    try {
      return await promise;
    } finally {
      csrfPromiseRef.current = null;
    }
  }, []);

  const ensureCsrf = useCallback(async () => {
    const token = await bootstrapCsrf();
    if (!token) {
      throw new Error('CSRF token unavailable');
    }
    return token;
  }, [bootstrapCsrf]);

  const fetchMe = useCallback(async () => {
    try {
      setLoading(true);
      const data = await authApi.me();
      if (data.success && data.data) {
        setUser(data.data.user);
        setOrganization(data.data.organization);
        setError(null);
      }
    } catch (err) {
      setUser(null);
      setOrganization(null);
      setError(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    bootstrapCsrf().then(() => fetchMe());
  }, [bootstrapCsrf, fetchMe]);

  const login = async (email, password) => {
    setError(null);
    setLoading(true);
    try {
      await ensureCsrf();
      const data = await authApi.login({ email, password });
      if (data.success && data.data) {
        setUser(data.data.user);
        setOrganization(data.data.organization);
        return { success: true };
      }
      return { success: false, error: data.error || 'Login failed' };
    } catch (err) {
      const errorMessage = err.data?.error || err.message || 'Login failed';
      setError(errorMessage);
      return { success: false, error: errorMessage };
    } finally {
      setLoading(false);
    }
  };

  const register = async (orgData) => {
    setError(null);
    setLoading(true);
    try {
      await ensureCsrf();
      const data = await authApi.register(orgData);
      if (data.success && data.data) {
        setUser(data.data.user);
        setOrganization(data.data.organization);
        return { success: true };
      }
      return { success: false, error: data.error || 'Registration failed' };
    } catch (err) {
      const errorMessage = err.data?.error || err.message || 'Registration failed';
      setError(errorMessage);
      return { success: false, error: errorMessage };
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    setLoading(true);
    try {
      await ensureCsrf();
      await authApi.logout();
    } catch (err) {
      console.warn('Logout API error:', err);
    } finally {
      setUser(null);
      setOrganization(null);
      setLoading(false);
    }
  };

  const changePassword = async (currentPassword, newPassword) => {
    setError(null);
    setLoading(true);
    try {
      await ensureCsrf();
      const data = await authApi.changePassword({ currentPassword, newPassword });
      if (data.success) {
        await logout();
        return { success: true, message: data.message };
      }
      return { success: false, error: data.error || 'Password change failed' };
    } catch (err) {
      const errorMessage = err.data?.error || err.message || 'Password change failed';
      setError(errorMessage);
      return { success: false, error: errorMessage };
    } finally {
      setLoading(false);
    }
  };

  const refreshSession = async () => {
    try {
      await ensureCsrf();
      const data = await authApi.refresh();
      if (data.success) {
        await fetchMe();
        return { success: true };
      }
      return { success: false };
    } catch (err) {
      return { success: false };
    }
  };

  const value = {
    user,
    organization,
    loading,
    error,
    isAuthenticated: !!user,
    isAdmin: user?.role === 'organization_admin',
    isManagerOrAbove: user?.role === 'organization_admin' || user?.role === 'manager',
    isAgentOrAbove: user?.role === 'organization_admin' || user?.role === 'manager' || user?.role === 'agent',
    login,
    register,
    logout,
    changePassword,
    refreshSession,
    fetchMe,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}