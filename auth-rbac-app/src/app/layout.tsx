import type { Metadata } from 'next';
import Providers from '@/components/Providers';
import AppFooter from '@/components/layout/AppFooter';
import Sidebar from '@/components/layout/Sidebar';
import './globals.css';

export const metadata: Metadata = {
  title: 'RBAC Auth Demo',
  description: 'Next.js demo with authentication, RBAC, and feature flagging',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-50 text-gray-900">
        <Providers>
          <div className="relative min-h-screen">
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,_rgba(59,130,246,0.12),_transparent_55%)]" />
            <div className="relative z-10 flex min-h-screen">
              <Sidebar />
              <main className="flex-1">
                <div className="mx-auto w-full max-w-7xl px-6 py-10">
                  <div className="mx-auto max-w-6xl">{children}</div>
                </div>
                <AppFooter />
              </main>
            </div>
          </div>
        </Providers>
      </body>
    </html>
  );
}
