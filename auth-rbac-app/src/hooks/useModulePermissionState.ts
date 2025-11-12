'use client';

import { useCallback, useMemo, useState } from 'react';

export type ModuleAction = 'read' | 'create' | 'update' | 'delete';
export type ModulePermissionsFlags = Record<ModuleAction, boolean>;

export function useModulePermissionState(defaultPerms?: ModulePermissionsFlags) {
  const defaults: ModulePermissionsFlags = useMemo(
    () => defaultPerms ?? { read: false, create: false, update: false, delete: false },
    [defaultPerms]
  );
  const [state, setState] = useState<Record<string, ModulePermissionsFlags>>({});

  const toggle = useCallback(
    (module: string, action: ModuleAction, enabled: boolean) => {
      setState((prev) => {
        const current = prev[module] ?? defaults;
        const next: ModulePermissionsFlags = {
          ...current,
          [action]: enabled,
        } as ModulePermissionsFlags;
        if ((action !== 'read' && enabled) || next.create || next.update || next.delete) {
          next.read = true;
        }
        return { ...prev, [module]: next };
      });
    },
    [defaults]
  );

  const setAllFor = useCallback(
    (modules: string[], action: ModuleAction, enabled: boolean) => {
      setState((prev) => {
        const next: Record<string, ModulePermissionsFlags> = { ...prev };
        modules.forEach((name) => {
          const current = next[name] ?? defaults;
          const updated: ModulePermissionsFlags = {
            ...current,
            [action]: enabled,
          } as ModulePermissionsFlags;
          if (
            (action !== 'read' && enabled) ||
            updated.create ||
            updated.update ||
            updated.delete
          ) {
            updated.read = true;
          }
          next[name] = updated;
        });
        return next;
      });
    },
    [defaults]
  );

  const setAllCrud = useCallback((modules: string[], enabled: boolean) => {
    setState((prev) => {
      const next: Record<string, ModulePermissionsFlags> = { ...prev };
      modules.forEach((name) => {
        next[name] = { read: enabled, create: enabled, update: enabled, delete: enabled };
      });
      return next;
    });
  }, []);

  const clearAll = useCallback((modules: string[]) => {
    setState((prev) => {
      const next: Record<string, ModulePermissionsFlags> = { ...prev };
      modules.forEach((name) => {
        next[name] = { read: false, create: false, update: false, delete: false };
      });
      return next;
    });
  }, []);

  const buildPayload = useCallback(
    (modules: string[]) => {
      return modules.map((name) => ({ module: name, permissions: state[name] ?? defaults }));
    },
    [defaults, state]
  );

  return {
    state,
    setState,
    defaults,
    toggle,
    setAllFor,
    setAllCrud,
    clearAll,
    buildPayload,
  } as const;
}
