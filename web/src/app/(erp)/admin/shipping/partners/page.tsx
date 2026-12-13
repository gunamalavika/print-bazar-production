'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { api, resolveImageUrl } from '@/lib/api';
import { ShippingNavTabs } from '../components/ShippingNavTabs';
import { Modal } from '@/components/ui/Modal';
import { MediaLibraryModal } from '@/components/admin/MediaLibraryModal';
import {
  RiAddLine,
  RiDeleteBin7Line,
  RiEditLine,
  RiImageLine,
  RiLoader4Line,
  RiSearchLine,
  RiTruckLine,
} from 'react-icons/ri';

export default function ShippingPartnersPage() {
  const [partners, setPartners] = useState<any[]>([]);
  const [zones, setZones] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'INACTIVE'>('ALL');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Partner Modal
  const [isPartnerModalOpen, setIsPartnerModalOpen] = useState(false);
  const [editingPartner, setEditingPartner] = useState<any | null>(null);
  const [partnerForm, setPartnerForm] = useState({
    name: '',
    code: '',
    logoUrl: '',
    websiteUrl: '',
    trackingUrlTemplate: '',
    contactName: '',
    contactPhone: '',
    contactEmail: '',
    displayOrder: 0,
    notes: '',
    isActive: true,
  });
  const [isLogoModalOpen, setIsLogoModalOpen] = useState(false);
  const [isSavingPartner, setIsSavingPartner] = useState(false);

  // Service Modal
  const [isServiceModalOpen, setIsServiceModalOpen] = useState(false);
  const [servicePartnerId, setServicePartnerId] = useState<string>('');
  const [editingService, setEditingService] = useState<any | null>(null);
  const [serviceForm, setServiceForm] = useState({
    name: '',
    serviceType: 'SURFACE',
    minWeightGrams: '',
    maxWeightGrams: '',
    maxLengthMm: '',
    maxWidthMm: '',
    maxHeightMm: '',
    estimatedMinDays: '',
    estimatedMaxDays: '',
    isFreeShippingEligible: false,
    applicableZoneIds: [] as string[],
    displayOrder: 0,
    isActive: true,
  });
  const [isSavingService, setIsSavingService] = useState(false);
  const [serviceModalError, setServiceModalError] = useState<string | null>(null);
  const [isDimensionsOpen, setIsDimensionsOpen] = useState(false);

  const loadData = async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const [pRes, zRes] = await Promise.all([
        api.listShippingPartners(),
        api.listShippingZones ? api.listShippingZones() : Promise.resolve([]),
      ]);
      setPartners(Array.isArray(pRes) ? pRes : []);
      setZones(Array.isArray(zRes) ? zRes : []);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to load shipping partners.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const filteredPartners = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return partners.filter((p) => {
      if (statusFilter === 'ACTIVE' && !p.isActive) return false;
      if (statusFilter === 'INACTIVE' && p.isActive) return false;
      if (q && !p.name.toLowerCase().includes(q) && !(p.code || '').toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [partners, searchQuery, statusFilter]);

  const openPartnerModal = (partner?: any) => {
    if (partner) {
      setEditingPartner(partner);
      setPartnerForm({
        name: partner.name || '',
        code: partner.code || '',
        logoUrl: partner.logoUrl || '',
        websiteUrl: partner.websiteUrl || '',
        trackingUrlTemplate: partner.trackingUrlTemplate || '',
        contactName: partner.contactName || '',
        contactPhone: partner.contactPhone || '',
        contactEmail: partner.contactEmail || '',
        displayOrder: partner.displayOrder ?? 0,
        notes: partner.notes || '',
        isActive: partner.isActive !== false,
      });
    } else {
      setEditingPartner(null);
      setPartnerForm({
        name: '',
        code: '',
        logoUrl: '',
        websiteUrl: '',
        trackingUrlTemplate: '',
        contactName: '',
        contactPhone: '',
        contactEmail: '',
        displayOrder: 0,
        notes: '',
        isActive: true,
      });
    }
    setIsPartnerModalOpen(true);
  };

  const handleSavePartner = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!partnerForm.name.trim()) return;
    setIsSavingPartner(true);
    setErrorMsg(null);
    try {
      if (editingPartner) {
        await api.updateShippingPartner(editingPartner.id, partnerForm);
      } else {
        await api.createShippingPartner(partnerForm);
      }
      setIsPartnerModalOpen(false);
      await loadData();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to save shipping partner.');
    } finally {
      setIsSavingPartner(false);
    }
  };

  const handleTogglePartnerActive = async (partner: any) => {
    try {
      await api.updateShippingPartner(partner.id, { isActive: !partner.isActive });
      await loadData();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to update partner status.');
    }
  };

  const handleDeletePartner = async (partner: any) => {
    if (!confirm(`Remove or archive "${partner.name}"?`)) return;
    try {
      await api.deleteShippingPartner(partner.id);
      await loadData();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to remove partner.');
    }
  };

  const openServiceModal = (partnerId: string, service?: any) => {
    setServicePartnerId(partnerId);
    if (service) {
      setEditingService(service);
      setServiceForm({
        name: service.name || '',
        serviceType: service.serviceType || 'SURFACE',
        minWeightGrams: service.minWeightGrams ?? '',
        maxWeightGrams: service.maxWeightGrams ?? '',
        maxLengthMm: service.maxLengthMm ?? '',
        maxWidthMm: service.maxWidthMm ?? '',
        maxHeightMm: service.maxHeightMm ?? '',
        estimatedMinDays: service.estimatedMinDays ?? '',
        estimatedMaxDays: service.estimatedMaxDays ?? '',
        isFreeShippingEligible: Boolean(service.isFreeShippingEligible),
        applicableZoneIds: Array.isArray(service.applicableZoneIds) ? service.applicableZoneIds : [],
        displayOrder: service.displayOrder ?? 0,
        isActive: service.isActive !== false,
      });
    } else {
      setEditingService(null);
      setServiceForm({
        name: '',
        serviceType: 'SURFACE',
        minWeightGrams: '',
        maxWeightGrams: '',
        maxLengthMm: '',
        maxWidthMm: '',
        maxHeightMm: '',
        estimatedMinDays: '',
        estimatedMaxDays: '',
        isFreeShippingEligible: false,
        applicableZoneIds: [],
        displayOrder: 0,
        isActive: true,
      });
    }
    setServiceModalError(null);
    setIsDimensionsOpen(
      Boolean(service?.maxLengthMm || service?.maxWidthMm || service?.maxHeightMm)
    );
    setIsServiceModalOpen(true);
  };

  const toOptionalNumber = (val: unknown): number | null => {
    if (val === '' || val === null || val === undefined) return null;
    const num = Number(val);
    return Number.isFinite(num) ? num : null;
  };

  const handleSaveService = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!serviceForm.name.trim()) {
      setServiceModalError('Please enter a service name.');
      return;
    }
    setIsSavingService(true);
    setServiceModalError(null);
    setErrorMsg(null);
    try {
      const payload = {
        ...serviceForm,
        name: serviceForm.name.trim(),
        minWeightGrams: toOptionalNumber(serviceForm.minWeightGrams),
        maxWeightGrams: toOptionalNumber(serviceForm.maxWeightGrams),
        maxLengthMm: toOptionalNumber(serviceForm.maxLengthMm),
        maxWidthMm: toOptionalNumber(serviceForm.maxWidthMm),
        maxHeightMm: toOptionalNumber(serviceForm.maxHeightMm),
        estimatedMinDays: toOptionalNumber(serviceForm.estimatedMinDays),
        estimatedMaxDays: toOptionalNumber(serviceForm.estimatedMaxDays),
      };
      if (editingService) {
        await api.updateShippingService(editingService.id, payload);
      } else {
        await api.createShippingService(servicePartnerId, payload);
      }
      setIsServiceModalOpen(false);
      await loadData();
    } catch (err: any) {
      setServiceModalError(err?.message || 'Failed to save shipping service.');
    } finally {
      setIsSavingService(false);
    }
  };

  const handleDeleteService = async (service: any) => {
    if (!confirm(`Remove or archive service "${service.name}"?`)) return;
    try {
      await api.deleteShippingService(service.id);
      await loadData();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to remove service.');
    }
  };

  return (
    <div className="space-y-5">
      <ShippingNavTabs />

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">Shipping Partners</h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Manage courier partners and delivery services.
          </p>
        </div>
        <button
          type="button"
          onClick={() => openPartnerModal()}
          className="h-10 px-4 rounded-[8px] bg-[#F4C41C] hover:bg-[#E0B212] text-black text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
        >
          <RiAddLine className="w-4 h-4" />
          <span>Add Shipping Partner</span>
        </button>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
          {errorMsg}
        </div>
      )}

      {/* Search & Filter */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="relative flex-1 max-w-sm">
          <RiSearchLine className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by partner name..."
            className="w-full h-9 pl-9 pr-3 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#F4C41C]"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as any)}
          className="h-9 px-3 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#F4C41C]"
        >
          <option value="ALL">All Statuses</option>
          <option value="ACTIVE">Active Only</option>
          <option value="INACTIVE">Inactive Only</option>
        </select>
      </div>

      {/* Partners Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        {isLoading ? (
          <div className="py-12 flex items-center justify-center gap-2 text-xs text-slate-500">
            <RiLoader4Line className="w-4 h-4 animate-spin text-[#F4C41C]" />
            <span>Loading shipping partners...</span>
          </div>
        ) : filteredPartners.length === 0 ? (
          <div className="py-12 text-center space-y-2">
            <RiTruckLine className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-xs font-semibold text-slate-700">No shipping partners configured</p>
            <p className="text-[11px] text-slate-500">
              Click Add Shipping Partner to create your first courier partner.
            </p>
          </div>
        ) : (
          <table className="w-full text-left text-xs min-w-[700px]">
            <thead className="bg-slate-50 text-slate-600 font-semibold uppercase text-[11px] border-b border-slate-200">
              <tr>
                <th className="py-3 px-4">Partner</th>
                <th className="py-3 px-4">Available Services</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-center">Order</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredPartners.map((p) => (
                <tr key={p.id} className="hover:bg-slate-50/70 align-top">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-2.5">
                      {p.logoUrl ? (
                        <img
                          src={resolveImageUrl(p.logoUrl)}
                          alt={p.name}
                          className="w-9 h-9 rounded-lg border border-slate-200 bg-slate-50 object-contain p-1 shrink-0"
                        />
                      ) : (
                        <div className="w-9 h-9 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-center shrink-0">
                          <RiTruckLine className="w-4 h-4 text-slate-400" />
                        </div>
                      )}
                      <div>
                        <div className="font-bold text-slate-900">{p.name}</div>
                        {p.code && <div className="text-[11px] font-mono text-slate-500">{p.code}</div>}
                      </div>
                    </div>
                  </td>

                  <td className="py-3 px-4">
                    <div className="space-y-1.5">
                      {(p.services || []).map((svc: any) => (
                        <div
                          key={svc.id}
                          className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-slate-50 border border-slate-200"
                        >
                          <div className="min-w-0">
                            <span className="font-semibold text-slate-900">{svc.name}</span>
                            <span className="text-[11px] text-slate-500 ml-2">
                              {svc.serviceType}
                              {svc.estimatedMinDays != null && svc.estimatedMaxDays != null
                                ? ` · ${svc.estimatedMinDays}-${svc.estimatedMaxDays}d`
                                : ''}
                            </span>
                            <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                              {!p.isActive || !svc.isActive ? (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-600">
                                  Inactive Service
                                </span>
                              ) : !Array.isArray(svc.applicableZoneIds) || svc.applicableZoneIds.length === 0 ? (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-100 text-amber-800">
                                  Missing Delivery Zone
                                </span>
                              ) : svc.maxWeightGrams === 0 ||
                                (svc.minWeightGrams != null &&
                                  svc.maxWeightGrams != null &&
                                  svc.minWeightGrams > svc.maxWeightGrams) ? (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-rose-100 text-rose-700">
                                  Invalid Weight Restrictions
                                </span>
                              ) : !Array.isArray(svc.rateCards) || svc.rateCards.length === 0 ? (
                                <>
                                  <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-100 text-amber-800">
                                    Missing Rate Card
                                  </span>
                                  <a
                                    href="/admin/shipping/rates"
                                    className="text-[10px] font-semibold text-sky-700 hover:underline"
                                  >
                                    Configure Rate Card →
                                  </a>
                                </>
                              ) : (
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-100 text-emerald-700">
                                  Ready for Checkout
                                </span>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => openServiceModal(p.id, svc)}
                              className="p-1 text-slate-500 hover:text-black cursor-pointer"
                              title="Edit Service"
                            >
                              <RiEditLine className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteService(svc)}
                              className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                              title="Remove Service"
                            >
                              <RiDeleteBin7Line className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={() => openServiceModal(p.id)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-700 hover:text-black underline cursor-pointer"
                      >
                        <RiAddLine className="w-3.5 h-3.5" />
                        <span>Add Service</span>
                      </button>
                    </div>
                  </td>

                  <td className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() => handleTogglePartnerActive(p)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold border cursor-pointer ${
                        p.isActive
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-slate-100 text-slate-600 border-slate-200'
                      }`}
                    >
                      {p.isActive ? 'Active' : 'Inactive'}
                    </button>
                  </td>

                  <td className="py-3 px-4 text-center font-mono text-slate-600">
                    {p.displayOrder ?? 0}
                  </td>

                  <td className="py-3 px-4 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openPartnerModal(p)}
                        className="p-1.5 rounded hover:bg-slate-100 text-slate-600 cursor-pointer"
                        title="Edit Partner"
                      >
                        <RiEditLine className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeletePartner(p)}
                        className="p-1.5 rounded hover:bg-rose-50 text-rose-600 cursor-pointer"
                        title="Remove Partner"
                      >
                        <RiDeleteBin7Line className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Add / Edit Partner Modal */}
      <Modal
        isOpen={isPartnerModalOpen}
        onClose={() => setIsPartnerModalOpen(false)}
        title={editingPartner ? 'Edit Shipping Partner' : 'Add Shipping Partner'}
        maxWidth="lg"
      >
        <form onSubmit={handleSavePartner} className="space-y-3.5 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-800 mb-1">
                Partner Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={partnerForm.name}
                onChange={(e) => setPartnerForm({ ...partnerForm, name: e.target.value })}
                placeholder="e.g. DTDC, Delhivery"
                className="w-full h-9 px-3 border border-slate-300 rounded-lg focus:outline-none focus:border-[#F4C41C]"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-800 mb-1">Partner Code</label>
              <input
                type="text"
                value={partnerForm.code}
                onChange={(e) => setPartnerForm({ ...partnerForm, code: e.target.value })}
                placeholder="e.g. DTDC"
                className="w-full h-9 px-3 border border-slate-300 rounded-lg focus:outline-none focus:border-[#F4C41C]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-800 mb-1">Tracking URL Template</label>
              <input
                type="url"
                value={partnerForm.trackingUrlTemplate}
                onChange={(e) =>
                  setPartnerForm({ ...partnerForm, trackingUrlTemplate: e.target.value })
                }
                placeholder="https://tracking.example.com/?awb={awb}"
                className="w-full h-9 px-3 border border-slate-300 rounded-lg focus:outline-none focus:border-[#F4C41C]"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-800 mb-1">Contact Name</label>
              <input
                type="text"
                value={partnerForm.contactName}
                onChange={(e) => setPartnerForm({ ...partnerForm, contactName: e.target.value })}
                className="w-full h-9 px-3 border border-slate-300 rounded-lg focus:outline-none focus:border-[#F4C41C]"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-800 mb-1">Contact Number</label>
              <input
                type="text"
                value={partnerForm.contactPhone}
                onChange={(e) => setPartnerForm({ ...partnerForm, contactPhone: e.target.value })}
                className="w-full h-9 px-3 border border-slate-300 rounded-lg focus:outline-none focus:border-[#F4C41C]"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-800 mb-1">Display Order</label>
              <input
                type="number"
                value={partnerForm.displayOrder}
                onChange={(e) =>
                  setPartnerForm({ ...partnerForm, displayOrder: Number(e.target.value) || 0 })
                }
                className="w-full h-9 px-3 border border-slate-300 rounded-lg focus:outline-none focus:border-[#F4C41C]"
              />
            </div>
            <div className="flex items-end pb-1.5">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={partnerForm.isActive}
                  onChange={(e) => setPartnerForm({ ...partnerForm, isActive: e.target.checked })}
                  className="w-4 h-4 accent-[#F4C41C]"
                />
                <span className="font-semibold text-slate-800">Active</span>
              </label>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-800 mb-1">Partner Logo (Optional)</label>
            <div className="flex items-center gap-2">
              {partnerForm.logoUrl && (
                <img
                  src={resolveImageUrl(partnerForm.logoUrl)}
                  alt="Logo"
                  className="w-10 h-10 rounded border border-slate-200 object-contain p-1"
                />
              )}
              <button
                type="button"
                onClick={() => setIsLogoModalOpen(true)}
                className="h-9 px-3 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RiImageLine className="w-4 h-4" />
                <span>{partnerForm.logoUrl ? 'Replace Logo' : 'Select Logo'}</span>
              </button>
              {partnerForm.logoUrl && (
                <button
                  type="button"
                  onClick={() => setPartnerForm({ ...partnerForm, logoUrl: '' })}
                  className="text-rose-600 font-semibold hover:underline cursor-pointer"
                >
                  Remove
                </button>
              )}
            </div>
          </div>

          <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsPartnerModalOpen(false)}
              className="px-4 h-9 rounded-lg border border-slate-300 text-slate-700 font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSavingPartner}
              className="px-5 h-9 rounded-lg bg-[#F4C41C] hover:bg-[#E0B212] text-black font-semibold cursor-pointer disabled:opacity-60"
            >
              {isSavingPartner ? 'Saving...' : 'Save Partner'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Add / Edit Service Modal */}
      <Modal
        isOpen={isServiceModalOpen}
        onClose={() => setIsServiceModalOpen(false)}
        title={editingService ? 'Edit Shipping Service' : 'Add Shipping Service'}
        maxWidth="lg"
      >
        <form onSubmit={handleSaveService} className="space-y-3.5 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-800 mb-1">
                Service Name <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                value={serviceForm.name}
                onChange={(e) => setServiceForm({ ...serviceForm, name: e.target.value })}
                placeholder="e.g. Surface 2 kg"
                className="w-full h-9 px-3 border border-slate-300 rounded-lg focus:outline-none focus:border-[#F4C41C]"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-800 mb-1">Service Type</label>
              <select
                value={serviceForm.serviceType}
                onChange={(e) => setServiceForm({ ...serviceForm, serviceType: e.target.value })}
                className="w-full h-9 px-3 border border-slate-300 rounded-lg focus:outline-none focus:border-[#F4C41C]"
              >
                <option value="SURFACE">SURFACE</option>
                <option value="AIR">AIR</option>
                <option value="EXPRESS">EXPRESS</option>
                <option value="LOCAL">LOCAL</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-800 mb-1">Min Weight (g)</label>
              <input
                type="number"
                value={serviceForm.minWeightGrams}
                onChange={(e) => setServiceForm({ ...serviceForm, minWeightGrams: e.target.value })}
                className="w-full h-9 px-3 border border-slate-300 rounded-lg focus:outline-none focus:border-[#F4C41C]"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-800 mb-1">Max Weight (g)</label>
              <input
                type="number"
                value={serviceForm.maxWeightGrams}
                onChange={(e) => setServiceForm({ ...serviceForm, maxWeightGrams: e.target.value })}
                className="w-full h-9 px-3 border border-slate-300 rounded-lg focus:outline-none focus:border-[#F4C41C]"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-800 mb-1">Est. Min Days</label>
              <input
                type="number"
                value={serviceForm.estimatedMinDays}
                onChange={(e) =>
                  setServiceForm({ ...serviceForm, estimatedMinDays: e.target.value })
                }
                className="w-full h-9 px-3 border border-slate-300 rounded-lg focus:outline-none focus:border-[#F4C41C]"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-800 mb-1">Est. Max Days</label>
              <input
                type="number"
                value={serviceForm.estimatedMaxDays}
                onChange={(e) =>
                  setServiceForm({ ...serviceForm, estimatedMaxDays: e.target.value })
                }
                className="w-full h-9 px-3 border border-slate-300 rounded-lg focus:outline-none focus:border-[#F4C41C]"
              />
            </div>
          </div>

          {serviceModalError && (
            <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg text-xs font-medium">
              {serviceModalError}
            </div>
          )}

          {/* Collapsible Package Dimension Restrictions */}
          <div className="border border-slate-200 rounded-lg overflow-hidden">
            <button
              type="button"
              onClick={() => setIsDimensionsOpen((prev) => !prev)}
              className="w-full flex items-center justify-between px-3 py-2 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-800 cursor-pointer"
            >
              <span>Package Dimension Restrictions (Optional)</span>
              <span className="text-[11px] text-slate-500">{isDimensionsOpen ? 'Hide' : 'Configure'}</span>
            </button>
            {isDimensionsOpen && (
              <div className="p-3 space-y-2.5 bg-white border-t border-slate-200">
                <p className="text-[11px] text-slate-500">
                  Leave blank if no service-specific dimension restriction applies.
                </p>
                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Maximum Length (mm)
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={serviceForm.maxLengthMm}
                      onChange={(e) =>
                        setServiceForm({ ...serviceForm, maxLengthMm: e.target.value })
                      }
                      placeholder="Optional"
                      className="w-full h-9 px-2.5 border border-slate-300 rounded-lg focus:outline-none focus:border-[#F4C41C]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Maximum Width (mm)
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={serviceForm.maxWidthMm}
                      onChange={(e) =>
                        setServiceForm({ ...serviceForm, maxWidthMm: e.target.value })
                      }
                      placeholder="Optional"
                      className="w-full h-9 px-2.5 border border-slate-300 rounded-lg focus:outline-none focus:border-[#F4C41C]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Maximum Height (mm)
                    </label>
                    <input
                      type="number"
                      min={1}
                      value={serviceForm.maxHeightMm}
                      onChange={(e) =>
                        setServiceForm({ ...serviceForm, maxHeightMm: e.target.value })
                      }
                      placeholder="Optional"
                      className="w-full h-9 px-2.5 border border-slate-300 rounded-lg focus:outline-none focus:border-[#F4C41C]"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Delivery Zones */}
          <div>
            <label className="block font-semibold text-slate-800 mb-1">
              Applicable Delivery Zones
            </label>
            {zones.length === 0 ? (
              <p className="text-[11px] text-slate-500">No delivery zones configured yet.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {zones.map((z) => {
                  const checked = serviceForm.applicableZoneIds.includes(z.id);
                  return (
                    <label
                      key={z.id}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border cursor-pointer ${
                        checked
                          ? 'border-[#F4C41C] bg-[#FFF9E0] font-semibold'
                          : 'border-slate-200 bg-white'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          const next = e.target.checked
                            ? [...serviceForm.applicableZoneIds, z.id]
                            : serviceForm.applicableZoneIds.filter((id) => id !== z.id);
                          setServiceForm({ ...serviceForm, applicableZoneIds: next });
                        }}
                        className="accent-[#F4C41C]"
                      />
                      <span>{z.zoneName}</span>
                    </label>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex items-center gap-6 pt-1">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={serviceForm.isFreeShippingEligible}
                onChange={(e) =>
                  setServiceForm({ ...serviceForm, isFreeShippingEligible: e.target.checked })
                }
                className="w-4 h-4 accent-[#F4C41C]"
              />
              <span className="font-semibold text-slate-800">Free Shipping Eligible</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={serviceForm.isActive}
                onChange={(e) => setServiceForm({ ...serviceForm, isActive: e.target.checked })}
                className="w-4 h-4 accent-[#F4C41C]"
              />
              <span className="font-semibold text-slate-800">Active</span>
            </label>
          </div>

          <div className="pt-3 border-t border-slate-200 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsServiceModalOpen(false)}
              className="px-4 h-9 rounded-lg border border-slate-300 text-slate-700 font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSavingService}
              className="px-5 h-9 rounded-lg bg-[#F4C41C] hover:bg-[#E0B212] text-black font-semibold cursor-pointer disabled:opacity-60"
            >
              {isSavingService ? 'Saving...' : 'Save Service'}
            </button>
          </div>
        </form>
      </Modal>

      <MediaLibraryModal
        isOpen={isLogoModalOpen}
        onClose={() => setIsLogoModalOpen(false)}
        onSelect={(url) => setPartnerForm({ ...partnerForm, logoUrl: url })}
        selectedUrl={partnerForm.logoUrl}
        title="Select Partner Logo"
      />
    </div>
  );
}
