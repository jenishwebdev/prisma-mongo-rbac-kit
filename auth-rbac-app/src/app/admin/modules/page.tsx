'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { Settings, Plus, AlertCircle } from 'lucide-react';
import Loader from '@/components/loading/Loader';
import ModuleCard from '@/components/admin/ModuleCard';
import ModuleFormModal from '@/components/admin/ModuleFormModal';
import type { ModuleWithDates, ModuleFormData } from './types';
import { useModulesPage } from './useModulesPage';
import ConfirmDialog from '@/components/ui/ConfirmDialog';
import Alert from '@/components/ui/Alert';
import { useModuleForm } from './useModuleForm';

// Data and permissions are provided via useModulesPage

export default function AdminModulesPage() {
  const { user, loading: authLoading, apiRequest, logout } = useAuth();
  const {
    modules,
    setModules,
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
  } = useModulesPage();
  const [pageLoading, setPageLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingModule, setEditingModule] = useState<ModuleWithDates | null>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setPageLoading(false);
      setModules([]);
      return;
    }
    if (!canRead) {
      setPageLoading(false);
      setModules([]);
      return;
    }
    const fetchData = async () => {
      setPageLoading(true);
      setError(undefined);
      try {
        await refresh();
      } catch {
        // refresh handles errors
      } finally {
        setPageLoading(false);
      }
    };
    void fetchData();
  }, [authLoading, canRead, logout, refresh, setError, setModules, user]);

  const { submitting, createModule, updateModule, closeModals } = useModuleForm(
    apiRequest,
    refresh,
    (msg) => setError(msg),
    canCreate,
    canUpdate,
    setShowCreateModal,
    setEditingModule
  );

  const handleCreate = async (formData: ModuleFormData) => {
    await createModule(formData);
  };

  const handleUpdate = async (formData: ModuleFormData) => {
    await updateModule(editingModule, formData);
  };

  const handleDelete = async (module: ModuleWithDates) => {
    if (!canDelete) {
      setError('You do not have permission to delete modules.');
      return;
    }
    openDeleteConfirm(module);
  };

  // closeModals handled by hook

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
            You must be signed in to view this page.
          </h2>
        </div>
      </div>
    );
  }

  if (!canRead) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <div className="rounded-2xl border border-yellow-200 bg-yellow-50 p-10 text-center shadow-lg">
          <AlertCircle className="mx-auto mb-4 h-10 w-10 text-yellow-500" />
          <h2 className="text-xl font-semibold text-yellow-900">
            You do not have permission to view module management.
          </h2>
          <p className="mt-2 text-sm text-yellow-800">
            Contact an administrator if you believe this is incorrect.
          </p>
        </div>
      </div>
    );
  }

  if (pageLoading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <div className="text-center">
          <Loader size={48} className="mx-auto mb-4" />
          <p className="mt-4 text-gray-600">Loading modules...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-gradient-to-br from-purple-600 to-indigo-600 p-8 shadow-xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="rounded-xl bg-white/20 p-3 backdrop-blur-sm">
              <Settings className="h-8 w-8 text-white" />
            </div>
            <div>
              <h1 className="text-3xl font-bold text-white">Module Management</h1>
              <p className="mt-1 text-purple-100">
                Manage modules available in the system. Access is controlled by module permissions.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              if (!canCreate) {
                setError('You do not have permission to create modules.');
                return;
              }
              setShowCreateModal(true);
            }}
            disabled={!canCreate}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-all ${
              canCreate
                ? 'bg-white text-purple-600 hover:scale-105 hover:shadow-xl'
                : 'bg-gray-100 text-gray-400'
            } disabled:cursor-not-allowed disabled:opacity-50`}
          >
            <Plus className="h-5 w-5" />
            Create Module
          </button>
        </div>
      </section>

      {error && (
        <div className="mb-4">
          <Alert variant="error" message={error} onClose={() => setError(undefined)} />
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {modules.map((item) => (
          <ModuleCard
            key={item.id}
            feature={item}
            onEdit={(value) => setEditingModule(value as ModuleWithDates)}
            onDelete={(value) => handleDelete(value as ModuleWithDates)}
            canEdit={canUpdate}
            canDelete={canDelete}
          />
        ))}
      </div>

      {modules.length === 0 && (
        <div className="rounded-2xl border border-gray-200 bg-white p-12 text-center">
          <Settings className="mx-auto h-16 w-16 text-gray-400" />
          <p className="mt-4 text-lg font-semibold text-gray-900">No modules found</p>
          <p className="mt-2 text-gray-600">Create your first module to get started.</p>
        </div>
      )}

      <ModuleFormModal
        isOpen={showCreateModal || editingModule !== null}
        onClose={closeModals}
        onSubmit={editingModule ? handleUpdate : handleCreate}
        feature={editingModule}
        submitting={submitting}
      />
      <ConfirmDialog
        isOpen={!!confirmDelete}
        title="Delete Module"
        message={
          <span>
            Are you sure you want to delete the module{' '}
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
