'use client';

import { useCallback, useState } from 'react';
import type { RequestConfig } from '@/lib/apiClient';
import type { ModuleFormData, ModuleWithDates } from './types';

export function useModuleForm(
  apiRequest: <T>(path: string, init?: RequestConfig) => Promise<T>,
  refresh: () => Promise<void>,
  setError: (msg: string | undefined) => void,
  canCreate: boolean,
  canUpdate: boolean,
  setShowCreateModal: (v: boolean) => void,
  setEditingModule: (m: ModuleWithDates | null) => void
) {
  const [submitting, setSubmitting] = useState(false);

  const createModule = useCallback(
    async (formData: ModuleFormData) => {
      if (!canCreate) {
        setError('You do not have permission to create modules.');
        return;
      }
      setSubmitting(true);
      setError(undefined);
      try {
        await apiRequest('/api/admin/modules', {
          method: 'POST',
          body: JSON.stringify({
            key: formData.key,
            name: formData.name,
            description: formData.description || undefined,
            icon: formData.icon || undefined,
            is_active: formData.isActive,
          }),
        });
        setShowCreateModal(false);
        await refresh();
      } catch (err) {
        const errorObj = err as Error & { status?: number; message?: string };
        if (errorObj.status === 401) {
          setError('Session expired. Please sign in again.');
        } else if (errorObj.status === 403) {
          setError('You are not authorized to create modules.');
        } else {
          setError(errorObj.message || 'Failed to create module');
        }
      } finally {
        setSubmitting(false);
      }
    },
    [apiRequest, canCreate, refresh, setError, setShowCreateModal]
  );

  const updateModule = useCallback(
    async (editingModule: ModuleWithDates | null, formData: ModuleFormData) => {
      if (!editingModule) return;
      if (!canUpdate) {
        setError('You do not have permission to update modules.');
        return;
      }
      setSubmitting(true);
      setError(undefined);
      try {
        await apiRequest(`/api/admin/modules/${editingModule.id}`, {
          method: 'PUT',
          body: JSON.stringify({
            name: formData.name,
            description: formData.description || undefined,
            icon: formData.icon || undefined,
            is_active: formData.isActive,
          }),
        });
        setEditingModule(null);
        await refresh();
      } catch (err) {
        const errorObj = err as Error & { status?: number; message?: string };
        if (errorObj.status === 401) {
          setError('Session expired. Please sign in again.');
        } else if (errorObj.status === 403) {
          setError('You are not authorized to update modules.');
        } else {
          setError(errorObj.message || 'Failed to update module');
        }
      } finally {
        setSubmitting(false);
      }
    },
    [apiRequest, canUpdate, refresh, setEditingModule, setError]
  );

  const closeModals = useCallback(() => {
    if (submitting) return;
    setShowCreateModal(false);
    setEditingModule(null);
  }, [setEditingModule, setShowCreateModal, submitting]);

  return { submitting, createModule, updateModule, closeModals } as const;
}
