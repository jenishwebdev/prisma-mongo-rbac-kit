'use client';

import Link from 'next/link';
import { Settings, Shield, AlertCircle } from 'lucide-react';
import Loader from '@/components/loading/Loader';
import { useAuth } from '@/contexts/AuthContext';
import {
  FEATURE_PERMISSIONS,
  FEATURE_PERMISSION_LABELS,
  type FeaturePermission,
} from '@/lib/featurePermissions';
import type { FeatureItem } from '@/app/dashboard/types';
import type { FeatureAccess } from '@/app/dashboard/useDashboardPage';

type Props = {
  features: FeatureItem[];
  loading: boolean;
  error?: string;
  onOpenModal: (access: FeatureAccess) => void;
};

const DEFAULT_FEATURE_ROUTE = '/modules';
const FEATURE_ROUTE_OVERRIDES: Record<string, string> = {
  users: '/admin/users',
  roles: '/admin/roles',
  modules: '/admin/modules',
  customers: '/customers',
  products: '/products',
  orders: '/orders',
  tickets: '/tickets',
};

const PERMISSION_PATH_SUFFIX: Record<FeaturePermission, string> = {
  read: '',
  create: '',
  update: '',
  delete: '',
};

const FEATURE_PERMISSION_LABEL_HELPERS: Record<FeaturePermission, string> = {
  read: 'Open feature overview',
  create: 'Start a new entry',
  update: 'Edit existing entries',
  delete: 'Remove entries',
};

function buildFeatureActionPath(featureKey: string, permission: FeaturePermission) {
  const normalizedKey = featureKey.toLowerCase();
  const baseRoute =
    FEATURE_ROUTE_OVERRIDES[normalizedKey] ?? `${DEFAULT_FEATURE_ROUTE}/${normalizedKey}`;
  const suffix = PERMISSION_PATH_SUFFIX[permission] ?? '';
  const path = `${baseRoute}${suffix}`;
  return path.replace(/\/{2,}/g, '/');
}

export default function FeatureGrid({ features, loading, error, onOpenModal }: Props) {
  const { hasModulePermission } = useAuth();
  if (loading) {
    return (
      <section className="rounded-2xl bg-white p-8 shadow-lg ring-1 ring-gray-200/50">
        <div className="flex min-h-[200px] items-center justify-center">
          <Loader size={32} />
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section className="rounded-2xl bg-white p-8 shadow-lg ring-1 ring-gray-200/50">
        <div className="rounded-xl border border-red-200 bg-red-50 p-4">
          <div className="flex items-center gap-3">
            <AlertCircle className="h-5 w-5 text-red-600" />
            <p className="text-sm font-medium text-red-800">{error}</p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="rounded-2xl bg-white p-8 shadow-lg ring-1 ring-gray-200/50">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-900">Available Features</h2>
        <p className="mt-1 text-sm text-gray-600">Features available through your roles</p>
      </div>

      {features.length > 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features
            .filter((feature) => hasModulePermission(feature.key, 'read'))
            .map((feature) => {
              const allowedLocal = FEATURE_PERMISSIONS.reduce<Record<FeaturePermission, boolean>>(
                (acc, p) => {
                  acc[p] = hasModulePermission(feature.key, p);
                  return acc;
                },
                { read: false, create: false, update: false, delete: false }
              );
              const hasManage = allowedLocal.create || allowedLocal.update || allowedLocal.delete;
              const granted = FEATURE_PERMISSIONS.filter((p) => allowedLocal[p]);
              return (
                <div
                  key={feature.id}
                  className="group relative overflow-hidden rounded-xl border border-gray-200 bg-gradient-to-br from-white to-gray-50/50 p-6 transition-all hover:border-purple-300 hover:shadow-lg hover:scale-[1.02]"
                >
                  <div className="flex items-start gap-4">
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-purple-100 to-indigo-100 shadow-sm">
                      <Settings className="h-6 w-6 text-purple-600" />
                    </div>
                    <div className="flex-1 min-w-0 space-y-3">
                      <div>
                        <h3 className="text-lg font-bold text-gray-900">{feature.name}</h3>
                        {feature.description && (
                          <p className="mt-1 text-sm text-gray-600 line-clamp-2">
                            {feature.description}
                          </p>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 rounded-full bg-purple-50 px-2.5 py-1 text-xs font-semibold text-purple-700 border border-purple-200">
                          <Shield className="h-3 w-3" />
                          {feature.key}
                        </span>
                        <div className="flex flex-wrap gap-2 text-[10px] font-semibold uppercase tracking-wide text-purple-700">
                          {granted.length > 0 ? (
                            granted.map((permission) => {
                              const actionPath = buildFeatureActionPath(feature.key, permission);
                              const helper = FEATURE_PERMISSION_LABEL_HELPERS[permission];
                              const label = FEATURE_PERMISSION_LABELS[permission];
                              return (
                                <Link
                                  key={permission}
                                  href={actionPath}
                                  className="inline-flex items-center gap-1 rounded-full border border-purple-200 bg-white px-2 py-0.5 shadow-sm transition-colors hover:border-purple-400 hover:text-purple-900"
                                  title={helper}
                                >
                                  <span>{label}</span>
                                </Link>
                              );
                            })
                          ) : (
                            <span className="rounded-full bg-white px-2 py-0.5 shadow-sm text-gray-500">
                              Read
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => onOpenModal({ feature, allowed: allowedLocal })}
                          className="inline-flex items-center gap-2 rounded-lg border border-purple-200 px-3 py-1.5 text-xs font-semibold text-purple-700 transition-all hover:border-purple-400 hover:bg-purple-50"
                        >
                          Manage Access
                        </button>
                        {!hasManage && (
                          <span className="inline-flex items-center gap-1 rounded-lg border border-yellow-200 bg-yellow-50 px-3 py-1.5 text-[11px] font-medium text-yellow-700">
                            View Only
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
        </div>
      ) : (
        <div className="rounded-xl border border-gray-200 bg-gray-50 p-10 text-center">
          <Settings className="mx-auto h-12 w-12 text-gray-400" />
          <h2 className="mt-4 text-xl font-bold text-gray-900">No Features Available</h2>
          <p className="mt-2 text-gray-600">
            No features have been assigned to your role yet. Contact an administrator to get access.
          </p>
        </div>
      )}
    </section>
  );
}
