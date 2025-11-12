'use client';

import Modal from '@/components/ui/Modal';
import Alert from '@/components/ui/Alert';

type ConfirmDialogProps = {
  isOpen: boolean;
  title?: string;
  message: string | React.ReactNode;
  confirmText?: string;
  cancelText?: string;
  danger?: boolean;
  onConfirm: () => void;
  onClose: () => void;
  errorMessage?: string | null;
};

export default function ConfirmDialog({
  isOpen,
  title = 'Confirm',
  message,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  danger = false,
  onConfirm,
  onClose,
  errorMessage,
}: ConfirmDialogProps) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} size="sm">
      <div className="space-y-6">
        <div className="text-sm text-gray-700">{message}</div>
        {errorMessage && <Alert variant="error" message={errorMessage} />}
        <div className="flex gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"
          >
            {cancelText}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`${
              danger
                ? 'bg-red-600 hover:bg-red-700'
                : 'bg-gradient-to-r from-purple-600 to-indigo-600'
            } flex-1 rounded-lg px-4 py-2 text-sm font-semibold text-white shadow`}
          >
            {confirmText}
          </button>
        </div>
      </div>
    </Modal>
  );
}
