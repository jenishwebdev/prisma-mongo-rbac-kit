/**
 * User-related types for the admin users page
 */

import type { FeaturePermission } from '@/lib/featurePermissions';

export interface DirectFeatureAssignment {
  featureId: string;
  permissions: FeaturePermission[];
}

export interface UserSummary {
  id: string;
  name?: string | null;
  username?: string | null;
  email?: string | null;
  role: string;
  roles?: Array<{ id: string; name: string }>;
  isMainAdmin: boolean;
  createdAt?: string;
  updatedAt?: string;
  directFeatures: DirectFeatureAssignment[];
}

export interface RoleSummary {
  id: string;
  name: string;
  hierarchy: number;
}

export interface FeatureSummary {
  id: string;
  key: string;
  name: string;
  description?: string | null;
  icon?: string | null;
  isActive: boolean;
}
