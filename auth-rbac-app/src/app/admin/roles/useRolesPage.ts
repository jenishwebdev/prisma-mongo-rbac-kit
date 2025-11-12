'use client';

import { useCallback, useMemo, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import type { Role } from './types';

const ROLE_MANAGEMENT_FEATURE_KEY = 'roles';

type RolesResponse = { roles: Role[] };

export function useRolesPage() {
  const { apiGet, apiRequest, logout, hasModulePermission } = useAuth();

  const [confirmDelete, setConfirmDelete] = useState<{ id: string; name: string } | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [roles, setRoles] = useState<Role[]>([]);

  const canReadRoles = hasModulePermission(ROLE_MANAGEMENT_FEATURE_KEY, 'read');
  const canCreateRoles = hasModulePermission(ROLE_MANAGEMENT_FEATURE_KEY, 'create');
  const canUpdateRoles = hasModulePermission(ROLE_MANAGEMENT_FEATURE_KEY, 'update');
  const canDeleteRoles = hasModulePermission(ROLE_MANAGEMENT_FEATURE_KEY, 'delete');

  const sortedRoles = useMemo(() => [...roles].sort((a, b) => b.hierarchy - a.hierarchy), [roles]);

  const refreshRoles = useCallback(async () => {
    if (!canReadRoles) {
      setRoles([]);
      return;
    }
    try {
      const data = await apiGet<RolesResponse>('/api/admin/roles');
      setRoles(data.roles ?? []);
    } catch (err) {
      // Consumers should display error via their page-level alert; we rethrow with context
      throw err;
    }
  }, [apiGet, canReadRoles]);

  const openDeleteConfirm = useCallback(
    (id: string, name: string) => {
      if (!canDeleteRoles) return;
      setConfirmDelete({ id, name });
      setConfirmError(null);
    },
    [canDeleteRoles]
  );

  const confirmDeleteNow = useCallback(async () => {
    if (!confirmDelete) return;
    setConfirmError(null);
    try {
      await apiRequest(`/api/admin/roles/${confirmDelete.id}`, { method: 'DELETE' });
      setConfirmDelete(null);
      await refreshRoles();
    } catch (err) {
      const errorObj = err as Error & { status?: number; body?: unknown };
      if (errorObj.status === 401) {
        // Bubble to page to handle logout if desired
        setConfirmError('Session expired. Please sign in again.');
        logout();
        return;
      }
      let message = errorObj.message || 'Failed to delete role';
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
  }, [apiRequest, confirmDelete, logout, refreshRoles]);

  const updateRole = useCallback(
    async (roleId: string, payload: Partial<Pick<Role, 'name' | 'description' | 'hierarchy'>>) => {
      if (!canUpdateRoles) throw new Error('Not authorized to update roles');
      await apiRequest(`/api/admin/roles/${roleId}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      await refreshRoles();
    },
    [apiRequest, canUpdateRoles, refreshRoles]
  );

  const updateHierarchy = useCallback(
    async (roleId: string, direction: 'up' | 'down') => {
      if (!canUpdateRoles) throw new Error('Not authorized to update hierarchy');

      const currentIndex = sortedRoles.findIndex((r) => r.id === roleId);
      if (currentIndex === -1) return;
      const targetIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1;
      if (targetIndex < 0 || targetIndex >= sortedRoles.length) return;

      const currentRole = sortedRoles[currentIndex];
      const targetRole = sortedRoles[targetIndex];

      await apiRequest(`/api/admin/roles/${currentRole.id}`, {
        method: 'PUT',
        body: JSON.stringify({ hierarchy: targetRole.hierarchy }),
      });
      await apiRequest(`/api/admin/roles/${targetRole.id}`, {
        method: 'PUT',
        body: JSON.stringify({ hierarchy: currentRole.hierarchy }),
      });
      await refreshRoles();
    },
    [apiRequest, canUpdateRoles, refreshRoles, sortedRoles]
  );

  return {
    roles,
    setRoles,
    sortedRoles,
    refreshRoles,
    canReadRoles,
    canCreateRoles,
    canUpdateRoles,
    canDeleteRoles,
    confirmDelete,
    setConfirmDelete,
    confirmError,
    openDeleteConfirm,
    confirmDeleteNow,
    updateRole,
    updateHierarchy,
  } as const;
}
