'use client';

import { useEffect, useMemo, useState } from 'react';
import Modal from '@/components/ui/Modal';
import type { RequestConfig } from '@/lib/apiClient';
import { useModules } from '@/contexts/ModulesContext';
import { useModulePermissionState, type ModuleAction } from '@/hooks/useModulePermissionState';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import Alert from '@/components/ui/Alert';

type RoleCreatePayload = {
  name: string;
  description?: string;
  hierarchy: number;
};

type CreateRoleWizardModalProps = {
  isOpen: boolean;
  onClose: () => void;
  onCreated?: () => void;
  apiRequest: <T>(path: string, init?: RequestConfig) => Promise<T>;
};

export default function CreateRoleWizardModal({
  isOpen,
  onClose,
  onCreated,
  apiRequest,
}: CreateRoleWizardModalProps) {
  const [step, setStep] = useState<0 | 1>(0);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [hierarchy, setHierarchy] = useState<number>(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Modules and permissions (Step 2)
  const { modules, loading: loadingModules } = useModules();
  const {
    state: permState,
    defaults: defaultPerms,
    toggle,
    setAllFor,
    setAllCrud,
    clearAll,
    buildPayload,
  } = useModulePermissionState();
  const [filter, setFilter] = useState('');
  const debouncedFilter = useDebouncedValue(filter, 150);

  useEffect(() => {
    if (!isOpen) return;
    setStep(0);
    setError(null);
  }, [isOpen]);

  const canProceedStep1 = name.trim().length > 0 && hierarchy >= 0 && hierarchy <= 1000;

  const filteredModules = useMemo(() => {
    const term = debouncedFilter.trim().toLowerCase();
    if (!term) return modules;
    return modules.filter((m) => m.name.toLowerCase().includes(term));
  }, [debouncedFilter, modules]);

  const submitAll = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const rolePayload: RoleCreatePayload = { name: name.trim(), description, hierarchy };
      const created = await apiRequest<{ id: string; name: string }>('/api/admin/roles', {
        method: 'POST',
        body: JSON.stringify(rolePayload),
      });

      const modulePermissions = buildPayload(modules.map((m) => m.name));

      await apiRequest(`/api/admin/permissions/roles/${created.id}`, {
        method: 'PUT',
        body: JSON.stringify({ modulePermissions }),
      });

      onClose();
      if (onCreated) onCreated();
      // reset
      setName('');
      setDescription('');
      setHierarchy(0);
      clearAll(modules.map((m) => m.name));
      setStep(0);
    } catch (err) {
      setError((err as Error).message || 'Failed to create role and assign permissions');
    } finally {
      setSubmitting(false);
    }
  };

  const setAllForFiltered = (action: ModuleAction, enabled: boolean) => {
    setAllFor(
      filteredModules.map((m) => m.name),
      action,
      enabled
    );
  };

  const clearAllForFiltered = () => {
    clearAll(filteredModules.map((m) => m.name));
  };

  const setAllCrudForFiltered = (enabled: boolean) => {
    setAllCrud(
      filteredModules.map((m) => m.name),
      enabled
    );
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Create Role">
      <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-gray-700">
        <div
          className={`rounded-full px-2 py-0.5 ${step === 0 ? 'bg-purple-600 text-white' : 'bg-gray-200 text-gray-700'}`}
        >
          1
        </div>
        <span>Role Details</span>
        <span className="text-gray-400">/</span>
        <div
          className={`rounded-full px-2 py-0.5 ${step === 1 ? 'bg-purple-600 text-white' : 'bg-gray-200 text-gray-700'}`}
        >
          2
        </div>
        <span>Module Permissions</span>
      </div>
      <div className="mb-4 h-1 w-full overflow-hidden rounded bg-gray-200">
        <div className={`h-full bg-purple-600 transition-all ${step === 0 ? 'w-1/2' : 'w-full'}`} />
      </div>

      {error && (
        <div className="mb-3">
          <Alert variant="error" message={error} onClose={() => setError(null)} />
        </div>
      )}

      {step === 0 ? (
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (canProceedStep1) setStep(1);
          }}
        >
          <div>
            <label className="block text-sm font-semibold text-gray-700">Role Name *</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-2 block w-full rounded-xl border border-gray-300 px-4 py-3 text-gray-900 focus:border-purple-500 focus:outline-none focus:ring-2 focus:ring-purple-200"
              placeholder="e.g., MANAGER"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700">Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-2 block w-full rounded-xl border border-gray-300 px-4 py-3 text-gray-900 focus:border-purple-500 focus:outline-none focus:ring-2 focus:ring-purple-200"
              placeholder="Role description..."
              rows={3}
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-gray-700">Hierarchy *</label>
            <input
              type="number"
              value={hierarchy}
              onChange={(e) => setHierarchy(Number.parseInt(e.target.value, 10) || 0)}
              className="mt-2 block w-full rounded-xl border border-gray-300 px-4 py-3 text-gray-900 focus:border-purple-500 focus:outline-none focus:ring-2 focus:ring-purple-200"
              min={0}
              max={1000}
              required
            />
            <p className="mt-1 text-xs text-gray-500">Higher number = higher priority</p>
          </div>
          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-xl border border-gray-300 px-4 py-3 text-sm font-semibold text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!canProceedStep1}
              className="flex-1 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow disabled:cursor-not-allowed disabled:opacity-50"
            >
              Next
            </button>
          </div>
        </form>
      ) : (
        <div className="space-y-4">
          {loadingModules ? (
            <p className="text-sm text-gray-600">Loading modules...</p>
          ) : (
            <>
              <div className="sticky top-0 z-10 -mx-1 -mt-1 mb-3 rounded-lg border border-gray-200 bg-white/95 px-3 py-3 backdrop-blur">
                <div className="flex flex-col gap-3">
                  <div className="flex-1 min-w-[220px]">
                    <input
                      type="text"
                      value={filter}
                      onChange={(e) => setFilter(e.target.value)}
                      placeholder="Search modules..."
                      className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-purple-500 focus:outline-none focus:ring-2 focus:ring-purple-200"
                    />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setAllForFiltered('read', true)}
                      className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                    >
                      All Read
                    </button>
                    <button
                      type="button"
                      onClick={() => setAllForFiltered('create', true)}
                      className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                    >
                      All Create
                    </button>
                    <button
                      type="button"
                      onClick={() => setAllForFiltered('update', true)}
                      className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                    >
                      All Update
                    </button>
                    <button
                      type="button"
                      onClick={() => setAllForFiltered('delete', true)}
                      className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                    >
                      All Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setAllCrudForFiltered(true)}
                      className="rounded-lg border border-gray-300 px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-50"
                    >
                      All CRUD
                    </button>
                    <button
                      type="button"
                      onClick={clearAllForFiltered}
                      className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100"
                    >
                      Clear
                    </button>
                  </div>
                </div>
                <div className="mt-1 text-xs text-gray-500">
                  Showing {filteredModules.length} of {modules.length} modules
                </div>
              </div>
              <div className="max-h-80 space-y-0 overflow-y-auto rounded-md border border-gray-200 pr-1">
                {filteredModules.map((m) => {
                  const perms = permState[m.name] ?? defaultPerms;
                  return (
                    <div
                      key={m.name}
                      className="flex items-center justify-between gap-4 border-b p-3 last:border-b-0"
                    >
                      <div className="text-sm font-semibold text-gray-800">{m.name}</div>
                      <div className="grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-4">
                        {(['read', 'create', 'update', 'delete'] as ModuleAction[]).map((a) => (
                          <label key={a} className="flex items-center gap-2 text-sm text-gray-700">
                            <input
                              type="checkbox"
                              className="h-4 w-4 rounded border-gray-300 text-purple-600 focus:ring-2 focus:ring-purple-500"
                              checked={!!perms[a]}
                              onChange={(e) => toggle(m.name, a, e.target.checked)}
                              disabled={submitting}
                            />
                            <span className="capitalize">{a}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  );
                })}
                {modules.length === 0 && (
                  <p className="text-sm text-gray-500">No modules registered.</p>
                )}
              </div>
            </>
          )}
          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={() => setStep(0)}
              className="flex-1 rounded-xl border border-gray-300 px-4 py-3 text-sm font-semibold text-gray-700 hover:bg-gray-50"
            >
              Back
            </button>
            <button
              type="button"
              onClick={() => void submitAll()}
              disabled={submitting}
              className="flex-1 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 px-4 py-3 text-sm font-semibold text-white shadow disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? 'Creating...' : 'Create Role'}
            </button>
          </div>
        </div>
      )}
    </Modal>
  );
}
