'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { apiRequest, apiRequestWithAuth } from '@/lib/apiClient';
import type { RequestConfig } from '@/lib/apiClient';
import type { FeaturePermission } from '@/lib/featurePermissions';

type AuthUser = {
  id: string;
  email?: string | null;
  username?: string | null;
  name?: string | null;
  role: string;
  roles?: Array<{ id: string; name: string }>;
};

type FeaturePermissionsMap = Record<string, FeaturePermission[]>;

type ModuleAction = 'read' | 'create' | 'update' | 'delete';
type ModulePermissions = Record<ModuleAction, boolean>;
type ModulePermissionsMap = Record<string, ModulePermissions>;

type AuthContextValue = {
  user: AuthUser | null;
  token: string | null;
  loading: boolean;
  error: string | null;
  featurePermissions: FeaturePermissionsMap;
  modulePermissions: ModulePermissionsMap;
  refreshPermissions: () => Promise<void>;
  login: (emailOrUsername: string, password: string) => Promise<boolean>;
  register: (input: RegisterInput) => Promise<boolean>;
  logout: () => void;
  refreshUser: () => Promise<void>;
  apiGet: <T>(path: string) => Promise<T>;
  apiRequest: <T>(path: string, init?: RequestConfig) => Promise<T>;
  hasFeaturePermission: (featureKey: string, permission: FeaturePermission) => boolean;
  hasModulePermission: (module: string, action: ModuleAction) => boolean;
};

// RequestConfig is imported from apiClient

type RegisterInput = {
  email: string;
  username: string;
  password: string;
  name?: string;
};

type ProfileResponse = {
  id: string;
  email?: string | null;
  username?: string | null;
  name?: string | null;
  role: string;
  roles?: Array<{ id: string; name: string }>;
};

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const STORAGE_KEY = 'auth-token';

