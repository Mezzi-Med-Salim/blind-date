import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { ApiClient, TokenStorage, authApi } from '@/api';
import type { Role, User } from '@/types';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  logout: () => void;
  refresh: () => Promise<void>;
  hasRole: (...roles: Role[]) => boolean;
  isStaff: boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(() => Boolean(TokenStorage.get()));

  const logout = useCallback(() => {
    TokenStorage.clear();
    setUser(null);
    queryClient.clear();
    // An explicit logout starts a fresh session: don't send the next user back to this page.
    navigate('/login', { replace: true });
  }, [queryClient, navigate]);

  const refresh = useCallback(async () => {
    if (!TokenStorage.get()) {
      setLoading(false);
      return;
    }
    try {
      setUser(await authApi.me());
    } catch {
      TokenStorage.clear();
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    ApiClient.getInstance().onUnauthorized(() => {
      setUser(null);
      queryClient.clear();
    });
    void refresh();
  }, [refresh, queryClient]);

  const login = useCallback(async (email: string, password: string) => {
    const result = await authApi.login(email, password);
    TokenStorage.set(result.token);
    setUser(result.user);
    return result.user;
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      login,
      logout,
      refresh,
      hasRole: (...roles: Role[]) => Boolean(user && roles.includes(user.role)),
      isStaff: user?.role === 'Admin' || user?.role === 'HR',
    }),
    [user, loading, login, logout, refresh],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
