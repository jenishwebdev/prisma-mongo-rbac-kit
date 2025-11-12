'use client';

import { useEffect, useMemo, useState } from 'react';
import Modal from '@/components/ui/Modal';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import { FEATURE_PERMISSION_LABELS, type FeaturePermission } from '@/lib/featurePermissions';
import type { RequestConfig } from '@/lib/apiClient';
import type { FeatureItem } from '@/app/dashboard/types';

interface FeatureAccessModalProps {
  feature: FeatureItem;
  isOpen: boolean;
  onClose: () => void;
  onRefresh: () => Promise<void>;
  canRead: boolean;
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
  apiGet: <T>(path: string) => Promise<T>;
  apiRequest: <T>(path: string, init?: RequestConfig) => Promise<T>;
}

interface FeatureDetailResponse {
  id: string;
  key: string;
  name: string;
  description?: string | null;
  icon?: string | null;
  isActive?: boolean;
  assignedRoles?: Array<{
    id: string;
    name: string;
    permissions: FeaturePermission[];
  }>;
}

type FeedbackState = {
  kind: 'success' | 'error';
  message: string;
} | null;

type TabKey = FeaturePermission;

const TAB_ORDER: TabKey[] = ['read', 'create', 'update', 'delete'];

function getInitialTab(permissions: Record<TabKey, boolean>, fallback: TabKey): TabKey {
  const firstEnabled = TAB_ORDER.find((tab) => permissions[tab]);
  return firstEnabled ?? fallback;
}

