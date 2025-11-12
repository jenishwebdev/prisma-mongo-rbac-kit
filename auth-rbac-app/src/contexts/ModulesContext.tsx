'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';

type ModuleEntry = { name: string };

type ModulesListResponse = {
  modules?: string[];
  actions?: string[];
};

type ModulesContextValue = {
  modules: ModuleEntry[];
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  hasModule: (nameOrKey: string) => boolean;
};

const ModulesContext = createContext<ModulesContextValue | undefined>(undefined);

export function ModulesProvider({ children }: { children: React.ReactNode }) {
  const { apiGet, token } = useAuth();
  const [modules, setModules] = useState<ModuleEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    if (!token) {
      setModules([]);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await apiGet<ModulesListResponse>('/api/admin/module-registry');
      const names = (data.modules ?? []).map((n) => ({ name: String(n) }));
      setModules(names);
    } catch (err) {
      setError((err as Error).message || 'Failed to load modules');
    } finally {
      setLoading(false);
    }
  }, [apiGet, token]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const hasModule = useCallback(
    (nameOrKey: string) => {
      if (!nameOrKey) return false;
      const target = nameOrKey.toLowerCase();
      return modules.some((m) => m.name.toLowerCase() === target);
    },
    [modules]
  );

  const value = useMemo<ModulesContextValue>(
    () => ({ modules, loading, error, refresh, hasModule }),
    [error, hasModule, loading, modules, refresh]
  );

  return <ModulesContext.Provider value={value}>{children}</ModulesContext.Provider>;
}

export function useModules(): ModulesContextValue {
  const ctx = useContext(ModulesContext);
  if (!ctx) {
    throw new Error('useModules must be used within a ModulesProvider');
  }
  return ctx;
}
