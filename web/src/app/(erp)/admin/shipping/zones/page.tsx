'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  RiMapPinRangeLine,
  RiAddLine,
  RiEditLine,
  RiDeleteBin7Line,
  RiRefreshLine,
  RiCheckLine,
  RiCloseLine,
  RiAlertLine,
  RiCheckboxCircleLine,
  RiTimeLine,
  RiCoinsLine,
} from 'react-icons/ri';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/utils';
import { Modal } from '@/components/ui';
import { ShippingNavTabs } from '../components/ShippingNavTabs';

export default function ShippingZonesPage() {
  const [zones, setZones] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Modal
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingZone, setEditingZone] = useState<any | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);

  const [formZoneCode, setFormZoneCode] = useState('');
  const [formName, setFormName] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formEstimatedDays, setFormEstimatedDays] = useState('2-4 Days');
  const [formBaseSurcharge, setFormBaseSurcharge] = useState<number | string>(0);
  const [formCodAllowed, setFormCodAllowed] = useState(true);
  const [formCodFee, setFormCodFee] = useState<number | string>(0);
  const [formIsActive, setFormIsActive] = useState(true);

  const fetchZones = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.listShippingZones();
      setZones(Array.isArray(res) ? res : []);
    } catch (err: any) {
      setError(err?.message || 'Failed to load delivery zones');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchZones();
  }, []);

  const openCreateModal = () => {
    setEditingZone(null);
    setFormZoneCode('');
    setFormName('');
    setFormDescription('');
    setFormEstimatedDays('2-4 Days');
    setFormBaseSurcharge(0);
    setFormCodAllowed(true);
    setFormCodFee(0);
    setFormIsActive(true);
    setModalError(null);
    setIsModalOpen(true);
  };

  const openEditModal = (zone: any) => {
    setEditingZone(zone);
    setFormZoneCode(zone.zoneCode || '');
    setFormName(zone.name || '');
    setFormDescription(zone.description || '');
    setFormEstimatedDays(zone.estimatedDeliveryDays || '2-4 Days');
    setFormBaseSurcharge(zone.baseSurcharge !== undefined ? Number(zone.baseSurcharge) : 0);
    setFormCodAllowed(zone.codAllowed !== false);
    setFormCodFee(zone.codFee !== undefined ? Number(zone.codFee) : 0);
    setFormIsActive(zone.isActive !== false);
    setModalError(null);
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setModalError(null);
    try {
      const payload = {
        zoneCode: formZoneCode.toUpperCase().trim(),
        zoneName: formName.trim(),
        name: formName.trim(),
        description: formDescription.trim(),
        estimatedDeliveryDays: formEstimatedDays.trim(),
        zoneSurcharge: Number(formBaseSurcharge) || 0,
        baseSurcharge: Number(formBaseSurcharge) || 0,
        codAllowed: formCodAllowed,
        codFee: Number(formCodFee) || 0,
        isActive: formIsActive,
      };

      if (editingZone) {
        await api.updateShippingZone(editingZone.id, payload);
      } else {
        await api.createShippingZone(payload);
      }

      setIsModalOpen(false);
      fetchZones();
    } catch (err: any) {
      setModalError(err?.message || 'Failed to save zone');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (zone: any) => {
    if (!window.confirm(`Are you sure you want to delete zone "${zone.name}" (${zone.zoneCode})?`)) {
      return;
    }
    try {
      await api.deleteShippingZone(zone.id);
      fetchZones();
    } catch (err: any) {
      alert(err?.message || 'Failed to delete zone. It may have linked pincodes or rate cards.');
    }
  };

  return (
    <div className="p-3 sm:p-6 max-w-7xl mx-auto space-y-4 sm:space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 pb-2">
        <div className="min-w-0">
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">Delivery Zones</h1>
          <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
            Geographic logistics zones (Local, Regional, National, Remote) with distinct transit times and surcharges.
          </p>
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto overflow-x-auto no-scrollbar scroll-smooth touch-pan-x whitespace-nowrap pt-1 sm:pt-0 pb-0.5">
          <button
            onClick={fetchZones}
            disabled={loading}
            className="flex-1 sm:flex-none justify-center flex items-center gap-1.5 px-3 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 transition shrink-0 whitespace-nowrap cursor-pointer disabled:opacity-50"
          >
            <RiRefreshLine className={`w-4 h-4 shrink-0 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <button
            onClick={openCreateModal}
            className="flex-1 sm:flex-none justify-center flex items-center gap-1.5 px-3.5 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-lg text-xs font-bold shadow-xs transition shrink-0 whitespace-nowrap cursor-pointer"
          >
            <RiAddLine className="w-4 h-4 shrink-0" />
            <span>Add Delivery Zone</span>
          </button>
        </div>
      </div>

      <ShippingNavTabs />

      {error && (
        <div className="p-3.5 sm:p-4 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <RiAlertLine className="w-5 h-5 text-rose-500 shrink-0" />
            <span className="break-words">{error}</span>
          </div>
          <button onClick={fetchZones} className="underline font-bold shrink-0 self-start sm:self-auto cursor-pointer">Retry</button>
        </div>
      )}

      {/* Mobile Zones Cards (md:hidden) - High-Density, Neat & Responsive Products Style */}
      <div className="space-y-2 p-2 sm:p-3 bg-slate-50/60 rounded-xl md:hidden">
        {loading && zones.length === 0 ? (
          <div className="p-8 text-center text-slate-400 bg-white border border-slate-200 rounded-xl text-xs">
            Loading delivery zones...
          </div>
        ) : zones.length === 0 ? (
          <div className="p-8 text-center text-slate-400 bg-white border border-slate-200 rounded-xl text-xs">
            No delivery zones configured yet.
          </div>
        ) : (
          zones.map((zone, idx) => {
            const pincodesCount = zone._count?.pincodes ?? zone.pincodes?.length ?? 0;
            const zoneCode = zone.zoneCode || zone.pincodePrefix || `ZONE-${idx + 1}`;
            const zoneName = zone.name || zone.zoneName || 'Delivery Zone';

            return (
              <div
                key={zone.id || `zone-m-${idx}`}
                className="p-2.5 rounded-xl bg-white border border-slate-200/90 shadow-2xs space-y-2 hover:border-slate-300 transition"
              >
                {/* Top Row: Zone Icon/Avatar + Name & Code/Pincodes + Surcharge */}
                <div className="flex items-center gap-2.5">
                  {/* Compact Zone Avatar / Icon */}
                  <div className="w-10 h-10 rounded-lg bg-sky-50 text-sky-700 border border-sky-200/80 shrink-0 flex items-center justify-center font-bold text-xs shadow-2xs">
                    <RiMapPinRangeLine className="w-5 h-5 text-sky-600" />
                  </div>

                  {/* Zone Name & Meta Identifiers */}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <span
                        className="font-bold text-slate-900 text-xs sm:text-[13px] truncate leading-tight"
                        title={zoneName}
                      >
                        {zoneName}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 mt-0.5 text-[10px] text-slate-500">
                      <span className="px-1.5 py-0.2 bg-slate-100 text-slate-700 border border-slate-200 rounded font-mono text-[9px] font-bold shrink-0">
                        {zoneCode}
                      </span>
                      <span className="font-mono text-slate-500 text-[9.5px]">
                        {pincodesCount} {pincodesCount === 1 ? 'pincode' : 'pincodes'}
                      </span>
                    </div>
                  </div>

                  {/* Surcharge (Prominent like product price) */}
                  <div className="text-right shrink-0">
                    <span
                      className={`font-mono font-bold text-xs block ${
                        zone.baseSurcharge > 0 ? 'text-amber-600 font-black' : 'text-slate-700'
                      }`}
                    >
                      {zone.baseSurcharge > 0 ? `+${formatCurrency(zone.baseSurcharge)}` : '₹0 Surcharge'}
                    </span>
                  </div>
                </div>

                {/* Middle Row: Transit SLA, COD Support & Active Status Chips */}
                <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1 text-[11px] border-t border-slate-100">
                  <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                    {/* Transit SLA Chip */}
                    <span className="inline-flex items-center gap-1 text-[10px] text-slate-600 bg-slate-50 border border-slate-200 px-2 py-0.5 rounded-md font-medium">
                      <RiTimeLine className="w-3 h-3 text-slate-400 shrink-0" />
                      <span>{zone.estimatedDeliveryDays || '2-4 Days'}</span>
                    </span>

                    {/* COD Support Chip */}
                    <span
                      className={`inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-md border font-medium ${
                        zone.codAllowed
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : 'bg-slate-50 text-slate-500 border-slate-200'
                      }`}
                    >
                      {zone.codAllowed ? (
                        <span>COD Allowed {zone.codFee > 0 ? `(+${formatCurrency(zone.codFee)})` : ''}</span>
                      ) : (
                        <span>Prepaid Only</span>
                      )}
                    </span>
                  </div>

                  {/* Active / Inactive Status Badge */}
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 border ${
                      zone.isActive
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-slate-100 text-slate-600 border-slate-200'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        zone.isActive ? 'bg-emerald-500' : 'bg-slate-400'
                      }`}
                    />
                    {zone.isActive ? 'Active' : 'Inactive'}
                  </span>
                </div>

                {/* Optional Description */}
                {zone.description && (
                  <p className="text-[10.5px] text-slate-500 line-clamp-1 italic px-0.5">
                    {zone.description}
                  </p>
                )}

                {/* Bottom Row: Link to Pincodes + Action Buttons */}
                <div className="flex items-center justify-between gap-1.5 pt-1.5 border-t border-slate-100">
                  <Link
                    href="/admin/shipping/pincodes"
                    className="text-[10px] text-sky-600 hover:text-sky-800 font-semibold inline-flex items-center gap-1 truncate max-w-[150px] transition"
                  >
                    <span>Manage Pincodes &rarr;</span>
                  </Link>

                  {/* Action Buttons: Edit & Delete */}
                  <div className="flex items-center gap-1 ml-auto">
                    <button
                      type="button"
                      onClick={() => openEditModal(zone)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 font-bold text-[11px] transition cursor-pointer"
                      title="Edit Zone"
                    >
                      <RiEditLine className="w-3.5 h-3.5 text-slate-600 shrink-0" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(zone)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-rose-600 bg-rose-50 hover:bg-rose-100 border border-rose-200 font-bold text-[11px] transition cursor-pointer"
                      title="Delete Zone"
                    >
                      <RiDeleteBin7Line className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Desktop Zones Table (hidden md:block) */}
      <div className="hidden md:block bg-white border border-slate-200 rounded-xl overflow-hidden shadow-2xs">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-slate-50 text-[11px] font-bold text-slate-600 border-b border-slate-200 uppercase tracking-wider">
              <tr>
                <th className="py-3 px-4">Zone Code</th>
                <th className="py-3 px-4">Zone Name & Details</th>
                <th className="py-3 px-4">Estimated Transit</th>
                <th className="py-3 px-4 text-right">Zone Surcharge</th>
                <th className="py-3 px-4 text-center">COD Support</th>
                <th className="py-3 px-4 text-center">Pincodes Linked</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && zones.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    Loading delivery zones...
                  </td>
                </tr>
              ) : zones.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    No delivery zones configured yet.
                  </td>
                </tr>
              ) : (
                zones.map((zone, idx) => (
                  <tr key={zone.id || `zone-${idx}`} className="hover:bg-slate-50/60 transition">
                    <td className="py-3 px-4 font-mono font-bold text-slate-900">
                      <span className="px-2 py-0.5 rounded bg-slate-100 border border-slate-200">
                        {zone.zoneCode || zone.pincodePrefix || `ZONE-${idx + 1}`}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-800">{zone.name || zone.zoneName || 'Delivery Zone'}</div>
                      {zone.description && (
                        <div className="text-[11px] text-slate-400 mt-0.5 line-clamp-1">{zone.description}</div>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-1.5 text-slate-600">
                        <RiTimeLine className="w-3.5 h-3.5 text-slate-400" />
                        <span>{zone.estimatedDeliveryDays || '2-4 Days'}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-slate-700">
                      {zone.baseSurcharge > 0 ? (
                        <span className="text-amber-600">+{formatCurrency(zone.baseSurcharge)}</span>
                      ) : (
                        <span className="text-slate-400">₹0</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-center">
                      {zone.codAllowed ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700">
                          Allowed {zone.codFee > 0 ? `(+${formatCurrency(zone.codFee)})` : ''}
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-500">
                          Prepaid Only
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-center font-mono text-slate-600">
                      {zone._count?.pincodes ?? zone.pincodes?.length ?? 0}
                    </td>
                    <td className="py-3 px-4 text-center">
                      {zone.isActive ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                          Active
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-100 text-rose-800">
                          Inactive
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => openEditModal(zone)}
                          className="p-1.5 text-slate-600 hover:text-sky-600 hover:bg-sky-50 rounded transition"
                          title="Edit Zone"
                        >
                          <RiEditLine className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(zone)}
                          className="p-1.5 text-slate-600 hover:text-rose-600 hover:bg-rose-50 rounded transition"
                          title="Delete Zone"
                        >
                          <RiDeleteBin7Line className="w-4 h-4" />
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
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingZone ? `Edit Zone: ${editingZone.name}` : 'Create Delivery Zone'}
      >
        <form onSubmit={handleSave} className="space-y-4 text-xs">
          {modalError && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg">
              {modalError}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Zone Code (Unique)</label>
              <input
                type="text"
                required
                disabled={Boolean(editingZone)}
                placeholder="e.g. LOCAL, REGIONAL, REMOTE"
                value={formZoneCode}
                onChange={(e) => setFormZoneCode(e.target.value)}
                className="w-full px-3 py-2 font-mono uppercase border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500 disabled:bg-slate-100"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Zone Display Name</label>
              <input
                type="text"
                required
                placeholder="e.g. Local City Intra-State"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Description (Optional)</label>
            <input
              type="text"
              placeholder="e.g. Same city same state deliveries with fast turnaround"
              value={formDescription}
              onChange={(e) => setFormDescription(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Estimated Transit Time</label>
              <input
                type="text"
                required
                placeholder="e.g. 1-2 Days"
                value={formEstimatedDays}
                onChange={(e) => setFormEstimatedDays(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Base Surcharge (₹)</label>
              <input
                type="number"
                min="0"
                step="1"
                value={formBaseSurcharge}
                onChange={(e) => setFormBaseSurcharge(e.target.value)}
                className="w-full px-3 py-2 font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500/20 focus:border-sky-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 rounded-lg border border-slate-200">
            <div>
              <label className="inline-flex items-center gap-2 cursor-pointer font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={formCodAllowed}
                  onChange={(e) => setFormCodAllowed(e.target.checked)}
                  className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
                />
                <span>Allow Cash on Delivery</span>
              </label>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">COD Fee (₹)</label>
              <input
                type="number"
                min="0"
                disabled={!formCodAllowed}
                value={formCodFee}
                onChange={(e) => setFormCodFee(e.target.value)}
                className="w-full px-3 py-1.5 font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-sky-500/20 disabled:opacity-50"
              />
            </div>
          </div>

          <div>
            <label className="inline-flex items-center gap-2 cursor-pointer font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={formIsActive}
                onChange={(e) => setFormIsActive(e.target.checked)}
                className="rounded border-slate-300 text-sky-600 focus:ring-sky-500"
              />
              <span>Zone is Active and Serviceable</span>
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="px-4 py-2 border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white font-bold rounded-lg transition disabled:opacity-50"
            >
              {isSaving ? 'Saving...' : editingZone ? 'Update Zone' : 'Create Zone'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