async function fetchProfile(token: string): Promise<AuthUser | null> {
  try {
    const result = await apiRequestWithAuth<ProfileResponse>('/api/auth/me', token);

    return {
      id: result.id,
      email: result.email ?? null,
      username: result.username ?? null,
      name: result.name ?? null,
      role: result.role,
      roles: result.roles ?? [],
    };
  } catch (error) {
    console.warn('Failed to fetch profile', error);
    return null;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [featurePermissionsState, setFeaturePermissionsState] = useState<FeaturePermissionsMap>({});
  const [modulePermissionsState, setModulePermissionsState] = useState<ModulePermissionsMap>({});

  const isSuperAdmin = useMemo(
    () => user?.role === 'SUPER_ADMIN' || user?.role === 'main-admin',
    [user]
  );

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    const storedToken = window.localStorage.getItem(STORAGE_KEY);
    if (!storedToken) {
      setLoading(false);
      return;
    }

    setToken(storedToken);

    fetchProfile(storedToken).then((profile) => {
      if (!profile) {
        window.localStorage.removeItem(STORAGE_KEY);
        setToken(null);
      } else {
        setUser(profile);
      }
      setLoading(false);
    });
  }, []);

  const persistToken = useCallback((value: string | null) => {
    if (typeof window === 'undefined') {
      return;
    }

    if (value) {
      window.localStorage.setItem(STORAGE_KEY, value);
    } else {
      window.localStorage.removeItem(STORAGE_KEY);
    }
  }, []);

  const login = useCallback<Required<AuthContextValue>['login']>(
    async (emailOrUsername, password) => {
      setError(null);
      try {
        const response = await apiRequest<{
          access_token: string;
          token_type: string;
          user: ProfileResponse;
        }>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email_or_username: emailOrUsername, password }),
        });

        const receivedToken = response.access_token;
        setToken(receivedToken);
        persistToken(receivedToken);
        setUser({
          id: response.user.id,
          email: response.user.email ?? null,
          username: response.user.username ?? null,
          name: response.user.name ?? null,
          role: response.user.role,
          roles: response.user.roles ?? [],
        });

        if (pathname.startsWith('/auth/')) {
          router.push('/');
        }

        return true;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Failed to sign in';
        setError(message);
        return false;
      }
    },
    [pathname, persistToken, router]
  );

  const register = useCallback<Required<AuthContextValue>['register']>(async (input) => {
    setError(null);
    try {
      await apiRequest('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          email: input.email,
          username: input.username,
          password: input.password,
          name: input.name,
        }),
      });
      return true;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to sign up';
      setError(message);
      return false;
    }
  }, []);

  const logout = useCallback(() => {
    persistToken(null);
    setToken(null);
    setUser(null);
    setFeaturePermissionsState({});
    setModulePermissionsState({});
    setError(null);
    if (pathname !== '/auth/signin') {
      router.push('/auth/signin');
    }
  }, [pathname, persistToken, router]);

  const refreshUser = useCallback(async () => {
    if (!token) {
      setUser(null);
      setFeaturePermissionsState({});
      setModulePermissionsState({});
      return;
    }

    const profile = await fetchProfile(token);
    if (!profile) {
      logout();
    } else {
      setUser(profile);
    }
  }, [logout, token]);

  const authorizedGet = useCallback<Required<AuthContextValue>['apiGet']>(
    async (path) => {
      if (!token) {
        throw new Error('Not authenticated');
      }
      return apiRequestWithAuth(path, token);
    },
    [token]
  );

  const authorizedRequest = useCallback<Required<AuthContextValue>['apiRequest']>(
    async (path, init) => {
      if (!token) {
        throw new Error('Not authenticated');
      }
      return apiRequestWithAuth(path, token, init);
    },
    [token]
  );

  useEffect(() => {
    if (!token || !user) {
      setFeaturePermissionsState({});
      setModulePermissionsState({});
      return;
    }

    let cancelled = false;

    const loadModulePermissions = async () => {
      try {
        const data = await apiRequestWithAuth<{ modulePermissions?: ModulePermissionsMap }>(
          '/api/admin/permissions/me',
          token
        );
        if (cancelled) {
          return;
        }
        setModulePermissionsState(data.modulePermissions ?? {});
      } catch (err) {
        if (!cancelled) {
          console.warn('Failed to load module permissions', err);
          setModulePermissionsState({});
        }
      }
    };

    void loadModulePermissions();

    return () => {
      cancelled = true;
    };
  }, [token, user]);

  const refreshPermissions = useCallback(async () => {
    if (!token) {
      setModulePermissionsState({});
      return;
    }
    try {
      const data = await apiRequestWithAuth<{ modulePermissions?: ModulePermissionsMap }>(
        '/api/admin/permissions/me',
        token
      );
      setModulePermissionsState(data.modulePermissions ?? {});
    } catch (err) {
      console.warn('Failed to refresh permissions', err);
      setModulePermissionsState({});
    }
  }, [token]);

  const hasFeaturePermission = useCallback(
    (featureKey: string, permission: FeaturePermission) => {
      if (!featureKey) {
        return false;
      }
      if (isSuperAdmin) {
        return true;
      }
      const normalizedKey = featureKey.toLowerCase().trim();
      const permissions = featurePermissionsState[normalizedKey];
      return permissions ? permissions.includes(permission) : false;
    },
    [featurePermissionsState, isSuperAdmin]
  );

  const hasModulePermission = useCallback(
    (module: string, action: ModuleAction) => {
      if (!module) {
        return false;
      }
      if (isSuperAdmin) {
        return true;
      }
      const normalized = module.toLowerCase().trim();
      const perms =
        modulePermissionsState[normalized] ?? modulePermissionsState[module] ?? undefined;
      if (!perms) {
        return false;
      }
      return Boolean(perms[action]);
    },
    [isSuperAdmin, modulePermissionsState]
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      loading,
      error,
      featurePermissions: featurePermissionsState,
      modulePermissions: modulePermissionsState,
      login,
      register,
      logout,
      refreshUser,
      refreshPermissions,
      apiGet: authorizedGet,
      apiRequest: authorizedRequest,
      hasFeaturePermission,
      hasModulePermission,
    }),
    [
      authorizedGet,
      authorizedRequest,
      error,
      featurePermissionsState,
      hasFeaturePermission,
      hasModulePermission,
      modulePermissionsState,
      loading,
      login,
      logout,
      refreshUser,
      refreshPermissions,
      register,
      token,
      user,
    ]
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

export type { AuthUser, RegisterInput };
