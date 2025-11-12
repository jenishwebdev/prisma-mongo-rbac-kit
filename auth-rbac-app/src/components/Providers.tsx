'use client';

import type { PropsWithChildren } from 'react';
import { AuthProvider } from '@/contexts/AuthContext';
import { ModulesProvider } from '@/contexts/ModulesContext';

export default function Providers({ children }: PropsWithChildren) {
  return (
    <AuthProvider>
      <ModulesProvider>{children}</ModulesProvider>
    </AuthProvider>
  );
}
