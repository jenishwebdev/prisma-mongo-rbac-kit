'use client';

import type { FeaturePermission } from '@/lib/featurePermissions';

export interface FeatureItem {
  id: string;
  key: string;
  name: string;
  description?: string | null;
  icon?: string | null;
  permissions: FeaturePermission[];
}

export interface ModulesSummaryResponse {
  modules: FeatureItem[];
}
