'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { Shield, Plus, Edit2, Trash2, ArrowUp, ArrowDown, AlertCircle } from 'lucide-react';
import Loader from '@/components/loading/Loader';
import type { Role, RoleFormData } from './types';
import ModulePermissionsModal from '@/components/admin/ModulePermissionsModal';
import CreateRoleWizardModal from '@/components/admin/CreateRoleWizardModal';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import Alert from '@/components/ui/Alert';
import { useRolesPage } from './useRolesPage';
import { useRoleHierarchy } from './useRoleHierarchy';

// Permissions handled via useRolesPage

export default function AdminRolesPage() {
  const { user, loading: authLoading, apiGet, apiRequest, logout } = useAuth();
  const {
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
  } = useRolesPage();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | undefined>();
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingRole, setEditingRole] = useState<Role | null>(null);
  const [formData, setFormData] = useState<RoleFormData>({
    name: '',
    description: '',
    hierarchy: 0,
  });
  const [submitting, setSubmitting] = useState(false);
  const [modulePermRoleId, setModulePermRoleId] = useState<string | null>(null);
  // canReadRoles and canDeleteRoles provided by hook

  const canCreateRolesLocal = canCreateRoles; // readability
  const canUpdateRolesLocal = canUpdateRoles;

  const { move } = useRoleHierarchy(
    sortedRoles,
    apiRequest,
    refreshRoles,
    canUpdateRolesLocal,
    (m) => setError(m),
    logout
  );

  useEffect(() => {
    if (authLoading) {
      return;
    }

    if (!user) {
      setLoading(false);
      setRoles([]);
      return;
    }

    if (!canReadRoles) {
      setLoading(false);
      setRoles([]);
      return;
    }

    const loadRoles = async () => {
      setLoading(true);
      setError(undefined);
      try {
        await refreshRoles();
      } catch (err) {
        const errorObj = err as Error & { status?: number };
        if (errorObj.status === 401) {
          setError('Session expired. Please sign in again.');
          logout();
        } else if (errorObj.status === 403) {
          setError('You do not have permission to view roles.');
        } else {
          setError(errorObj.message || 'Failed to load roles');
        }
      } finally {
        setLoading(false);
      }
    };

    void loadRoles();
  }, [authLoading, canReadRoles, logout, refreshRoles, setRoles, user]);

  // Role creation handled by CreateRoleWizardModal

  const handleUpdate = async () => {
    if (!editingRole) {
      return;
    }
    if (!canUpdateRolesLocal) {
      setError('You do not have permission to update roles.');
      return;
    }

    setSubmitting(true);
    setError(undefined);

    try {
      await updateRole(editingRole.id, formData);

      setEditingRole(null);
      setFormData({ name: '', description: '', hierarchy: 0 });
      await refreshRoles();
    } catch (err) {
      const errorObj = err as Error & { status?: number; body?: unknown };
      if (errorObj.status === 401) {
        setError('Session expired. Please sign in again.');
        logout();
      } else if (errorObj.status === 403) {
        setError('You are not authorized to update this role.');
      } else if (
        errorObj.body &&
        typeof errorObj.body === 'object' &&
        errorObj.body !== null &&
        'error' in errorObj.body
      ) {
        const body = errorObj.body as { error?: string };
        setError(body.error || errorObj.message || 'Failed to update role');
      } else {
        setError(errorObj.message || 'Failed to update role');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (roleId: string, roleName: string) => {
    if (!canDeleteRoles) {
      setError('You do not have permission to delete roles.');
      return;
    }
    openDeleteConfirm(roleId, roleName);
  };

  const handleUpdateHierarchy = async (roleId: string, direction: 'up' | 'down') => {
    await move(roleId, direction);
  };

  const openCreateModal = () => {
    if (!canCreateRolesLocal) {
      setError('You do not have permission to create roles.');
      return;
    }
    setEditingRole(null);
    setFormData({ name: '', description: '', hierarchy: 0 });
    setShowCreateModal(true);
  };

  const openEditModal = (role: Role) => {
    if (!canUpdateRolesLocal) {
      setError('You do not have permission to update roles.');
      return;
    }
    setEditingRole(role);
    setFormData({
      name: role.name,
      description: role.description || '',
      hierarchy: role.hierarchy,
    });
    setShowCreateModal(false);
  };

  const closeModal = () => {
    if (submitting) {
      return;
    }
    setShowCreateModal(false);
    setEditingRole(null);
    setFormData({ name: '', description: '', hierarchy: 0 });
  };

  if (authLoading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <div className="text-center">
          <Loader size={48} className="mx-auto mb-4" />
          <p className="text-gray-600">Checking authentication...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <div className="rounded-2xl border border-gray-200 bg-white p-10 text-center shadow-lg">
          <AlertCircle className="mx-auto mb-4 h-10 w-10 text-red-500" />
          <h2 className="text-xl font-semibold text-gray-900">
            You must be signed in to manage roles.
          </h2>
        </div>
      </div>
    );
  }

  if (!canReadRoles) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <div className="rounded-2xl border border-yellow-200 bg-yellow-50 p-10 text-center shadow-lg">
          <AlertCircle className="mx-auto mb-4 h-10 w-10 text-yellow-500" />
          <h2 className="text-xl font-semibold text-yellow-900">
            You do not have permission to view role management.
          </h2>
          <p className="mt-2 text-sm text-yellow-800">
            Contact an administrator if you need access.
          </p>
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <div className="text-center">
          <Loader size={48} className="mx-auto mb-4" />
          <p className="text-gray-600">Loading roles...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 p-8 shadow-xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="rounded-xl bg-white/20 p-3 backdrop-blur-sm">
              <Shield className="h-8 w-8 text-white" />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-white">Role Management</h1>
              <p className="mt-1 text-blue-100">
                Manage role hierarchy and permissions. Access is controlled by role management
                permissions.
              </p>
            </div>
          </div>
          <button
            onClick={openCreateModal}
            disabled={!canCreateRolesLocal}
            className={`flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold shadow-lg transition-all ${
              canCreateRolesLocal
                ? 'bg-white/20 text-white backdrop-blur-sm hover:bg-white/30'
                : 'cursor-not-allowed bg-white/10 text-white/60'
            }`}
          >
            <Plus className="h-5 w-5" />
            Create Role
          </button>
        </div>
      </section>

      {error && (
        <div className="mb-4">
          <Alert variant="error" message={error} onClose={() => setError(undefined)} />
        </div>
      )}

      <div className="rounded-2xl bg-white p-6 shadow-lg ring-1 ring-gray-200/50">
        <div className="space-y-4">
          {sortedRoles.map((role, index) => (
            <div
              key={role.id}
              className="flex items-center justify-between rounded-xl border border-gray-200 bg-gray-50/50 p-6 transition-all hover:border-blue-300 hover:bg-blue-50/30"
            >
              <div className="flex-1">
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-blue-100 px-3 py-1 text-xs font-bold text-blue-700">
                      #{role.hierarchy}
                    </span>
                    <h3 className="text-lg font-bold text-gray-900">{role.name}</h3>
                    {!role.isActive && (
                      <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-semibold text-gray-600">
                        Inactive
                      </span>
                    )}
                  </div>
                </div>
                {role.description && (
                  <p className="mt-2 text-sm text-gray-600">{role.description}</p>
                )}
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setModulePermRoleId(role.id)}
                  disabled={!canUpdateRolesLocal}
                  className="rounded-lg border border-gray-300 p-2 text-gray-700 transition-all hover:border-purple-500 hover:bg-purple-50 hover:text-purple-600 disabled:cursor-not-allowed disabled:opacity-50"
                  title="Manage module permissions"
                >
                  Module Perms
                </button>
                <button
                  onClick={() => handleUpdateHierarchy(role.id, 'up')}
                  disabled={!canUpdateRolesLocal || index === 0 || role.name === 'SUPER_ADMIN'}
                  className="rounded-lg border border-gray-300 p-2 text-gray-700 transition-all hover:border-blue-500 hover:bg-blue-50 hover:text-blue-600 disabled:cursor-not-allowed disabled:opacity-50"
                  title="Move up"
                >
                  <ArrowUp className="h-4 w-4" />
                </button>
                <button
                  onClick={() => handleUpdateHierarchy(role.id, 'down')}
                  disabled={
                    !canUpdateRolesLocal ||
                    index === sortedRoles.length - 1 ||
                    role.name === 'SUPER_ADMIN'
                  }
                  className="rounded-lg border border-gray-300 p-2 text-gray-700 transition-all hover:border-blue-500 hover:bg-blue-50 hover:text-blue-600 disabled:cursor-not-allowed disabled:opacity-50"
                  title="Move down"
                >
                  <ArrowDown className="h-4 w-4" />
                </button>
                <button
                  onClick={() => openEditModal(role)}
                  disabled={!canUpdateRolesLocal}
                  className="rounded-lg border border-gray-300 p-2 text-gray-700 transition-all hover:border-blue-500 hover:bg-blue-50 hover:text-blue-600 disabled:cursor-not-allowed disabled:opacity-50"
                  title="Edit role"
                >
                  <Edit2 className="h-4 w-4" />
                </button>
                <button
                  onClick={() => handleDelete(role.id, role.name)}
                  disabled={!canDeleteRoles || role.name === 'SUPER_ADMIN'}
                  className="rounded-lg border border-red-300 p-2 text-red-600 transition-all hover:border-red-500 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                  title="Delete role"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>

        {sortedRoles.length === 0 && (
          <div className="py-12 text-center">
            <Shield className="mx-auto h-16 w-16 text-gray-400" />
            <p className="mt-4 text-lg font-semibold text-gray-900">No roles found</p>
            <p className="mt-2 text-gray-600">Create your first role to get started.</p>
          </div>
        )}
      </div>

      {editingRole && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
            <h2 className="text-2xl font-bold text-gray-900">Edit Role</h2>
            <form
              className="mt-6 space-y-4"
              onSubmit={(event) => {
                event.preventDefault();
                void handleUpdate();
              }}
            >
              <div>
                <label className="block text-sm font-semibold text-gray-700">Role Name</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(event) => setFormData({ ...formData, name: event.target.value })}
                  className="mt-2 block w-full rounded-xl border border-gray-300 px-4 py-3 text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
                  placeholder="e.g., MANAGER"
                  required
                  disabled
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700">Description</label>
                <textarea
                  value={formData.description}
                  onChange={(event) =>
                    setFormData({ ...formData, description: event.target.value })
                  }
                  className="mt-2 block w-full rounded-xl border border-gray-300 px-4 py-3 text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
                  placeholder="Role description..."
                  rows={3}
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-700">Hierarchy Level</label>
                <input
                  type="number"
                  value={formData.hierarchy}
                  onChange={(event) =>
                    setFormData({
                      ...formData,
                      hierarchy: Number.parseInt(event.target.value, 10) || 0,
                    })
                  }
                  className="mt-2 block w-full rounded-xl border border-gray-300 px-4 py-3 text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
                  min={0}
                  max={1000}
                  required
                />
                <p className="mt-1 text-xs text-gray-500">Higher number = higher priority</p>
              </div>
              <div className="flex gap-3 pt-4">
                <button
                  type="button"
                  onClick={closeModal}
                  className="flex-1 rounded-xl border border-gray-300 px-4 py-3 text-sm font-semibold text-gray-700 transition-all hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="flex-1 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-500/30 transition-all hover:scale-105 hover:shadow-xl hover:shadow-blue-500/40 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {submitting ? 'Updating...' : 'Update Role'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <ModulePermissionsModal
        isOpen={modulePermRoleId !== null}
        onClose={() => setModulePermRoleId(null)}
        roleId={modulePermRoleId ?? ''}
        apiGet={apiGet}
        apiRequest={apiRequest}
      />
      <CreateRoleWizardModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onCreated={() => void refreshRoles()}
        apiRequest={apiRequest}
      />
      <ConfirmDialog
        isOpen={!!confirmDelete}
        title="Delete Role"
        message={
          <span>
            Are you sure you want to delete the role{' '}
            <span className="font-semibold">{confirmDelete?.name}</span>?<br />
            This action cannot be undone.
          </span>
        }
        confirmText="Delete"
        cancelText="Cancel"
        danger
        onClose={() => setConfirmDelete(null)}
        onConfirm={confirmDeleteNow}
        errorMessage={confirmError}
      />
    </div>
  );
}
