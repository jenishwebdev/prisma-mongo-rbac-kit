'use client';

import { Edit2, Trash2, CheckCircle2, XCircle } from 'lucide-react';
import type { Module as Feature } from '@/app/admin/modules/types';

interface FeatureCardProps {
  feature: Feature;
  onEdit: (feature: Feature) => void;
  onDelete: (feature: Feature) => Promise<void> | void;
  canEdit?: boolean;
  canDelete?: boolean;
}

export default function FeatureCard({
  feature,
  onEdit,
  onDelete,
  canEdit = false,
  canDelete = false,
}: FeatureCardProps) {
  const handleEdit = () => {
    if (!canEdit) {
      return;
    }
    onEdit(feature);
  };

  const handleDelete = () => {
    if (!canDelete) {
      return;
    }
    onDelete(feature);
  };

  return (
    <div className="group relative overflow-hidden rounded-2xl border border-gray-200 bg-white p-6 shadow-lg transition-all hover:shadow-xl hover:scale-[1.02]">
      <div className="absolute right-4 top-4">
        {feature.isActive ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2.5 py-1 text-xs font-semibold text-green-800">
            <CheckCircle2 className="h-3 w-3" />
            Active
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2.5 py-1 text-xs font-semibold text-gray-800">
            <XCircle className="h-3 w-3" />
            Inactive
          </span>
        )}
      </div>

      <div className="mb-4">
        <div className="mb-2 flex items-center gap-3">
          {feature.icon && (
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-purple-100 text-xl">
              {feature.icon}
            </div>
          )}
          <div className="flex-1">
            <h3 className="text-lg font-bold text-gray-900">{feature.name}</h3>
            <p className="text-xs text-gray-500">@{feature.key}</p>
          </div>
        </div>
        {feature.description && <p className="text-sm text-gray-600">{feature.description}</p>}
      </div>

      <div className="flex items-center gap-2 border-t border-gray-100 pt-4">
        <button
          type="button"
          onClick={handleEdit}
          disabled={!canEdit}
          className={`rounded-lg border p-2 transition-all ${
            canEdit
              ? 'border-gray-300 bg-white text-gray-700 hover:border-blue-300 hover:bg-blue-50 hover:text-blue-600'
              : 'cursor-not-allowed border-gray-200 bg-gray-100 text-gray-400'
          }`}
        >
          <Edit2 className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={handleDelete}
          disabled={!canDelete}
          className={`rounded-lg border p-2 transition-all ${
            canDelete
              ? 'border-gray-300 bg-white text-gray-700 hover:border-red-300 hover:bg-red-50 hover:text-red-600'
              : 'cursor-not-allowed border-gray-200 bg-gray-100 text-gray-400'
          }`}
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
