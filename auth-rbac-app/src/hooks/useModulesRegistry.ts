'use client';

import { useCallback, useEffect, useState } from 'react';

export type ModuleEntry = { name: string };

type ModulesListResponse = {
  modules?: string[];
  actions?: string[];
};

export function useModulesRegistry(apiGet: <T>(path: string) => Promise<T>) {
  const [modules, setModules] = useState<ModuleEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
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
  }, [apiGet]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { modules, loading, error, refresh } as const;
}
