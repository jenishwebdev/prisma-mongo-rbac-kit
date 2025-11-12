'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import type { FeaturePermission } from '@/lib/featurePermissions';
import type { FeatureItem, ModulesSummaryResponse } from './types';
import type { LucideIcon } from 'lucide-react';
import { Users, Shield, Settings } from 'lucide-react';

export type FeatureAccess = {
  feature: FeatureItem;
  allowed: Record<FeaturePermission, boolean>;
};

export type ManagementShortcut = {
  key: string;
  label: string;
  description: string;
  href: string;
  icon: LucideIcon;
};

const SHORTCUTS: ManagementShortcut[] = [
  {
    key: 'users',
    label: 'Manage Users',
    description: 'User Management',
    href: '/admin/users',
    icon: Users,
  },
  {
    key: 'roles',
    label: 'Manage Roles',
    description: 'Role Management',
    href: '/admin/roles',
    icon: Shield,
  },
  {
    key: 'modules',
    label: 'Manage Modules',
    description: 'Module Management',
    href: '/admin/modules',
    icon: Settings,
  },
];

export function useDashboardPage() {
  const { user, loading, apiGet, apiRequest, logout, hasModulePermission, modulePermissions } =
    useAuth();

  const [features, setFeatures] = useState<FeatureItem[]>([]);
  const [featuresLoading, setFeaturesLoading] = useState(false);
  const [featuresError, setFeaturesError] = useState<string | undefined>();
  const [featureModal, setFeatureModal] = useState<FeatureAccess | null>(null);

  const managementShortcuts = useMemo(() => {
    if (!user) return [] as ManagementShortcut[];
    return SHORTCUTS.filter((s) => hasModulePermission(s.key, 'read'));
  }, [hasModulePermission, user]);

  const fetchFeatures = useCallback(async () => {
    if (!user) {
      setFeatures([]);
      setFeaturesError(undefined);
      setFeaturesLoading(false);
      return;
    }
    setFeaturesLoading(true);
    setFeaturesError(undefined);
    try {
      // Load summary metadata
      const summary = await apiGet<ModulesSummaryResponse>('/api/admin/modules/summary');
      const summaryItems = summary.modules ?? [];

      // Allowed module keys based on role permissions from context
      const allowedKeys = Object.entries(modulePermissions || {})
        .filter(
          ([, perms]) => perms && (perms.read || perms.create || perms.update || perms.delete)
        )
        .map(([key]) => key.toLowerCase());
      const allowedSet = new Set(allowedKeys);

      // Build union: any module present in summary OR present in allowedSet
      const byKey = new Map<string, FeatureItem>();
      const byNameLower = new Map<string, FeatureItem>();
      summaryItems.forEach((it) => {
        byKey.set((it.key || it.name).toLowerCase(), it);
        if (it.name) byNameLower.set(it.name.toLowerCase(), it);
      });

      const unionKeys = new Set<string>();
      summaryItems.forEach((it) => unionKeys.add((it.key || it.name).toLowerCase()));
      allowedSet.forEach((k) => unionKeys.add(k));

      const unionList: FeatureItem[] = [];
      unionKeys.forEach((k) => {
        // Prefer summary metadata if available
        const fromSummary = byKey.get(k) || byNameLower.get(k);
        if (fromSummary) {
          unionList.push(fromSummary);
        } else {
          // Fallback item synthesized from permission key
          const originalName = k;
          unionList.push({
            id: originalName,
            key: originalName,
            name: originalName,
            description: undefined,
            icon: undefined,
            permissions: [], // not used by grid; allowed computed via hasModulePermission
          });
        }
      });

      // Final filter: keep only modules that the user can read (role-based)
      const visible = unionList.filter((it) => hasModulePermission(it.key, 'read'));
      setFeatures(visible);
    } catch (err) {
      const errorObj = err as Error & { status?: number };
      if (errorObj.status === 401) {
        setFeaturesError('Session expired. Please sign in again.');
        logout();
      } else {
        setFeaturesError(errorObj.message || 'Failed to load features');
      }
    } finally {
      setFeaturesLoading(false);
    }
  }, [apiGet, logout, user, modulePermissions, hasModulePermission]);

  useEffect(() => {
    if (!user) {
      setFeatures([]);
      setFeaturesError(undefined);
      setFeaturesLoading(false);
      return;
    }
    void fetchFeatures();
  }, [fetchFeatures, user, modulePermissions]);

  return {
    // auth
    user,
    loading,
    apiGet,
    apiRequest,

    // data
    features,
    featuresLoading,
    featuresError,
    managementShortcuts,

    // actions/state
    fetchFeatures,
    featureModal,
    setFeatureModal,
  } as const;
}