export default function FeatureAccessModal({
  feature,
  isOpen,
  onClose,
  onRefresh,
  canRead,
  canCreate,
  canUpdate,
  canDelete,
  apiGet,
  apiRequest,
}: FeatureAccessModalProps) {
  const permissions = useMemo(
    () => ({
      read: canRead,
      create: canCreate,
      update: canUpdate,
      delete: canDelete,
    }),
    [canCreate, canDelete, canRead, canUpdate]
  );

  const [activeTab, setActiveTab] = useState<TabKey>(() => getInitialTab(permissions, 'read'));
  const [feedback, setFeedback] = useState<FeedbackState>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [detail, setDetail] = useState<FeatureDetailResponse | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);

  const [createForm, setCreateForm] = useState({
    key: `${feature.key}-copy`,
    name: `${feature.name} Copy`,
    description: feature.description ?? '',
    icon: feature.icon ?? '',
    isActive: true,
  });

  const [updateForm, setUpdateForm] = useState({
    name: feature.name,
    description: feature.description ?? '',
    icon: feature.icon ?? '',
    isActive: true,
  });

  useEffect(() => {
    if (!isOpen) {
      return;
    }
    setActiveTab(getInitialTab(permissions, 'read'));
    setFeedback(null);
    setDetail(null);
    setCreateForm({
      key: `${feature.key}-copy`,
      name: `${feature.name} Copy`,
      description: feature.description ?? '',
      icon: feature.icon ?? '',
      isActive: true,
    });
    setUpdateForm({
      name: feature.name,
      description: feature.description ?? '',
      icon: feature.icon ?? '',
      isActive: true,
    });
  }, [feature, isOpen, permissions]);

  const handleRead = async () => {
    if (!permissions.read) {
      return;
    }
    setActionLoading(true);
    setFeedback(null);
    try {
      const data = await apiGet<FeatureDetailResponse>(`/api/admin/modules/${feature.id}`);
      setDetail(data);
      setFeedback({ kind: 'success', message: 'Feature details loaded successfully.' });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to load feature details.';
      setFeedback({ kind: 'error', message });
    } finally {
      setActionLoading(false);
    }
  };

  const handleCreate = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!permissions.create) {
      return;
    }
    setActionLoading(true);
    setFeedback(null);
    try {
      await apiRequest('/api/admin/modules', {
        method: 'POST',
        body: JSON.stringify({
          key: createForm.key,
          name: createForm.name,
          description: createForm.description || undefined,
          icon: createForm.icon || undefined,
          is_active: createForm.isActive,
        }),
      });
      setFeedback({ kind: 'success', message: 'Feature created successfully.' });
      await onRefresh();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to create feature.';
      setFeedback({ kind: 'error', message });
    } finally {
      setActionLoading(false);
    }
  };

  const handleUpdate = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!permissions.update) {
      return;
    }
    setActionLoading(true);
    setFeedback(null);
    try {
      await apiRequest(`/api/admin/modules/${feature.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          name: updateForm.name,
          description: updateForm.description || undefined,
          icon: updateForm.icon || undefined,
          is_active: updateForm.isActive,
        }),
      });
      setFeedback({ kind: 'success', message: 'Feature updated successfully.' });
      await onRefresh();
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update feature.';
      setFeedback({ kind: 'error', message });
    } finally {
      setActionLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!permissions.delete) {
      return;
    }
    setActionLoading(true);
    setFeedback(null);
    try {
      await apiRequest(`/api/admin/modules/${feature.id}`, {
        method: 'DELETE',
      });
      setFeedback({ kind: 'success', message: 'Feature deleted successfully.' });
      await onRefresh();
      onClose();
      setConfirmOpen(false);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete feature.';
      setFeedback({ kind: 'error', message });
      setConfirmError(message);
    } finally {
      setActionLoading(false);
    }
  };

  const tabs = useMemo(
    () =>
      TAB_ORDER.map((tab) => ({
        key: tab,
        label: FEATURE_PERMISSION_LABELS[tab],
        enabled: permissions[tab],
      })) satisfies Array<{ key: TabKey; label: string; enabled: boolean }>,
    [permissions]
  );

  const renderTabContent = () => {
    switch (activeTab) {
      case 'read':
        return (
          <div className="space-y-4">
            <button
              type="button"
              onClick={handleRead}
              disabled={!permissions.read || actionLoading}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-all hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Fetch Details
            </button>
            {detail && (
              <pre className="max-h-64 overflow-y-auto rounded-lg border border-gray-200 bg-gray-50 p-4 text-xs text-gray-700">
                {JSON.stringify(detail, null, 2)}
              </pre>
            )}
          </div>
        );
      case 'create':
        return (
          <form className="space-y-4" onSubmit={handleCreate}>
            <div>
              <label className="block text-sm font-semibold text-gray-700">Feature Key</label>
              <input
                className="mt-2 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-purple-500 focus:outline-none focus:ring-2 focus:ring-purple-200"
                value={createForm.key}
                onChange={(event) =>
                  setCreateForm((previous) => ({ ...previous, key: event.target.value }))
                }
                placeholder="feature-key"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700">Name</label>
              <input
                className="mt-2 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-purple-500 focus:outline-none focus:ring-2 focus:ring-purple-200"
                value={createForm.name}
                onChange={(event) =>
                  setCreateForm((previous) => ({ ...previous, name: event.target.value }))
                }
                placeholder="Feature name"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700">Description</label>
              <textarea
                className="mt-2 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-purple-500 focus:outline-none focus:ring-2 focus:ring-purple-200"
                value={createForm.description}
                onChange={(event) =>
                  setCreateForm((previous) => ({ ...previous, description: event.target.value }))
                }
                rows={3}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-semibold text-gray-700">Icon</label>
                <input
                  className="mt-2 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-purple-500 focus:outline-none focus:ring-2 focus:ring-purple-200"
                  value={createForm.icon}
                  onChange={(event) =>
                    setCreateForm((previous) => ({ ...previous, icon: event.target.value }))
                  }
                  placeholder="optional icon"
                />
              </div>
              <div className="flex items-center gap-2 pt-6">
                <input
                  id="create-is-active"
                  type="checkbox"
                  checked={createForm.isActive}
                  onChange={(event) =>
                    setCreateForm((previous) => ({ ...previous, isActive: event.target.checked }))
                  }
                  className="h-4 w-4 rounded border-gray-300 text-purple-600 focus:ring-2 focus:ring-purple-500"
                />
                <label htmlFor="create-is-active" className="text-sm text-gray-700">
                  Active
                </label>
              </div>
            </div>
            <button
              type="submit"
              disabled={!permissions.create || actionLoading}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-purple-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-all hover:bg-purple-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Create Feature
            </button>
          </form>
        );
      case 'update':
        return (
          <form className="space-y-4" onSubmit={handleUpdate}>
            <div>
              <label className="block text-sm font-semibold text-gray-700">Name</label>
              <input
                className="mt-2 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-purple-500 focus:outline-none focus:ring-2 focus:ring-purple-200"
                value={updateForm.name}
                onChange={(event) =>
                  setUpdateForm((previous) => ({ ...previous, name: event.target.value }))
                }
                placeholder="Feature name"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700">Description</label>
              <textarea
                className="mt-2 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-purple-500 focus:outline-none focus:ring-2 focus:ring-purple-200"
                value={updateForm.description}
                onChange={(event) =>
                  setUpdateForm((previous) => ({ ...previous, description: event.target.value }))
                }
                rows={3}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-semibold text-gray-700">Icon</label>
                <input
                  className="mt-2 w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-purple-500 focus:outline-none focus:ring-2 focus:ring-purple-200"
                  value={updateForm.icon}
                  onChange={(event) =>
                    setUpdateForm((previous) => ({ ...previous, icon: event.target.value }))
                  }
                  placeholder="optional icon"
                />
              </div>
              <div className="flex items-center gap-2 pt-6">
                <input
                  id="update-is-active"
                  type="checkbox"
                  checked={updateForm.isActive}
                  onChange={(event) =>
                    setUpdateForm((previous) => ({ ...previous, isActive: event.target.checked }))
                  }
                  className="h-4 w-4 rounded border-gray-300 text-purple-600 focus:ring-2 focus:ring-purple-500"
                />
                <label htmlFor="update-is-active" className="text-sm text-gray-700">
                  Active
                </label>
              </div>
            </div>
            <button
              type="submit"
              disabled={!permissions.update || actionLoading}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-purple-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-all hover:bg-purple-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Update Feature
            </button>
          </form>
        );
      case 'delete':
        return (
          <div className="space-y-4">
            <p className="text-sm text-gray-600">
              Deleting this feature will remove it from the system and clear all direct role or user
              assignments. This action cannot be undone.
            </p>
            <button
              type="button"
              onClick={() => {
                if (!permissions.delete || actionLoading) return;
                setConfirmError(null);
                setConfirmOpen(true);
              }}
              disabled={!permissions.delete || actionLoading}
              className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition-all hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Delete Feature
            </button>
          </div>
        );
      default:
        return null;
    }
  };

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={() => {
          if (actionLoading) {
            return;
          }
          onClose();
        }}
        title={`Manage "${feature.name}"`}
      >
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {tabs.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => tab.enabled && setActiveTab(tab.key)}
                className={`rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wide transition-all ${
                  tab.key === activeTab
                    ? 'bg-purple-600 text-white shadow-sm'
                    : tab.enabled
                      ? 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                      : 'bg-gray-100 text-gray-400 cursor-not-allowed'
                }`}
                disabled={!tab.enabled}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {!tabs.some((tab) => tab.enabled) ? (
            <p className="rounded-lg border border-yellow-200 bg-yellow-50 p-4 text-sm text-yellow-800">
              You do not have any permissions for this feature.
            </p>
          ) : (
            <div className="rounded-lg border border-gray-200 bg-white p-4 shadow-inner">
              {renderTabContent()}
            </div>
          )}

          {feedback && (
            <p
              className={`rounded-lg border px-3 py-2 text-sm font-semibold ${
                feedback.kind === 'success'
                  ? 'border-green-200 bg-green-50 text-green-700'
                  : 'border-red-200 bg-red-50 text-red-700'
              }`}
            >
              {feedback.message}
            </p>
          )}
        </div>
      </Modal>
      <ConfirmDialog
        isOpen={confirmOpen}
        title="Delete Module"
        message={
          <span>
            Are you sure you want to delete <span className="font-semibold">{feature.name}</span>?{' '}
            This action cannot be undone.
          </span>
        }
        confirmText="Delete"
        cancelText="Cancel"
        danger
        onClose={() => setConfirmOpen(false)}
        onConfirm={handleDelete}
        errorMessage={confirmError}
      />
    </>
  );
}
