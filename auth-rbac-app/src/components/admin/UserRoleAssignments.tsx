'use client';

import { AlertCircle } from 'lucide-react';
import type { RoleSummary, UserSummary } from '@/app/admin/users/types';

type Props = {
  user: UserSummary;
  roles: RoleSummary[];
  isCurrentUser: boolean;
  canUpdate: boolean;
  isUpdating: boolean;
  onToggle: (user: UserSummary, roleId: string, enabled: boolean) => void;
};

export default function UserRoleAssignments({
  user,
  roles,
  isCurrentUser,
  canUpdate,
  isUpdating,
  onToggle,
}: Props) {
  return (
    <div className="border-t border-gray-100 pt-4">
      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
        Assign Roles
      </p>
      {isCurrentUser ? (
        <div className="rounded-xl border-2 border-yellow-200 bg-yellow-50 p-4">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-5 w-5 text-yellow-600" />
            <p className="text-sm font-medium text-yellow-800">
              You cannot change your own role assignments
            </p>
          </div>
        </div>
      ) : canUpdate ? (
        <div className="grid grid-cols-2 gap-2">
          {roles.map((role) => {
            const assignedIds = new Set((user.roles ?? []).map((r) => r.id));
            const isAssigned = assignedIds.has(role.id);
            return (
              <label
                key={role.id}
                className={`flex items-center gap-2 rounded-xl border-2 p-3 text-left transition-all ${
                  isAssigned
                    ? 'border-blue-500 bg-blue-50 ring-1 ring-blue-200'
                    : 'border-gray-200 bg-white hover:border-blue-300 hover:bg-blue-50/50'
                } ${isUpdating ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}`}
              >
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-2 focus:ring-blue-500"
                  checked={isAssigned}
                  onChange={(e) => onToggle(user, role.id, e.target.checked)}
                  disabled={isUpdating}
                />
                <span className="text-xs font-semibold">{role.name}</span>
              </label>
            );
          })}
        </div>
      ) : (
        <div className="rounded-xl border-2 border-gray-200 bg-gray-50 p-4 text-sm text-gray-600">
          You do not have permission to change roles.
        </div>
      )}
    </div>
  );
}
