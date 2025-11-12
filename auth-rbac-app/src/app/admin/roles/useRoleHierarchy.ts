'use client';

import { useCallback } from 'react';
import type { RequestConfig } from '@/lib/apiClient';
import type { Role } from './types';

export function useRoleHierarchy(
  sortedRoles: Role[],
  apiRequest: <T>(path: string, init?: RequestConfig) => Promise<T>,
  refresh: () => Promise<void>,
  canUpdate: boolean,
  setError: (msg: string) => void,
  logout: () => void
) {
  const move = useCallback(
    async (roleId: string, direction: 'up' | 'down') => {
      if (!canUpdate) {
        setError('You do not have permission to update hierarchy.');
        return;
      }
      const currentIndex = sortedRoles.findIndex((role) => role.id === roleId);
      if (currentIndex === -1) return;
      const targetIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1;
      if (targetIndex < 0 || targetIndex >= sortedRoles.length) return;

      const currentRole = sortedRoles[currentIndex];
      const targetRole = sortedRoles[targetIndex];
      try {
        await apiRequest(`/api/admin/roles/${currentRole.id}`, {
          method: 'PUT',
          body: JSON.stringify({ hierarchy: targetRole.hierarchy }),
        });
        await apiRequest(`/api/admin/roles/${targetRole.id}`, {
          method: 'PUT',
          body: JSON.stringify({ hierarchy: currentRole.hierarchy }),
        });
        await refresh();
      } catch (err) {
        const errorObj = err as Error & { status?: number; message?: string };
        if (errorObj.status === 401) {
          setError('Session expired. Please sign in again.');
          logout();
        } else if (errorObj.status === 403) {
          setError('You are not authorized to update hierarchy.');
        } else {
          setError(errorObj.message || 'Failed to update hierarchy');
        }
      }
    },
    [apiRequest, canUpdate, logout, refresh, setError, sortedRoles]
  );

  return { move } as const;
}
