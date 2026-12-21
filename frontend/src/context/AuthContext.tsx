import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { api, setUnauthorizedListener, TOKEN_STORAGE_KEY } from '../lib/api';
import { COPY } from '../lib/copy';
import type {
  AuthResponse,
  LogoutResponse,
  RegisterPayload,
  UserProfileDto,
} from '../types/api';

interface AuthContextValue {
  user: UserProfileDto | null;
  token: string | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<AuthResponse>;
  register: (payload: RegisterPayload) => Promise<AuthResponse>;
  logout: () => Promise<LogoutResponse>;
  refreshUser: () => Promise<UserProfileDto | null>;
  updateToken: (newToken: string, nextUser?: UserProfileDto) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() =>
    localStorage.getItem(TOKEN_STORAGE_KEY),
  );
  const [user, setUser] = useState<UserProfileDto | null>(null);
  const [loading, setLoading] = useState<boolean>(() =>
    Boolean(localStorage.getItem(TOKEN_STORAGE_KEY)),
  );

  const clearSession = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken(null);
    setUser(null);
  }, []);

  useEffect(() => {
    setUnauthorizedListener(() => {
      setToken(null);
      setUser(null);
    });
    return () => {
      setUnauthorizedListener(null);
    };
  }, []);

  useEffect(() => {
    const storedToken = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!storedToken) {
      setLoading(false);
      return;
    }

    let cancelled = false;
    setLoading(true);

    api
      .get<UserProfileDto>('/auth/me')
      .then((response) => {
        if (!cancelled) {
          setToken(storedToken);
          setUser(response.data);
        }
      })
      .catch(() => {
        if (!cancelled) {
          clearSession();
        }
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [clearSession]);

  const login = useCallback(async (username: string, password: string): Promise<AuthResponse> => {
    const { data } = await api.post<AuthResponse>('/auth/login', {
      username: username.trim(),
      password,
    });
    localStorage.setItem(TOKEN_STORAGE_KEY, data.token);
    setToken(data.token);
    setUser(data.user);
    return data;
  }, []);

  const register = useCallback(async (payload: RegisterPayload): Promise<AuthResponse> => {
    const { data } = await api.post<AuthResponse>('/auth/register', {
      firstName: payload.firstName.trim(),
      lastName: payload.lastName.trim(),
      username: payload.username.trim(),
      password: payload.password,
    });
    localStorage.setItem(TOKEN_STORAGE_KEY, data.token);
    setToken(data.token);
    setUser(data.user);
    return data;
  }, []);

  const logout = useCallback(async (): Promise<LogoutResponse> => {
    const activeToken = localStorage.getItem(TOKEN_STORAGE_KEY);
    let responseData: LogoutResponse = {
      message: 'Logged out successfully.',
      wittyMessage: COPY.logoutSuccess,
    };

    try {
      if (activeToken) {
        const { data } = await api.post<LogoutResponse>('/auth/logout');
        if (data?.message) {
          responseData = data;
        }
      }
    } catch {
      // Clear local session even if the server already revoked the token.
    } finally {
      clearSession();
    }

    return responseData;
  }, [clearSession]);

  const refreshUser = useCallback(async (): Promise<UserProfileDto | null> => {
    const activeToken = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!activeToken) {
      clearSession();
      return null;
    }

    const { data } = await api.get<UserProfileDto>('/auth/me');
    setToken(activeToken);
    setUser(data);
    return data;
  }, [clearSession]);

  const updateToken = useCallback((newToken: string, nextUser?: UserProfileDto) => {
    localStorage.setItem(TOKEN_STORAGE_KEY, newToken);
    setToken(newToken);
    if (nextUser) {
      setUser(nextUser);
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      loading,
      login,
      register,
      logout,
      refreshUser,
      updateToken,
    }),
    [user, token, loading, login, register, logout, refreshUser, updateToken],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
