'use client';

import { Loader2 } from 'lucide-react';

type LoaderProps = {
  size?: number;
  className?: string;
  label?: string;
  center?: boolean;
};

export default function Loader({ size = 24, className = '', label, center = false }: LoaderProps) {
  const content = (
    <div className={`inline-flex items-center gap-2 ${className}`}>
      <Loader2 className="animate-spin text-blue-600" style={{ width: size, height: size }} />
      {label ? <span className="text-sm text-gray-600">{label}</span> : null}
    </div>
  );

  if (center) {
    return <div className="flex min-h-[200px] items-center justify-center">{content}</div>;
  }

  return content;
}
