'use client';

import { useCallback, useMemo, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import type { ModuleWithDates } from './types';

const MODULES_MANAGEMENT_KEY = 'modules';

type ModulesResponse = { modules: ModuleWithDates[] };

export function useModulesPage() {
  const { apiGet, apiRequest, logout, hasModulePermission } = useAuth();

  const [modules, setModules] = useState<ModuleWithDates[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | undefined>();
  const [confirmDelete, setConfirmDelete] = useState<ModuleWithDates | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);

  const canRead = hasModulePermission(MODULES_MANAGEMENT_KEY, 'read');
  const canCreate = hasModulePermission(MODULES_MANAGEMENT_KEY, 'create');
  const canUpdate = hasModulePermission(MODULES_MANAGEMENT_KEY, 'update');
  const canDelete = hasModulePermission(MODULES_MANAGEMENT_KEY, 'delete');

  const refresh = useCallback(async () => {
    if (!canRead) {
      setModules([]);
      return;
    }
    setLoading(true);
    setError(undefined);
    try {
      const data = await apiGet<ModulesResponse>('/api/admin/modules');
      setModules(data.modules ?? []);
    } catch (err) {
      const errorObj = err as Error & { status?: number; message?: string };
      if (errorObj.status === 401) {
        setError('Session expired. Please sign in again.');
        logout();
      } else if (errorObj.status === 403) {
        setError('You are not authorized to view this page.');
      } else {
        setError(errorObj.message || 'Failed to load data');
      }
    } finally {
      setLoading(false);
    }
  }, [apiGet, canRead, logout]);

  const openDeleteConfirm = useCallback(
    (m: ModuleWithDates) => {
      if (!canDelete) return;
      setConfirmError(null);
      setConfirmDelete(m);
    },
    [canDelete]
  );

  const confirmDeleteNow = useCallback(async () => {
    if (!confirmDelete) return;
    setConfirmError(null);
    try {
      await apiRequest(`/api/admin/modules/${confirmDelete.id}`, { method: 'DELETE' });
      setConfirmDelete(null);
      await refresh();
    } catch (err) {
      const errorObj = err as Error & { status?: number; body?: unknown };
      if (errorObj.status === 401) {
        setConfirmError('Session expired. Please sign in again.');
        logout();
        return;
      }
      let message = errorObj.message || 'Failed to delete module';
      if (
        errorObj.body &&
        typeof errorObj.body === 'object' &&
        errorObj.body !== null &&
        'error' in errorObj.body
      ) {
        const body = errorObj.body as { error?: string };
        message = body.error || message;
      }
      setConfirmError(message);
    }
  }, [apiRequest, confirmDelete, logout, refresh]);

  return useMemo(
    () => ({
      modules,
      setModules,
      loading,
      error,
      setError,
      refresh,
      canRead,
      canCreate,
      canUpdate,
      canDelete,
      confirmDelete,
      setConfirmDelete,
      confirmError,
      openDeleteConfirm,
      confirmDeleteNow,
    }),
    [
      canCreate,
      canDelete,
      canRead,
      canUpdate,
      confirmDelete,
      confirmError,
      error,
      loading,
      modules,
      openDeleteConfirm,
      confirmDeleteNow,
      refresh,
    ]
  );
}
