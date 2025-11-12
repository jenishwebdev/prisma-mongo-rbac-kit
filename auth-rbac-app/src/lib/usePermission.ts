import { useMemo } from 'react';
import { useAuth } from '@/contexts/AuthContext';

export type ModuleAction = 'read' | 'create' | 'update' | 'delete';

export function usePermission(module: string, action: ModuleAction): boolean {
  const { hasModulePermission } = useAuth();
  return useMemo(() => hasModulePermission(module, action), [action, hasModulePermission, module]);
}

export function canUser(
  user: { role?: string; roles?: Array<{ id: string; name: string }> } | null,
  hasModulePermission: (module: string, action: ModuleAction) => boolean,
  module: string,
  action: ModuleAction
): boolean {
  if (!user) return false;
  return hasModulePermission(module, action);
}
