'use client';

import Link from 'next/link';
import { User as UserIcon, Shield } from 'lucide-react';
import type { ManagementShortcut } from '@/app/dashboard/useDashboardPage';
import { getRoleBadgeColor, getRoleDisplayName } from '@/lib/userRoleHelpers';

type Props = {
  name?: string | null;
  username?: string | null;
  email?: string | null;
  role: string;
  managementShortcuts: ManagementShortcut[];
};

export default function DashboardHeader({
  name,
  username,
  email,
  role,
  managementShortcuts,
}: Props) {
  const roleColors = getRoleBadgeColor(role);

  return (
    <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-blue-600 via-indigo-600 to-purple-600 p-8 shadow-2xl sm:p-12">
      <div className="absolute inset-0 bg-[url('/grid.svg')] opacity-10"></div>
      <div className="relative z-10">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex-1 space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/20 px-4 py-1.5 text-sm font-semibold text-white backdrop-blur-sm">
              <UserIcon className="h-4 w-4" />
              Welcome back
            </div>
            <h1 className="text-4xl font-bold text-white sm:text-5xl">
              {name || username || email || 'User'}
            </h1>
            <div className="flex flex-wrap items-center gap-3">
              <span
                className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-semibold ${roleColors.bg} ${roleColors.text} ${roleColors.border} border`}
              >
                {getRoleDisplayName(role)}
              </span>
              <span className="text-sm text-white/80">
                Member since{' '}
                {new Date().toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}
              </span>
            </div>
          </div>
          {managementShortcuts.length > 0 && (
            <div className="grid w-full grid-cols-1 gap-4 sm:grid-cols-2 lg:w-auto lg:max-w-md">
              {managementShortcuts.map((shortcut) => {
                const Icon = shortcut.icon;
                return (
                  <Link
                    key={shortcut.key}
                    href={shortcut.href}
                    className="rounded-xl bg-white/10 p-6 backdrop-blur-sm transition-all hover:bg-white/15"
                  >
                    <div className="flex items-center gap-3">
                      <div className="rounded-lg bg-white/20 p-2">
                        {Icon ? (
                          <Icon className="h-6 w-6 text-white" />
                        ) : (
                          <Shield className="h-6 w-6 text-white" />
                        )}
                      </div>
                      <div>
                        <p className="text-xs font-medium uppercase tracking-wide text-white/60">
                          {shortcut.description}
                        </p>
                        <p className="mt-1 text-lg font-semibold text-white">{shortcut.label}</p>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
