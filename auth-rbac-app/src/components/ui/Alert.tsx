'use client';

import { X, AlertTriangle, Info, CheckCircle2 } from 'lucide-react';

type AlertVariant = 'error' | 'warning' | 'info' | 'success';

type AlertProps = {
  variant?: AlertVariant;
  title?: string;
  message?: string | React.ReactNode;
  onClose?: () => void;
  className?: string;
};

const variantStyles: Record<
  AlertVariant,
  { container: string; icon: JSX.Element; text: string; border: string; bg: string }
> = {
  error: {
    container: 'border-red-200 bg-red-50',
    icon: <AlertTriangle className="h-4 w-4 text-red-600" />,
    text: 'text-red-800',
    border: 'border-red-200',
    bg: 'bg-red-50',
  },
  warning: {
    container: 'border-yellow-200 bg-yellow-50',
    icon: <AlertTriangle className="h-4 w-4 text-yellow-600" />,
    text: 'text-yellow-800',
    border: 'border-yellow-200',
    bg: 'bg-yellow-50',
  },
  info: {
    container: 'border-blue-200 bg-blue-50',
    icon: <Info className="h-4 w-4 text-blue-600" />,
    text: 'text-blue-800',
    border: 'border-blue-200',
    bg: 'bg-blue-50',
  },
  success: {
    container: 'border-green-200 bg-green-50',
    icon: <CheckCircle2 className="h-4 w-4 text-green-600" />,
    text: 'text-green-800',
    border: 'border-green-200',
    bg: 'bg-green-50',
  },
};

export default function Alert({
  variant = 'info',
  title,
  message,
  onClose,
  className,
}: AlertProps) {
  const v = variantStyles[variant];
  return (
    <div
      className={`flex items-start gap-3 rounded-md border p-3 ${v.container} ${className ?? ''}`}
    >
      <div className="mt-0.5 shrink-0">{v.icon}</div>
      <div className="flex-1">
        {title && <div className={`text-sm font-semibold ${v.text}`}>{title}</div>}
        {message && <div className={`text-sm ${v.text}`}>{message}</div>}
      </div>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className={`rounded p-1 text-xs ${v.text} hover:opacity-80`}
          aria-label="dismiss alert"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}
