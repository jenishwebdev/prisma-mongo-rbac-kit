export const FEATURE_PERMISSIONS = ['read', 'create', 'update', 'delete'] as const;

export type FeaturePermission = (typeof FEATURE_PERMISSIONS)[number];

export const FEATURE_PERMISSION_LABELS: Record<FeaturePermission, string> = {
  read: 'Read',
  create: 'Create',
  update: 'Update',
  delete: 'Delete',
};
