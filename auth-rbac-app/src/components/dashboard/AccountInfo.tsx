'use client';

import { Mail, User as UserIcon, Shield, CheckCircle2 } from 'lucide-react';
import { getRoleDisplayName } from '@/lib/userRoleHelpers';

type Props = {
  email?: string | null;
  username?: string | null;
  role: string;
};

export default function AccountInfo({ email, username, role }: Props) {
  return (
    <section className="rounded-2xl bg-white p-8 shadow-lg ring-1 ring-gray-200/50">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-900">Account Information</h2>
        <p className="mt-1 text-sm text-gray-600">Manage your account details and preferences</p>
      </div>
      <div className="grid gap-6 sm:grid-cols-2">
        <div className="group rounded-xl border border-gray-200 bg-gray-50/50 p-6 transition-all hover:border-blue-300 hover:bg-blue-50/30">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-blue-100 p-2.5">
              <Mail className="h-5 w-5 text-blue-600" />
            </div>
            <div className="flex-1">
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                Email Address
              </p>
              <p className="mt-1 text-lg font-semibold text-gray-900">{email || 'Not set'}</p>
            </div>
          </div>
        </div>
        <div className="group rounded-xl border border-gray-200 bg-gray-50/50 p-6 transition-all hover:border-blue-300 hover:bg-blue-50/30">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-indigo-100 p-2.5">
              <UserIcon className="h-5 w-5 text-indigo-600" />
            </div>
            <div className="flex-1">
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                Username
              </p>
              <p className="mt-1 text-lg font-semibold text-gray-900">@{username || 'Not set'}</p>
            </div>
          </div>
        </div>
        <div className="group rounded-xl border border-gray-200 bg-gray-50/50 p-6 transition-all hover:border-blue-300 hover:bg-blue-50/30">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-purple-100 p-2.5">
              <Shield className="h-5 w-5 text-purple-600" />
            </div>
            <div className="flex-1">
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">Role</p>
              <p className="mt-1 text-lg font-semibold text-gray-900">{getRoleDisplayName(role)}</p>
            </div>
          </div>
        </div>
        <div className="group rounded-xl border border-gray-200 bg-gray-50/50 p-6 transition-all hover:border-blue-300 hover:bg-blue-50/30">
          <div className="flex items-center gap-3">
            <div className="rounded-lg bg-green-100 p-2.5">
              <CheckCircle2 className="h-5 w-5 text-green-600" />
            </div>
            <div className="flex-1">
              <p className="text-xs font-semibold uppercase tracking-wide text-gray-500">
                Account Status
              </p>
              <p className="mt-1 text-lg font-semibold text-green-600">Active</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
