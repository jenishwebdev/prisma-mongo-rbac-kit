'use client';

import { useEffect, useState } from 'react';
import { Plus, Trash2, Pencil } from 'lucide-react';
import Loader from '@/components/loading/Loader';
import { useAuth } from '@/contexts/AuthContext';

type Item = {
  id: string;
  name: string;
  description?: string | null;
  createdAt?: string;
  updatedAt?: string;
};

export default function CustomersPage() {
  const moduleKey = 'customers';
  const { apiGet, apiRequest, hasModulePermission, loading: authLoading } = useAuth();
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | undefined>();
  const [form, setForm] = useState<{ id?: string; name: string; description?: string }>({
    name: '',
    description: '',
  });
  const [submitting, setSubmitting] = useState(false);

  const canRead = hasModulePermission(moduleKey, 'read');
  const canCreate = hasModulePermission(moduleKey, 'create');
  const canUpdate = hasModulePermission(moduleKey, 'update');
  const canDelete = hasModulePermission(moduleKey, 'delete');

  const fetchItems = async () => {
    setLoading(true);
    setError(undefined);
    try {
      const resp = await apiGet<{ items: Item[] }>('/api/resources/customers');
      setItems(resp.items ?? []);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (authLoading) return;
    if (canRead) void fetchItems();
    else {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authLoading, canRead]);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    setSubmitting(true);
    setError(undefined);
    try {
      if (form.id) {
        await apiRequest(`/api/resources/customers/${form.id}`, {
          method: 'PUT',
          body: JSON.stringify({ name: form.name, description: form.description }),
        });
      } else {
        await apiRequest('/api/resources/customers', {
          method: 'POST',
          body: JSON.stringify({ name: form.name, description: form.description }),
        });
      }
      setForm({ name: '', description: '' });
      await fetchItems();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const onEdit = (item: Item) => {
    setForm({ id: item.id, name: item.name, description: item.description ?? '' });
  };

  const onDelete = async (id: string) => {
    if (!confirm('Delete this item?')) return;
    try {
      await apiRequest(`/api/resources/customers/${id}`, { method: 'DELETE' });
      await fetchItems();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  if (authLoading) {
    return (
      <div className="flex min-h-[160px] items-center justify-center">
        <Loader size={32} />
      </div>
    );
  }

  if (!canRead) {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-4">
        <p className="text-sm font-medium text-red-800">You do not have access to Customers.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Customers</h1>
        <p className="text-sm text-gray-600">Manage customer records</p>
      </div>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <section className="rounded-2xl bg-white p-6 shadow ring-1 ring-gray-200/50">
        <form onSubmit={onSubmit} className="flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            placeholder="Name"
            value={form.name}
            onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            className="w-full rounded-lg border border-gray-300 px-3 py-2"
            required
          />
          <input
            type="text"
            placeholder="Description (optional)"
            value={form.description ?? ''}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            className="w-full rounded-lg border border-gray-300 px-3 py-2"
          />
          <button
            type="submit"
            disabled={submitting || (!canCreate && !form.id) || (!canUpdate && !!form.id)}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 font-semibold text-white disabled:opacity-50"
          >
            {submitting ? <Loader size={16} /> : <Plus className="h-4 w-4" />}
            {form.id ? 'Save' : 'Add'}
          </button>
        </form>
      </section>

      <section className="rounded-2xl bg-white p-6 shadow ring-1 ring-gray-200/50">
        {loading ? (
          <div className="flex min-h-[160px] items-center justify-center">
            <Loader size={32} />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead>
                <tr>
                  <th className="px-4 py-2 text-left text-sm font-semibold text-gray-700">Name</th>
                  <th className="px-4 py-2 text-left text-sm font-semibold text-gray-700">
                    Description
                  </th>
                  <th className="px-4 py-2 text-right text-sm font-semibold text-gray-700">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {items.map((it) => (
                  <tr key={it.id}>
                    <td className="px-4 py-2 text-sm text-gray-900">{it.name}</td>
                    <td className="px-4 py-2 text-sm text-gray-600">{it.description ?? ''}</td>
                    <td className="px-4 py-2">
                      <div className="flex justify-end gap-2">
                        {canUpdate && (
                          <button
                            type="button"
                            onClick={() => onEdit(it)}
                            className="inline-flex items-center gap-1 rounded border border-gray-300 px-2 py-1 text-xs text-gray-700"
                          >
                            <Pencil className="h-4 w-4" /> Edit
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => onDelete(it.id)}
                            className="inline-flex items-center gap-1 rounded border border-red-300 px-2 py-1 text-xs text-red-700"
                          >
                            <Trash2 className="h-4 w-4" /> Delete
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
                {items.length === 0 && (
                  <tr>
                    <td colSpan={3} className="px-4 py-10 text-center text-sm text-gray-500">
                      No customers yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
