/**
 * User Role Helper Functions
 * Utilities for working with user roles
 */

/**
 * Gets role badge color based on role name
 */
export function getRoleBadgeColor(roleName: string): {
  bg: string;
  text: string;
  border: string;
} {
  const roleColors: Record<string, { bg: string; text: string; border: string }> = {
    SUPER_ADMIN: {
      bg: 'bg-purple-100',
      text: 'text-purple-700',
      border: 'border-purple-300',
    },
    'main-admin': {
      bg: 'bg-purple-100',
      text: 'text-purple-700',
      border: 'border-purple-300',
    },
    ADMIN: {
      bg: 'bg-indigo-100',
      text: 'text-indigo-700',
      border: 'border-indigo-300',
    },
    MANAGER: {
      bg: 'bg-green-100',
      text: 'text-green-700',
      border: 'border-green-300',
    },
    SUPERVISOR: {
      bg: 'bg-yellow-100',
      text: 'text-yellow-700',
      border: 'border-yellow-300',
    },
    USER: {
      bg: 'bg-gray-100',
      text: 'text-gray-700',
      border: 'border-gray-300',
    },
    user: {
      bg: 'bg-gray-100',
      text: 'text-gray-700',
      border: 'border-gray-300',
    },
  };

  return roleColors[roleName] || roleColors.USER;
}

/**
 * Gets role display name (formatted for UI)
 */
export function getRoleDisplayName(roleName: string): string {
  const displayNames: Record<string, string> = {
    SUPER_ADMIN: 'Super Admin',
    'main-admin': 'Super Admin',
    ADMIN: 'Admin',
    MANAGER: 'Manager',
    SUPERVISOR: 'Supervisor',
    USER: 'User',
    user: 'User',
    admin: 'Admin',
  };

  return displayNames[roleName] || roleName;
}
