'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { getRoleBadgeColor, getRoleDisplayName } from '@/lib/userRoleHelpers';
import { Users, AlertCircle, UserX } from 'lucide-react';
import Loader from '@/components/loading/Loader';
import type { UserSummary } from './types';
import { useUsersPage } from './useUsersPage';
import UserRoleAssignments from '@/components/admin/UserRoleAssignments';

// Keys used only for gating above; actual gating comes from hook flags

// Flags type handled in hook

// Per-user feature assignments removed; role-based permissions only

export default function AdminUsersPage() {
  const { user: currentUser, loading: authLoading, apiRequest, logout } = useAuth();
  const {
    users,
    setUsers,
    roles,
    setRoles,
    error,
    setError,
    refresh,
    canReadUsers,
    canUpdateUsers,
    canReadRoles,
  } = useUsersPage();
  // Per-user module overrides removed; no features list or warnings needed
  const [loading, setLoading] = useState(true);
  const [updatingUserId, setUpdatingUserId] = useState<string | null>(null);
  // Permissions state comes from hook; no local state needed
  // local featureSubmitting state not used after extraction

  // Per-user feature summaries removed

  const currentUserId = currentUser?.id;
  const isAuthorized = canReadUsers;
  // No per-user feature lookup required

  // Per-user module overrides removed

  useEffect(() => {
    if (authLoading) {
      return;
    }

    if (!isAuthorized) {
      setLoading(false);
      setUsers([]);
      setRoles([]);
      return;
    }

    const loadData = async () => {
      setLoading(true);
      setError(undefined);

      try {
        await refresh();
      } catch (err) {
        const errorObj = err as Error & { status?: number; message?: string };
        if (errorObj.status === 401) {
          setError('Session expired. Please sign in again.');
          logout();
        } else if (errorObj.status === 403) {
          setError('You are not authorized to view this resource.');
        } else {
          setError(errorObj.message || 'Failed to load data');
        }
        setLoading(false);
        return;
      }

      // No per-user feature list required

      setLoading(false);
    };

    void loadData();
  }, [authLoading, canReadRoles, isAuthorized, logout, refresh, setError, setRoles, setUsers]);

  // Legacy single-role updater removed; multi-role control via toggleAssignedRole

  const toggleAssignedRole = async (user: UserSummary, roleId: string, enable: boolean) => {
    if (!canUpdateUsers) {
      setError('You do not have permission to update user roles.');
      return;
    }
    if (currentUserId && user.id === currentUserId) {
      setError('You cannot change your own role assignments');
      return;
    }
    const currentAssigned = new Set((user.roles ?? []).map((r) => r.id).filter(Boolean));
    if (enable) {
      currentAssigned.add(roleId);
    } else {
      currentAssigned.delete(roleId);
    }
    const roleIds = Array.from(currentAssigned);

    setUpdatingUserId(user.id);
    setError(undefined);
    try {
      const updated = await apiRequest<UserSummary>(`/api/admin/users/${user.id}/roles`, {
        method: 'PUT',
        body: JSON.stringify({ roleIds }),
      });
      setUsers((previous) =>
        previous.map((u) =>
          u.id === user.id ? { ...u, role: updated.role, roles: updated.roles } : u
        )
      );
    } catch (err) {
      const errorObj = err as Error & { status?: number; message?: string };
      if (errorObj.status === 401) {
        setError('Session expired. Please sign in again.');
        logout();
      } else if (errorObj.status === 403) {
        setError('You are not authorized to update this user.');
      } else {
        setError(errorObj.message || 'Failed to update user roles');
      }
    } finally {
      setUpdatingUserId(null);
    }
  };

  // Removed per-user assignment handlers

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

  if (!currentUser) {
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

  if (!isAuthorized) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <div className="rounded-2xl border border-yellow-200 bg-yellow-50 p-10 text-center shadow-lg">
          <AlertCircle className="mx-auto mb-4 h-10 w-10 text-yellow-500" />
          <h2 className="text-xl font-semibold text-yellow-900">
            You do not have permission to view user management.
          </h2>
          <p className="mt-2 text-sm text-yellow-800">
            Contact an administrator if you need additional access.
          </p>
        </div>
      </div>
    );
  }

  if (!isAuthorized) {
    return (
      <div className="flex min-h-[400px] items-center justify-center">
        <div className="rounded-2xl border border-yellow-200 bg-yellow-50 p-10 text-center shadow-lg">
          <AlertCircle className="mx-auto mb-4 h-10 w-10 text-yellow-500" />
          <h2 className="text-xl font-semibold text-yellow-900">
            You do not have permission to manage users.
          </h2>
          <p className="mt-2 text-sm text-yellow-800">
            Please contact an administrator if you believe this is an error.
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
          <p className="text-gray-600">Loading users...</p>
        </div>
      </div>
    );
  }

  // Multi-role UI uses `roles` with ids; no need for legacy validRoles list

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-gradient-to-br from-blue-600 to-indigo-600 p-8 shadow-xl">
        <div className="flex items-center gap-4">
          <div className="rounded-xl bg-white/20 p-3 backdrop-blur-sm">
            <Users className="h-8 w-8 text-white" />
          </div>
          <div>
            <h1 className="text-3xl font-bold text-white">User Management</h1>
            <p className="mt-1 text-blue-100">
              Manage user roles and their direct feature-level permissions. Changes apply instantly
              across all sessions.
            </p>
          </div>
        </div>
      </section>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 shadow-sm">
          <div className="flex items-center gap-3">
            <AlertCircle className="h-5 w-5 text-red-600" />
            <p className="text-sm font-medium text-red-800">{error}</p>
          </div>
        </div>
      )}

      {/* No per-user feature warnings */}

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        {users.map((user) => {
          const colors = getRoleBadgeColor(user.role);
          const isUpdating = updatingUserId === user.id;
          const isCurrentUser = currentUserId === user.id;
          // directFeatures removed

          return (
            <div
              key={user.id}
              className={`group relative overflow-hidden rounded-2xl border border-gray-200 bg-white p-6 shadow-lg transition-all hover:shadow-xl hover:scale-[1.02] ${
                isCurrentUser ? 'ring-2 ring-blue-400' : ''
              }`}
            >
              {isUpdating && (
                <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/80 backdrop-blur-sm">
                  <Loader size={32} />
                </div>
              )}

              <div className="mb-6 flex items-start justify-between gap-4">
                <div className="flex-1 min-w-0">
                  <div className="mb-2 flex items-center gap-3">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 text-lg font-bold text-white shadow-lg">
                      {(user.name || user.username || user.email || 'U').charAt(0).toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="truncate text-lg font-bold text-gray-900">
                          {user.name || user.username || user.email || 'User'}
                        </h3>
                        {isCurrentUser && (
                          <span className="shrink-0 rounded-full bg-blue-100 px-2 py-0.5 text-xs font-semibold text-blue-700">
                            You
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-gray-500">
                        {user.username && <span className="truncate">@{user.username}</span>}
                        {user.email && (
                          <>
                            {user.username && <span>·</span>}
                            <span className="truncate">{user.email}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
                <span
                  className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold border ${colors.bg} ${colors.text} ${colors.border}`}
                >
                  {getRoleDisplayName(user.role)}
                </span>
              </div>

              <div className="space-y-3">
                <UserRoleAssignments
                  user={user}
                  roles={roles}
                  isCurrentUser={isCurrentUser}
                  canUpdate={canUpdateUsers}
                  isUpdating={isUpdating}
                  onToggle={(u, id, enabled) => void toggleAssignedRole(u, id, enabled)}
                />

                {/* Direct per-user module overrides removed */}
              </div>

              <div className="mt-4 border-t border-gray-100 pt-4">
                <div className="flex items-center justify-between text-xs text-gray-500">
                  <span>Member since</span>
                  <span className="font-medium">
                    {user.createdAt
                      ? new Date(user.createdAt).toLocaleDateString('en-US', {
                          month: 'short',
                          year: 'numeric',
                        })
                      : 'N/A'}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {users.length === 0 && (
        <div className="rounded-2xl border border-gray-200 bg-white p-12 text-center">
          <UserX className="mx-auto h-16 w-16 text-gray-400" />
          <p className="mt-4 text-lg font-semibold text-gray-900">No users found</p>
          <p className="mt-2 text-gray-600">Users will appear here once they register.</p>
        </div>
      )}

      {/* No per-user module permission modal */}
    </div>
  );
}
