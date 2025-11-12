'use client';

import { useCallback, useMemo, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import type { UserSummary, RoleSummary } from './types';

const USER_MANAGEMENT_FEATURE_KEY = 'users';
const ROLE_MANAGEMENT_FEATURE_KEY = 'roles';

type UsersResponse = { users: UserSummary[] };
type RolesResponse = { roles: RoleSummary[] };

export function useUsersPage() {
  const { apiGet, hasModulePermission, logout } = useAuth();

  const [users, setUsers] = useState<UserSummary[]>([]);
  const [roles, setRoles] = useState<RoleSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | undefined>();

  const canReadUsers = hasModulePermission(USER_MANAGEMENT_FEATURE_KEY, 'read');
  const canUpdateUsers = hasModulePermission(USER_MANAGEMENT_FEATURE_KEY, 'update');
  const canReadRoles = hasModulePermission(ROLE_MANAGEMENT_FEATURE_KEY, 'read');

  const refresh = useCallback(async () => {
    if (!canReadUsers) {
      setUsers([]);
      setRoles([]);
      return;
    }
    setLoading(true);
    setError(undefined);
    try {
      const usersPromise = apiGet<UsersResponse>('/api/admin/users');
      const rolesPromise = canReadRoles
        ? apiGet<RolesResponse>('/api/admin/roles')
        : Promise.resolve<RolesResponse>({ roles: [] });
      const [usersData, rolesData] = await Promise.all([usersPromise, rolesPromise]);
      setUsers(
        (usersData.users ?? []).map((u) => ({ ...u, directFeatures: u.directFeatures ?? [] }))
      );
      setRoles((rolesData.roles ?? []).slice().sort((a, b) => b.hierarchy - a.hierarchy));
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
    } finally {
      setLoading(false);
    }
  }, [apiGet, canReadRoles, canReadUsers, logout]);

  const value = useMemo(
    () => ({
      users,
      setUsers,
      roles,
      setRoles,
      loading,
      error,
      setError,
      refresh,
      canReadUsers,
      canUpdateUsers,
      canReadRoles,
    }),
    [error, loading, refresh, roles, users, canReadRoles, canReadUsers, canUpdateUsers]
  );

  return value;
}
