'use client';

import { useEffect, useMemo, useState } from 'react';
import { Shield, Save } from 'lucide-react';
import Loader from '@/components/loading/Loader';
import Modal from '../ui/Modal';
import type { Role } from '@/app/admin/features/types';
import {
  FEATURE_PERMISSIONS,
  FEATURE_PERMISSION_LABELS,
  type FeaturePermission,
} from '@/lib/featurePermissions';

interface RolePermissionPayload {
  roleId: string;
  permissions: FeaturePermission[];
}

interface AssignRolesModalProps {
  isOpen: boolean;
  onClose: () => void;
  roles: Role[];
  initialRolePermissions: Record<string, FeaturePermission[]>;
  onSubmit: (rolePermissions: RolePermissionPayload[]) => Promise<void>;
  submitting: boolean;
  readOnly?: boolean;
}

type RolePermissionState = Record<string, Set<FeaturePermission>>;

const buildInitialState = (
  roles: Role[],
  initial: Record<string, FeaturePermission[]>
): RolePermissionState => {
  const state: RolePermissionState = {};
  roles.forEach((role) => {
    const permissions = initial[role.id] ?? [];
    if (permissions.length > 0) {
      state[role.id] = new Set<FeaturePermission>([
        ...new Set(
          permissions.filter((permission): permission is FeaturePermission =>
            FEATURE_PERMISSIONS.includes(permission)
          )
        ),
      ]);
    }
  });
  return state;
};

