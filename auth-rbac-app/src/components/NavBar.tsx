'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { getRoleDisplayName, getRoleBadgeColor } from '@/lib/userRoleHelpers';
import { Home, Users, Lock, LogOut, Shield, Settings } from 'lucide-react';

type ModuleAction = 'read' | 'create' | 'update' | 'delete';

type NavItem = {
  href: string;
  label: string;
  icon: typeof Home;
  requiredModule?: string;
  requiredAction?: ModuleAction;
};

const navItems: NavItem[] = [
  { href: '/', label: 'Dashboard', icon: Home },
  {
    href: '/admin/users',
    label: 'Users',
    icon: Users,
    requiredModule: 'users',
    requiredAction: 'read',
  },
  {
    href: '/admin/roles',
    label: 'Roles',
    icon: Shield,
    requiredModule: 'roles',
    requiredAction: 'read',
  },
  {
    href: '/admin/modules',
    label: 'Modules',
    icon: Settings,
    requiredModule: 'modules',
    requiredAction: 'read',
  },
  {
    href: '/customers',
    label: 'Customers',
    icon: Settings,
    requiredModule: 'customers',
    requiredAction: 'read',
  },
  {
    href: '/products',
    label: 'Products',
    icon: Settings,
    requiredModule: 'products',
    requiredAction: 'read',
  },
  {
    href: '/orders',
    label: 'Orders',
    icon: Settings,
    requiredModule: 'orders',
    requiredAction: 'read',
  },
  {
    href: '/tickets',
    label: 'Tickets',
    icon: Settings,
    requiredModule: 'tickets',
    requiredAction: 'read',
  },
];

const NavBar = () => {
  const pathname = usePathname();
  const { user, logout, hasModulePermission, loading } = useAuth();
  const isAuthenticated = Boolean(user?.id);
  const userRole = user?.role || 'USER';
  const roleColors = getRoleBadgeColor(userRole);

  const visibleNavItems = navItems.filter((item) => {
    if (!item.requiredModule) {
      return true;
    }
    const action = (item.requiredAction ?? 'read') as ModuleAction;
    // While auth is loading, defer gating to avoid flicker; items appear after permissions resolve
    if (loading) return false;
    return hasModulePermission(item.requiredModule, action);
  });

  return (
    <header className="sticky top-0 z-50 border-b border-gray-200/80 bg-white/80 backdrop-blur-lg shadow-sm">
      <div className="mx-auto flex w-full max-w-7xl items-center justify-between px-4 py-4 sm:px-6">
        <div className="flex items-center gap-4">
          <Link href="/" className="flex items-center gap-2 group">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 shadow-lg transition-transform group-hover:scale-110">
              <Lock className="h-6 w-6 text-white" />
            </div>
            <span className="hidden text-xl font-bold text-gray-900 sm:block">Access Control</span>
          </Link>
        </div>

        {isAuthenticated && visibleNavItems.length > 0 && (
          <nav className="hidden items-center gap-1 md:flex">
            {visibleNavItems.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-all ${
                    active
                      ? 'bg-blue-50 text-blue-600 shadow-sm'
                      : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                  }`}
                >
                  <Icon className="h-5 w-5" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        )}

        <div className="flex items-center gap-3">
          {isAuthenticated ? (
            <>
              <div className="hidden items-center gap-3 text-right md:flex">
                <div className="text-right">
                  <p className="text-sm font-semibold text-gray-900">
                    {user?.name || user?.email || user?.username || 'User'}
                  </p>
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold border ${roleColors.bg} ${roleColors.text} ${roleColors.border}`}
                    >
                      {getRoleDisplayName(userRole)}
                    </span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={logout}
                className="flex items-center gap-2 rounded-xl border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 transition-all hover:border-red-300 hover:bg-red-50 hover:text-red-600"
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">Sign out</span>
              </button>
            </>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                href="/auth/signin"
                className="rounded-xl border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 transition-all hover:border-blue-500 hover:bg-blue-50 hover:text-blue-600"
              >
                Sign in
              </Link>
              <Link
                href="/auth/signup"
                className="rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-lg shadow-blue-500/30 transition-all hover:scale-105 hover:shadow-xl hover:shadow-blue-500/40"
              >
                Sign up
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

export default NavBar;
