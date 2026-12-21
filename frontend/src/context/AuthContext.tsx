import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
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
  updateUser: (nextUser: UserProfileDto) => void;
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
  const sessionEpochRef = useRef(0);

  const clearSession = useCallback(() => {
    sessionEpochRef.current += 1;
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setToken(null);
    setUser(null);
    setLoading(false);
  }, []);

  useEffect(() => {
    setUnauthorizedListener(() => {
      sessionEpochRef.current += 1;
      setToken(null);
      setUser(null);
      setLoading(false);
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

    const epoch = sessionEpochRef.current;
    let cancelled = false;
    setLoading(true);

    const isStillCurrent = () =>
      !cancelled &&
      epoch === sessionEpochRef.current &&
      localStorage.getItem(TOKEN_STORAGE_KEY) === storedToken;

    api
      .get<UserProfileDto>('/auth/me')
      .then((response) => {
        if (isStillCurrent()) {
          setToken(storedToken);
          setUser(response.data);
        }
      })
      .catch(() => {
        if (isStillCurrent()) {
          clearSession();
        }
      })
      .finally(() => {
        if (!cancelled && epoch === sessionEpochRef.current) {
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
    sessionEpochRef.current += 1;
    localStorage.setItem(TOKEN_STORAGE_KEY, data.token);
    setToken(data.token);
    setUser(data.user);
    setLoading(false);
    return data;
  }, []);

  const register = useCallback(async (payload: RegisterPayload): Promise<AuthResponse> => {
    const { data } = await api.post<AuthResponse>('/auth/register', {
      firstName: payload.firstName.trim(),
      lastName: payload.lastName.trim(),
      email: payload.email.trim().toLowerCase(),
      mobileNumber: payload.mobileNumber.trim(),
      password: payload.password,
    });
    sessionEpochRef.current += 1;
    localStorage.setItem(TOKEN_STORAGE_KEY, data.token);
    setToken(data.token);
    setUser(data.user);
    setLoading(false);
    return data;
  }, []);

  const logout = useCallback(async (): Promise<LogoutResponse> => {
    sessionEpochRef.current += 1;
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

    const epoch = sessionEpochRef.current;
    const { data } = await api.get<UserProfileDto>('/auth/me');
    if (
      epoch !== sessionEpochRef.current ||
      localStorage.getItem(TOKEN_STORAGE_KEY) !== activeToken
    ) {
      return null;
    }
    setToken(activeToken);
    setUser(data);
    return data;
  }, [clearSession]);

  const updateToken = useCallback((newToken: string, nextUser?: UserProfileDto) => {
    sessionEpochRef.current += 1;
    localStorage.setItem(TOKEN_STORAGE_KEY, newToken);
    setToken(newToken);
    if (nextUser) {
      setUser(nextUser);
    }
    setLoading(false);
  }, []);

  const updateUser = useCallback((nextUser: UserProfileDto) => {
    setUser(nextUser);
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
      updateUser,
    }),
    [user, token, loading, login, register, logout, refreshUser, updateToken, updateUser],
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
