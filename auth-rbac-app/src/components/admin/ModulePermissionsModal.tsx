'use client';

import { useEffect, useState } from 'react';
import type { RequestConfig } from '@/lib/apiClient';
import Modal from '@/components/ui/Modal';
import Alert from '@/components/ui/Alert';

type ModuleAction = 'read' | 'create' | 'update' | 'delete';

type ModuleEntry = {
  name: string;
};

type ModulePermissionsFlags = Record<ModuleAction, boolean>;

type RoleModulePermission = {
  module: string;
  permissions: ModulePermissionsFlags;
};

type ModulePermissionsResponse = {
  modulePermissions?: Array<RoleModulePermission>;
};

type ModulesListResponse = {
  modules?: string[];
  actions?: string[];
};

interface ModulePermissionsModalProps {
  isOpen: boolean;
  onClose: () => void;
  roleId: string;
  apiGet: <T>(path: string) => Promise<T>;
  apiRequest: <T>(path: string, init?: RequestConfig) => Promise<T>;
}

export default function ModulePermissionsModal({
  isOpen,
  onClose,
  roleId,
  apiGet,
  apiRequest,
}: ModulePermissionsModalProps) {
  const [modules, setModules] = useState<ModuleEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [state, setState] = useState<Record<string, ModulePermissionsFlags>>({});

  const defaultPerms: ModulePermissionsFlags = {
    read: false,
    create: false,
    update: false,
    delete: false,
  };

  useEffect(() => {
    if (!isOpen) return;
    let cancel = false;
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const [mods, perms] = await Promise.all([
          apiGet<ModulesListResponse>('/api/admin/module-registry'),
          apiGet<ModulePermissionsResponse>(`/api/admin/permissions/roles/${roleId}`),
        ]);
        if (cancel) return;
        const names = (mods.modules ?? []).map((name) => ({ name }));
        setModules(names);
        const map: Record<string, ModulePermissionsFlags> = {};
        (perms.modulePermissions ?? []).forEach((entry) => {
          map[entry.module] = {
            read: !!entry.permissions.read,
            create: !!entry.permissions.create,
            update: !!entry.permissions.update,
            delete: !!entry.permissions.delete,
          };
        });
        setState(map);
      } catch (err) {
        if (!cancel) {
          setError((err as Error).message || 'Failed to load permissions');
        }
      } finally {
        setLoading(false);
      }
    };
    void load();
    return () => {
      cancel = true;
    };
  }, [apiGet, isOpen, roleId]);

  const toggle = (module: string, action: ModuleAction, enabled: boolean) => {
    setState((prev) => {
      const current = prev[module] ?? {
        read: false,
        create: false,
        update: false,
        delete: false,
      };
      const next = { ...current, [action]: enabled };
      // if any non-read is enabled, ensure read is true
      if ((action !== 'read' && enabled) || next.create || next.update || next.delete) {
        next.read = true;
      }
      return { ...prev, [module]: next };
    });
  };

  const onSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const payload = {
        modulePermissions: modules.map((m) => ({
          module: m.name,
          permissions: state[m.name] ?? defaultPerms,
        })),
      };
      await apiRequest(`/api/admin/permissions/roles/${roleId}`, {
        method: 'PUT',
        body: JSON.stringify(payload),
      });
      onClose();
    } catch (err) {
      setError((err as Error).message || 'Failed to save permissions');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Module Permissions">
      <form onSubmit={onSubmit} className="space-y-4">
        {/* Add Module UI removed as requested */}
        {error && <Alert variant="error" message={error} onClose={() => setError(null)} />}
        {loading ? (
          <p className="text-sm text-gray-600">Loading...</p>
        ) : (
          <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
            {modules.map((m) => {
              const perms = state[m.name] ?? {
                read: false,
                create: false,
                update: false,
                delete: false,
              };
              return (
                <div key={m.name} className="rounded-lg border border-gray-200 p-3">
                  <div className="mb-2 text-sm font-semibold text-gray-800">{m.name}</div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {(['read', 'create', 'update', 'delete'] as ModuleAction[]).map((a) => (
                      <label key={a} className="flex items-center gap-2 text-sm text-gray-700">
                        <input
                          type="checkbox"
                          className="h-4 w-4 rounded border-gray-300 text-purple-600 focus:ring-2 focus:ring-purple-500"
                          checked={!!perms[a]}
                          onChange={(e) => toggle(m.name, a, e.target.checked)}
                          disabled={saving}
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
        )}
        <div className="flex gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"
            disabled={saving}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="flex-1 rounded-lg bg-gradient-to-r from-purple-600 to-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow"
            disabled={saving}
          >
            {saving ? 'Saving...' : 'Save'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
