'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { getRoleBadgeColor, getRoleDisplayName } from '@/lib/userRoleHelpers';
import { Home, Users, Shield, Settings, Lock } from 'lucide-react';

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
];

export default function Sidebar() {
  const pathname = usePathname();
  const { user, loading, hasModulePermission, logout } = useAuth();
  const isAuthenticated = Boolean(user?.id);
  const userRole = user?.role || 'USER';
  const roleColors = getRoleBadgeColor(userRole);

  const visible = navItems.filter((item) => {
    if (!item.requiredModule) return true;
    if (loading) return false;
    const action = (item.requiredAction ?? 'read') as ModuleAction;
    return hasModulePermission(item.requiredModule, action);
  });

  return (
    <aside className="hidden w-64 shrink-0 border-r border-gray-200 bg-white/70 backdrop-blur md:flex md:flex-col">
      <div className="flex items-center gap-3 px-5 py-4">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 shadow-lg">
          <Lock className="h-6 w-6 text-white" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-gray-900">
            {user?.name || user?.email || user?.username || 'User'}
          </p>
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold border ${roleColors.bg} ${roleColors.text} ${roleColors.border}`}
          >
            {getRoleDisplayName(userRole)}
          </span>
        </div>
      </div>

      <nav className="flex-1 space-y-1 px-3 py-2">
        {visible.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-semibold transition-all ${
                active
                  ? 'bg-blue-50 text-blue-600'
                  : 'text-gray-700 hover:bg-gray-50 hover:text-gray-900'
              }`}
            >
              <Icon className="h-5 w-5" />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {isAuthenticated && (
        <div className="border-t border-gray-200 px-3 py-3">
          <button
            type="button"
            onClick={logout}
            className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm font-semibold text-gray-700 transition-all hover:border-red-300 hover:bg-red-50 hover:text-red-600"
          >
            Sign out
          </button>
        </div>
      )}
    </aside>
  );
}