export default function AssignRolesModal({
  isOpen,
  onClose,
  roles,
  initialRolePermissions,
  onSubmit,
  submitting,
  readOnly = false,
}: AssignRolesModalProps) {
  const [rolePermissions, setRolePermissions] = useState<RolePermissionState>({});
  const isInteractionDisabled = submitting || readOnly;

  useEffect(() => {
    if (isOpen) {
      setRolePermissions(buildInitialState(roles, initialRolePermissions));
    }
  }, [isOpen, roles, initialRolePermissions]);

  const handlePermissionToggle = (
    roleId: string,
    permission: FeaturePermission,
    enabled: boolean
  ) => {
    if (isInteractionDisabled) {
      return;
    }
    setRolePermissions((previous) => {
      const current = new Set(previous[roleId] ?? []);
      if (enabled) {
        current.add(permission);
        if (permission !== 'read') {
          current.add('read');
        }
      } else {
        current.delete(permission);
        if (permission === 'read') {
          FEATURE_PERMISSIONS.forEach((perm) => current.delete(perm));
        }
      }

      if (current.size === 0) {
        const rest = { ...previous };
        delete rest[roleId];
        return rest;
      }

      return {
        ...previous,
        [roleId]: current,
      };
    });
  };

  const handleClearRole = (roleId: string) => {
    if (isInteractionDisabled) {
      return;
    }
    setRolePermissions((previous) => {
      if (!(roleId in previous)) {
        return previous;
      }
      const rest = { ...previous };
      delete rest[roleId];
      return rest;
    });
  };

  const handleGrantAll = (roleId: string) => {
    if (isInteractionDisabled) {
      return;
    }
    setRolePermissions((previous) => ({
      ...previous,
      [roleId]: new Set<FeaturePermission>(FEATURE_PERMISSIONS),
    }));
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (isInteractionDisabled) {
      return;
    }
    const payload: RolePermissionPayload[] = Object.entries(rolePermissions)
      .map(([roleId, permissionsSet]) => ({
        roleId,
        permissions: FEATURE_PERMISSIONS.filter((permission) => permissionsSet.has(permission)),
      }))
      .filter((entry) => entry.permissions.length > 0);

    await onSubmit(payload);
  };

  const assignedRoleCount = useMemo(() => Object.keys(rolePermissions).length, [rolePermissions]);

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Assign Roles">
      <form onSubmit={handleSubmit} className="space-y-4">
        <p className="text-sm text-gray-600">
          Configure role-level permissions for this feature. Permissions are additive and any role
          with create, update, or delete will automatically receive read access.
        </p>

        <div className="max-h-72 space-y-3 overflow-y-auto pr-1">
          {roles.map((role) => {
            const permissions = rolePermissions[role.id] ?? new Set<FeaturePermission>();
            const hasAccess = permissions.size > 0;

            return (
              <div
                key={role.id}
                className="rounded-lg border border-gray-200 p-4 transition-all hover:border-purple-300 hover:bg-purple-50/50"
              >
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Shield className="h-5 w-5 text-purple-600" />
                      <span className="font-semibold text-gray-900">{role.name}</span>
                    </div>
                    <div className="flex items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => handleGrantAll(role.id)}
                        className={`rounded-full border px-3 py-1 font-medium transition-all ${
                          isInteractionDisabled
                            ? 'cursor-not-allowed border-gray-200 text-gray-400'
                            : 'border-purple-200 text-purple-600 hover:border-purple-400 hover:bg-purple-100'
                        }`}
                        disabled={isInteractionDisabled}
                      >
                        Grant All
                      </button>
                      <button
                        type="button"
                        onClick={() => handleClearRole(role.id)}
                        className={`rounded-full border px-3 py-1 font-medium transition-all ${
                          isInteractionDisabled
                            ? 'cursor-not-allowed border-gray-200 text-gray-400'
                            : 'border-gray-200 text-gray-600 hover:border-gray-400 hover:bg-gray-100'
                        }`}
                        disabled={isInteractionDisabled}
                      >
                        Clear
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {FEATURE_PERMISSIONS.map((permission) => (
                      <label
                        key={permission}
                        className="flex cursor-pointer items-center gap-2 rounded-md border border-gray-200 px-3 py-2 text-sm font-medium text-gray-700 transition-all hover:border-purple-300 hover:bg-white"
                      >
                        <input
                          type="checkbox"
                          className="h-4 w-4 rounded border-gray-300 text-purple-600 focus:ring-2 focus:ring-purple-500"
                          checked={permissions.has(permission)}
                          onChange={(event) =>
                            handlePermissionToggle(role.id, permission, event.target.checked)
                          }
                          disabled={isInteractionDisabled}
                        />
                        <span>{FEATURE_PERMISSION_LABELS[permission]}</span>
                      </label>
                    ))}
                  </div>

                  {!hasAccess && (
                    <p className="text-xs text-gray-500">
                      This role has no direct permissions for the feature. Users with this role will
                      rely on other role or user-specific assignments.
                    </p>
                  )}
                </div>
              </div>
            );
          })}

          {roles.length === 0 && (
            <div className="rounded-xl border border-gray-200 bg-gray-50 p-6 text-center text-sm text-gray-600">
              No roles available to assign.
            </div>
          )}
        </div>

        <div className="flex items-center justify-between text-xs text-gray-500">
          <span>{assignedRoleCount} role(s) with direct permissions</span>
          <span>SUPER_ADMIN always has full access.</span>
        </div>

        <div className="flex gap-3 pt-4">
          <button
            type="button"
            onClick={onClose}
            className={`flex-1 rounded-xl border px-4 py-2.5 text-base font-semibold transition-all ${
              isInteractionDisabled
                ? 'cursor-not-allowed border-gray-200 text-gray-400'
                : 'border-gray-300 text-gray-700 hover:bg-gray-50'
            }`}
            disabled={isInteractionDisabled}
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isInteractionDisabled}
            className={`flex-1 rounded-xl px-4 py-2.5 text-base font-semibold text-white shadow-lg transition-all ${
              isInteractionDisabled
                ? 'cursor-not-allowed bg-gray-300 text-gray-500 opacity-60'
                : 'bg-gradient-to-r from-purple-600 to-indigo-600 hover:scale-105 hover:shadow-xl'
            }`}
          >
            {submitting ? (
              <span className="flex items-center justify-center gap-2">
                <Loader size={20} className="!gap-0" />
                Saving...
              </span>
            ) : readOnly ? (
              <span className="flex items-center justify-center gap-2 text-sm font-semibold">
                View Only
              </span>
            ) : (
              <span className="flex items-center justify-center gap-2">
                <Save className="h-5 w-5" />
                Save Changes
              </span>
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
}
