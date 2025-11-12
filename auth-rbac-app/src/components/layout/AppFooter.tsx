'use client';

export default function AppFooter() {
  return (
    <footer className="relative z-10 border-t border-gray-200 bg-white/70">
      <div className="mx-auto w-full max-w-7xl px-6 py-6 text-sm text-gray-600">
        <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
          <p>&copy; {new Date().getFullYear()} Access Control Studio. All rights reserved.</p>
          <p>
            Need help?{' '}
            <a className="text-blue-600 hover:underline" href="mailto:support@example.com">
              support@example.com
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
