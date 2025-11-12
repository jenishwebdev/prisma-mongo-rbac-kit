'use client';

import { useState } from 'react';
import { Save } from 'lucide-react';
import Loader from '@/components/loading/Loader';
import Modal from '../ui/Modal';
import type {
  Module as Feature,
  ModuleFormData as FeatureFormData,
} from '@/app/admin/modules/types';

interface FeatureFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  feature: Feature | null;
  onSubmit: (data: FeatureFormData) => Promise<void>;
  submitting: boolean;
}

export default function FeatureFormModal({
  isOpen,
  onClose,
  feature,
  onSubmit,
  submitting,
}: FeatureFormModalProps) {
  const [formData, setFormData] = useState({
    key: feature?.key || '',
    name: feature?.name || '',
    description: feature?.description || '',
    icon: feature?.icon || '',
    isActive: feature?.isActive ?? true,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSubmit(formData);
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={feature ? 'Edit Module' : 'Create Module'}>
      <form onSubmit={handleSubmit} className="space-y-4">
        {!feature && (
          <div>
            <label className="block text-sm font-semibold text-gray-700" htmlFor="key">
              Module Key <span className="text-red-500">*</span>
            </label>
            <input
              id="key"
              type="text"
              value={formData.key}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  key: e.target.value.toLowerCase().replace(/[^a-z0-9-_]/g, ''),
                })
              }
              className="mt-2 block w-full rounded-xl border border-gray-300 px-4 py-2.5 text-gray-900 placeholder-gray-400 shadow-sm transition-all focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
              placeholder="user-management"
              required
            />
            <p className="mt-1 text-xs text-gray-500">
              Lowercase letters, numbers, hyphens, and underscores only
            </p>
          </div>
        )}

        <div>
          <label className="block text-sm font-semibold text-gray-700" htmlFor="name">
            Module Name <span className="text-red-500">*</span>
          </label>
          <input
            id="name"
            type="text"
            value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            className="mt-2 block w-full rounded-xl border border-gray-300 px-4 py-2.5 text-gray-900 placeholder-gray-400 shadow-sm transition-all focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
            placeholder="User Management"
            required
          />
        </div>

        <div>
          <label className="block text-sm font-semibold text-gray-700" htmlFor="description">
            Description
          </label>
          <textarea
            id="description"
            value={formData.description}
            onChange={(e) => setFormData({ ...formData, description: e.target.value })}
            className="mt-2 block w-full rounded-xl border border-gray-300 px-4 py-2.5 text-gray-900 placeholder-gray-400 shadow-sm transition-all focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
            placeholder="Manage user accounts and permissions"
            rows={3}
          />
        </div>

        <div>
          <label className="block text-sm font-semibold text-gray-700" htmlFor="icon">
            Icon (Emoji or Text)
          </label>
          <input
            id="icon"
            type="text"
            value={formData.icon}
            onChange={(e) => setFormData({ ...formData, icon: e.target.value })}
            className="mt-2 block w-full rounded-xl border border-gray-300 px-4 py-2.5 text-gray-900 placeholder-gray-400 shadow-sm transition-all focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
            placeholder="👤 or Users"
          />
        </div>

        <div className="flex items-center gap-3">
          <input
            id="isActive"
            type="checkbox"
            checked={formData.isActive}
            onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
            className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-2 focus:ring-blue-500"
          />
          <label className="text-sm font-semibold text-gray-700" htmlFor="isActive">
            Module is active
          </label>
        </div>

        <div className="flex gap-3 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-xl border border-gray-300 px-4 py-2.5 text-base font-semibold text-gray-700 transition-all hover:bg-gray-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={submitting || !formData.key || !formData.name}
            className="flex-1 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 px-4 py-2.5 text-base font-semibold text-white shadow-lg transition-all hover:scale-105 hover:shadow-xl disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? (
              <span className="flex items-center justify-center gap-2">
                <Loader size={20} className="!gap-0" />
                {feature ? 'Updating...' : 'Creating...'}
              </span>
            ) : (
              <span className="flex items-center justify-center gap-2">
                <Save className="h-5 w-5" />
                {feature ? 'Update' : 'Create'}
              </span>
            )}
          </button>
        </div>
      </form>
    </Modal>
  );
}
