'use client';

import Link from 'next/link';
import { LogIn, Lock } from 'lucide-react';
import Loader from '@/components/loading/Loader';
import FeatureAccessModal from '@/components/dashboard/FeatureAccessModal';
import DashboardHeader from '@/components/dashboard/DashboardHeader';
import AccountInfo from '@/components/dashboard/AccountInfo';
import FeatureGrid from '@/components/dashboard/FeatureGrid';
import { useDashboardPage } from './useDashboardPage';

export default function DashboardPage() {
  const {
    user,
    loading,
    features,
    featuresLoading,
    featuresError,
    managementShortcuts,
    fetchFeatures,
    featureModal,
    setFeatureModal,
    apiGet,
    apiRequest,
  } = useDashboardPage();

  if (loading) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center">
        <div className="text-center">
          <Loader size={48} className="mx-auto mb-4" />
          <p className="text-gray-600">Loading your dashboard...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center">
        <div className="mx-auto max-w-lg space-y-8 rounded-2xl bg-white/90 p-12 text-center shadow-2xl ring-1 ring-gray-200/50 backdrop-blur-sm">
          <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-500 to-indigo-600 shadow-lg">
            <Lock className="h-10 w-10 text-white" />
          </div>
          <div>
            <h2 className="text-4xl font-bold text-gray-900">Welcome to Access Control</h2>
            <p className="mt-4 text-lg text-gray-600">
              Sign in to access your personalized dashboard and manage your account.
            </p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:justify-center">
            <Link
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-8 py-3.5 text-base font-semibold text-white shadow-lg shadow-blue-500/30 transition-all hover:scale-105 hover:shadow-xl hover:shadow-blue-500/40"
              href="/auth/signin"
            >
              <LogIn className="h-5 w-5" />
              Sign In
            </Link>
            <Link
              className="inline-flex items-center justify-center gap-2 rounded-xl border-2 border-gray-300 px-8 py-3.5 text-base font-semibold text-gray-700 transition-all hover:border-blue-500 hover:bg-blue-50 hover:text-blue-600"
              href="/auth/signup"
            >
              Create Account
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <DashboardHeader
        name={user.name}
        username={user.username}
        email={user.email}
        role={user.role}
        managementShortcuts={managementShortcuts}
      />

      <AccountInfo email={user.email} username={user.username} role={user.role} />

      <FeatureGrid
        features={features}
        loading={featuresLoading}
        error={featuresError}
        onOpenModal={(access) => setFeatureModal(access)}
      />

      {featureModal && (
        <FeatureAccessModal
          feature={featureModal.feature}
          isOpen={Boolean(featureModal)}
          onClose={() => setFeatureModal(null)}
          onRefresh={fetchFeatures}
          canRead={featureModal.allowed.read}
          canCreate={featureModal.allowed.create}
          canUpdate={featureModal.allowed.update}
          canDelete={featureModal.allowed.delete}
          apiGet={apiGet}
          apiRequest={apiRequest}
        />
      )}
    </div>
  );
}
