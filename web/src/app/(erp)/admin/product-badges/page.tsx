'use client';

import React, { useState, useEffect, useMemo } from 'react';
import {
  ProductBadgeItem,
  adminListProductBadges,
  adminCreateProductBadge,
  adminUpdateProductBadge,
  adminDeleteProductBadge,
} from '@/lib/api';
import { Button, Modal } from '@/components/ui';
import { Plus, Search, Pencil, Trash2 } from 'lucide-react';

export default function AdminProductBadgesPage() {
  const [badges, setBadges] = useState<ProductBadgeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingBadge, setEditingBadge] = useState<ProductBadgeItem | null>(null);
  const [name, setName] = useState('');
  const [backgroundColor, setBackgroundColor] = useState('#F4C41C');
  const [textColor, setTextColor] = useState('#000000');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadBadges = async () => {
    setLoading(true);
    try {
      const list = await adminListProductBadges();
      setBadges(Array.isArray(list) ? list : []);
    } catch {
      setBadges([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBadges();
  }, []);

  const filtered = useMemo(() => {
    return badges.filter((b) => {
      const matchSearch = !search.trim() || b.name.toLowerCase().includes(search.toLowerCase());
      const matchStatus =
        statusFilter === 'ALL' ||
        (statusFilter === 'ACTIVE' && b.isActive) ||
        (statusFilter === 'INACTIVE' && !b.isActive);
      return matchSearch && matchStatus;
    });
  }, [badges, search, statusFilter]);

  const openCreate = () => {
    setEditingBadge(null);
    setName('');
    setBackgroundColor('#F4C41C');
    setTextColor('#000000');
    setIsActive(true);
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (badge: ProductBadgeItem) => {
    setEditingBadge(badge);
    setName(badge.name);
    setBackgroundColor(badge.backgroundColor || '#F4C41C');
    setTextColor(badge.textColor || '#000000');
    setIsActive(badge.isActive);
    setError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Badge name is required');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      if (editingBadge) {
        await adminUpdateProductBadge(editingBadge.id, {
          name: name.trim(),
          backgroundColor,
          textColor,
          isActive,
        });
      } else {
        await adminCreateProductBadge({
          name: name.trim(),
          backgroundColor,
          textColor,
          isActive,
        });
      }
      await loadBadges();
      setModalOpen(false);
    } catch (err: any) {
      setError(err?.message || 'Failed to save badge');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (badge: ProductBadgeItem) => {
    const count = badge._count?.products || 0;
    const msg =
      count > 0
        ? `This badge is assigned to ${count} product(s). Deleting it will unassign it from those products. Continue?`
        : `Delete badge "${badge.name}"?`;
    if (!window.confirm(msg)) return;
    try {
      await adminDeleteProductBadge(badge.id);
      await loadBadges();
    } catch (err: any) {
      alert(err?.message || 'Failed to delete badge');
    }
  };

  return (
    <div className="space-y-5 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl p-4 sm:p-5">
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900">Product Badges</h1>
        <Button
          type="button"
          variant="primary"
          size="sm"
          onClick={openCreate}
          className="bg-[#F4C41C] hover:bg-[#E0B212] text-black font-bold inline-flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" />
          <span>Create Badge</span>
        </Button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl p-3.5">
        <div className="relative w-full sm:w-72">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search badges..."
            className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-[#F4C41C]"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as any)}
          className="px-3 py-1.5 text-xs font-semibold border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-[#F4C41C]"
        >
          <option value="ALL">All Status</option>
          <option value="ACTIVE">Active</option>
          <option value="INACTIVE">Inactive</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold">
                <th className="py-3 px-4">Badge Preview</th>
                <th className="py-3 px-4">Badge Name</th>
                <th className="py-3 px-4">Assigned Products</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500">
                    Loading badges...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500">
                    No product badges found.
                  </td>
                </tr>
              ) : (
                filtered.map((badge) => (
                  <tr key={badge.id} className="hover:bg-slate-50/60">
                    <td className="py-3 px-4">
                      <span
                        style={{
                          backgroundColor: badge.backgroundColor,
                          color: badge.textColor,
                        }}
                        className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold"
                      >
                        {badge.name}
                      </span>
                    </td>
                    <td className="py-3 px-4 font-semibold text-slate-900">{badge.name}</td>
                    <td className="py-3 px-4 font-mono text-slate-600">
                      {badge._count?.products ?? 0}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          badge.isActive
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-slate-100 text-slate-600 border border-slate-200'
                        }`}
                      >
                        {badge.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEdit(badge)}
                          className="p-1.5 text-slate-600 hover:text-black rounded hover:bg-slate-100 cursor-pointer"
                          title="Edit"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(badge)}
                          className="p-1.5 text-rose-600 hover:text-rose-700 rounded hover:bg-rose-50 cursor-pointer"
                          title="Delete"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Modal */}
      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingBadge ? 'Edit Product Badge' : 'Create Product Badge'}
        maxWidth="md"
      >
        <form onSubmit={handleSave} className="space-y-4 text-xs sm:text-sm">
          {error && (
            <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs">
              {error}
            </div>
          )}

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Badge Name *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Bestseller"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 focus:border-[#F4C41C] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Background Colour</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={backgroundColor}
                  onChange={(e) => setBackgroundColor(e.target.value)}
                  className="w-10 h-10 rounded-lg border border-slate-300 cursor-pointer p-0.5 bg-white shrink-0"
                />
                <input
                  type="text"
                  value={backgroundColor}
                  onChange={(e) => setBackgroundColor(e.target.value)}
                  className="w-full min-w-0 px-2.5 py-2 rounded-lg border border-slate-300 font-mono text-xs focus:border-[#F4C41C] focus:outline-none"
                />
              </div>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Text Colour</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={textColor}
                  onChange={(e) => setTextColor(e.target.value)}
                  className="w-10 h-10 rounded-lg border border-slate-300 cursor-pointer p-0.5 bg-white shrink-0"
                />
                <input
                  type="text"
                  value={textColor}
                  onChange={(e) => setTextColor(e.target.value)}
                  className="w-full min-w-0 px-2.5 py-2 rounded-lg border border-slate-300 font-mono text-xs focus:border-[#F4C41C] focus:outline-none"
                />
              </div>
            </div>
          </div>

          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
            />
            <span className="text-xs font-medium text-slate-700">Active</span>
          </label>

          {/* Live Preview */}
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between">
            <span className="text-xs font-medium text-slate-500">Live Preview:</span>
            <span
              style={{ backgroundColor, color: textColor }}
              className="inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold"
            >
              {name.trim() || 'Badge Preview'}
            </span>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              isLoading={saving}
              className="bg-[#F4C41C] hover:bg-[#E0B212] text-black font-bold"
            >
              Save
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
