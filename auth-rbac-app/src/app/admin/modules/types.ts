import type { FeaturePermission } from '@/lib/featurePermissions';

export interface ModuleRoleAssignment {
  id: string;
  name: string;
  permissions: FeaturePermission[];
}

export interface Module {
  id: string;
  key: string;
  name: string;
  description?: string | null;
  icon?: string | null;
  isActive: boolean;
  assignedRoles: ModuleRoleAssignment[];
}

export interface ModuleWithDates extends Module {
  createdAt: string;
  updatedAt: string;
}

export interface ModuleFormData {
  key: string;
  name: string;
  description: string;
  icon: string;
  isActive: boolean;
}
