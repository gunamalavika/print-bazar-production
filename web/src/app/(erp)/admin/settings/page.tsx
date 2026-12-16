'use client';

import { useState, useEffect } from 'react';
import {
  Factory,
  Save,
  CheckCircle2,
  Clock,
  MapPin,
  AlertCircle,
} from 'lucide-react';
import { api } from '@/lib/api';

function isValidGoogleMapsUrl(url: string): boolean {
  if (!url.trim()) return true;
  try {
    const parsed = new URL(url.trim());
    return (
      parsed.protocol === 'https:' &&
      (parsed.hostname.includes('google.com') ||
        parsed.hostname.includes('goo.gl') ||
        parsed.hostname.includes('maps.app.goo.gl'))
    );
  } catch {
    return false;
  }
}

export default function AdminSettingsPage() {
  const [rawSiteSettings, setRawSiteSettings] = useState<Record<string, any>>({});
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [companyName, setCompanyName] = useState('Print Bazzar Manufacturing Pvt. Ltd.');
  const [gstin, setGstin] = useState('27AABCP8920K1ZM');
  const [pressAddress, setPressAddress] = useState('');

  const [storeName, setStoreName] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [storePhone, setStorePhone] = useState('');
  const [alternatePhone, setAlternatePhone] = useState('');
  const [storeEmail, setStoreEmail] = useState('');
  const [usePlantAddressForPickup, setUsePlantAddressForPickup] = useState(true);
  const [pickupAddress, setPickupAddress] = useState('');
  const [openingDays, setOpeningDays] = useState('Mon–Sat');
  const [openingTime, setOpeningTime] = useState('9:00 AM');
  const [closingTime, setClosingTime] = useState('8:00 PM');
  const [googleMapsUrl, setGoogleMapsUrl] = useState('');
  const [googleMapsEmbedUrl, setGoogleMapsEmbedUrl] = useState('');
  const [pickupInstructions, setPickupInstructions] = useState('');

  useEffect(() => {
    api
      .adminGetSiteSettings()
      .then((res: any) => {
        if (res && typeof res === 'object') {
          setRawSiteSettings(res);
          if (res.plantSettings) {
            if (res.plantSettings.companyName) setCompanyName(res.plantSettings.companyName);
            if (res.plantSettings.gstin) setGstin(res.plantSettings.gstin);
            if (res.plantSettings.pressAddress) setPressAddress(res.plantSettings.pressAddress);
          }
          if (res.storePickup) {
            const sp = res.storePickup;
            setStoreName(sp.storeName || '');
            setContactPerson(sp.contactPerson || '');
            setStorePhone(sp.phone || '');
            setAlternatePhone(sp.alternatePhone || '');
            setStoreEmail(sp.email || '');
            setUsePlantAddressForPickup(sp.usePlantAddress !== false);
            setPickupAddress(sp.address || '');
            setOpeningDays(sp.openingDays || 'Mon–Sat');
            setOpeningTime(sp.openingTime || '9:00 AM');
            setClosingTime(sp.closingTime || '8:00 PM');
            setGoogleMapsUrl(sp.googleMapsUrl || '');
            setGoogleMapsEmbedUrl(sp.googleMapsEmbedUrl || '');
            setPickupInstructions(sp.pickupInstructions || '');
          }
        }
      })
      .catch(() => {
        // Keep defaults if initial load fails
      });
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveError(null);
    if (!isValidGoogleMapsUrl(googleMapsUrl) || !isValidGoogleMapsUrl(googleMapsEmbedUrl)) {
      setSaveError('Please enter valid HTTPS Google Maps URLs.');
      return;
    }
    setIsSaving(true);
    try {
      const effectivePickupAddress = usePlantAddressForPickup ? pressAddress.trim() : pickupAddress.trim();
      const payload = {
        ...rawSiteSettings,
        plantSettings: {
          companyName: companyName.trim(),
          gstin: gstin.trim(),
          pressAddress: pressAddress.trim(),
        },
        storePickup: {
          storeName: storeName.trim(),
          contactPerson: contactPerson.trim() || undefined,
          phone: storePhone.trim(),
          alternatePhone: alternatePhone.trim() || undefined,
          email: storeEmail.trim(),
          usePlantAddress: usePlantAddressForPickup,
          address: effectivePickupAddress,
          openingDays: openingDays.trim(),
          openingTime: openingTime.trim(),
          closingTime: closingTime.trim(),
          googleMapsUrl: googleMapsUrl.trim() || undefined,
          googleMapsEmbedUrl: googleMapsEmbedUrl.trim() || undefined,
          pickupInstructions: pickupInstructions.trim() || undefined,
        },
      };
      const updated = await api.adminUpdateSiteSettings(payload);
      if (updated && typeof updated === 'object') {
        setRawSiteSettings(updated);
      }
      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err: any) {
      setSaveError(err?.message || 'Failed to save plant settings');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* 1. Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 sm:p-5 bg-white border border-slate-200 rounded-xl shadow-xs">
        <div>
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-[10px] sm:text-[11px] font-mono font-bold text-slate-500 uppercase tracking-wider">
            <span className="px-2 py-0.5 rounded bg-[#F4C41C] text-black border border-black/15">
              PLANT ADMINISTRATION
            </span>
            <span>•</span>
            <span className="text-slate-900">HARD GATES & SLA THRESHOLDS</span>
          </div>
          <h1 className="text-xl sm:text-[26px] font-bold text-slate-900 tracking-tight leading-tight mt-1.5 break-words">
            Factory Plant & Operating System Settings
          </h1>
          <p className="text-xs sm:text-[13px] text-slate-500 leading-relaxed mt-0.5">
            Configure physical plant locations, SLA alert thresholds, courier API keys, and machine work centers.
          </p>
        </div>

        <div className="flex items-center shrink-0 w-full sm:w-auto">
          <button
            type="button"
            onClick={handleSave}
            disabled={isSaving}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-[#F4C41C] hover:bg-[#E0B212] disabled:opacity-50 text-black font-bold text-xs px-4 py-2.5 rounded-lg border border-black/20 shadow-xs transition active:scale-95 cursor-pointer"
          >
            <Save className="h-4 w-4 shrink-0" />
            <span>{isSaving ? 'SAVING...' : 'SAVE PLANT SETTINGS'}</span>
          </button>
        </div>
      </div>

      {/* Toast Notification */}
      {saveError && (
        <div className="p-3.5 bg-rose-50 border border-rose-300 text-rose-900 text-xs font-semibold rounded-xl flex items-center gap-2.5 shadow-xs">
          <AlertCircle className="h-4 w-4 text-rose-600 shrink-0" />
          <span>{saveError}</span>
        </div>
      )}
      {saveSuccess && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-semibold rounded-xl flex items-center gap-2.5 shadow-xs animate-in fade-in duration-150">
          <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
          <span>Plant settings successfully saved and applied to ERP backend engine.</span>
        </div>
      )}

      {/* 2. Settings Sections */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Plant Details */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5 border-b border-slate-200 pb-3.5">
            <div className="h-8 w-8 rounded-lg bg-[#F4C41C] border border-black/15 flex items-center justify-center text-black shrink-0">
              <Factory className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900">
                Primary Production Plant Location
              </h2>
              <p className="text-xs text-slate-500">
                Corporate entity details and physical press location.
              </p>
            </div>
          </div>

          <div className="space-y-3.5">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1.5">
                Company Registered Name
              </label>
              <input
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="w-full h-10 px-3 bg-slate-50 border border-slate-300 rounded-lg text-xs font-medium text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F4C41C]"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1.5">
                GSTIN (Authoritative)
              </label>
              <input
                type="text"
                value={gstin}
                onChange={(e) => setGstin(e.target.value)}
                className="w-full h-10 px-3 bg-slate-50 border border-slate-300 rounded-lg font-mono font-bold text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F4C41C] tabular-nums"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1.5">
                Press Complex Address
              </label>
              <textarea
                rows={3}
                value={pressAddress}
                onChange={(e) => setPressAddress(e.target.value)}
                placeholder="Enter primary production plant address"
                className="w-full p-3 bg-slate-50 border border-slate-300 rounded-lg text-xs font-medium text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F4C41C]"
              />
            </div>

            {/* Store Pickup Information */}
            <div className="pt-4 border-t border-slate-200 space-y-3.5">
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-slate-900" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900">
                  Store Pickup Information
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">
                    Store / Pickup Location Name
                  </label>
                  <input
                    type="text"
                    value={storeName}
                    onChange={(e) => setStoreName(e.target.value)}
                    placeholder="e.g. Print Bazzar Main Store"
                    className="w-full h-9 px-3 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F4C41C]"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">
                    Contact Person Name (Optional)
                  </label>
                  <input
                    type="text"
                    value={contactPerson}
                    onChange={(e) => setContactPerson(e.target.value)}
                    className="w-full h-9 px-3 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F4C41C]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">
                    Store Mobile Number
                  </label>
                  <input
                    type="text"
                    value={storePhone}
                    onChange={(e) => setStorePhone(e.target.value)}
                    className="w-full h-9 px-3 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F4C41C]"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">
                    Alternate Contact (Optional)
                  </label>
                  <input
                    type="text"
                    value={alternatePhone}
                    onChange={(e) => setAlternatePhone(e.target.value)}
                    className="w-full h-9 px-3 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F4C41C]"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">
                    Store Email Address
                  </label>
                  <input
                    type="email"
                    value={storeEmail}
                    onChange={(e) => setStoreEmail(e.target.value)}
                    className="w-full h-9 px-3 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F4C41C]"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={usePlantAddressForPickup}
                  onChange={(e) => setUsePlantAddressForPickup(e.target.checked)}
                />
                <span className="text-xs font-medium text-slate-700">
                  Use Press Complex Address as Store Pickup Address
                </span>
              </label>

              {!usePlantAddressForPickup && (
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">
                    Complete Store Pickup Address
                  </label>
                  <textarea
                    rows={2}
                    value={pickupAddress}
                    onChange={(e) => setPickupAddress(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F4C41C]"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">
                    Opening Days
                  </label>
                  <input
                    type="text"
                    value={openingDays}
                    onChange={(e) => setOpeningDays(e.target.value)}
                    placeholder="Mon–Sat"
                    className="w-full h-9 px-3 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F4C41C]"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">
                    Opening Time
                  </label>
                  <input
                    type="text"
                    value={openingTime}
                    onChange={(e) => setOpeningTime(e.target.value)}
                    placeholder="9:00 AM"
                    className="w-full h-9 px-3 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F4C41C]"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">
                    Closing Time
                  </label>
                  <input
                    type="text"
                    value={closingTime}
                    onChange={(e) => setClosingTime(e.target.value)}
                    placeholder="8:00 PM"
                    className="w-full h-9 px-3 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F4C41C]"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  Google Maps URL
                </label>
                <input
                  type="url"
                  value={googleMapsUrl}
                  onChange={(e) => {
                    const val = e.target.value;
                    setGoogleMapsUrl(val);
                    setGoogleMapsEmbedUrl(val.includes('/maps/embed') ? val : '');
                  }}
                  placeholder="https://www.google.com/maps/..."
                  className="w-full h-9 px-3 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F4C41C]"
                />
              </div>

              {googleMapsEmbedUrl && isValidGoogleMapsUrl(googleMapsEmbedUrl) && (
                <div className="rounded-lg overflow-hidden border border-slate-200 h-40">
                  <iframe
                    src={googleMapsEmbedUrl}
                    title="Store Pickup Map Preview"
                    className="w-full h-full border-0"
                    loading="lazy"
                    referrerPolicy="no-referrer-when-downgrade"
                  />
                </div>
              )}

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">
                  Additional Pickup Instructions (Optional)
                </label>
                <textarea
                  rows={2}
                  value={pickupInstructions}
                  onChange={(e) => setPickupInstructions(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-lg text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F4C41C]"
                />
              </div>
            </div>
          </div>
        </div>

        {/* SLA & Production Thresholds */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5 border-b border-slate-200 pb-3.5">
            <div className="h-8 w-8 rounded-lg bg-[#F4C41C] border border-black/15 flex items-center justify-center text-black shrink-0">
              <Clock className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-900">
                Automated SLA Risk Triggers
              </h2>
              <p className="text-xs text-slate-500">
                Set real-time alerts for pre-press, QC, and dispatch gates.
              </p>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 bg-slate-50 border border-slate-200 rounded-xl">
              <div className="min-w-0">
                <strong className="block text-xs sm:text-[13px] font-bold text-slate-900">
                  Proof Sign-off Warning Threshold
                </strong>
                <span className="text-[11px] sm:text-xs text-slate-500 leading-relaxed block mt-0.5">
                  Alert sales if customer doesn't sign off proof
                </span>
              </div>
              <div className="flex items-center justify-end gap-1.5 shrink-0 self-end sm:self-auto bg-white sm:bg-transparent px-2.5 py-1 sm:p-0 rounded-lg sm:rounded-none border sm:border-0 border-slate-200 shadow-2xs sm:shadow-none">
                <input
                  type="number"
                  defaultValue={4}
                  className="w-14 h-8 font-mono font-bold text-xs text-slate-900 tabular-nums px-2 bg-white border border-slate-300 rounded-lg text-center focus:outline-none focus:ring-2 focus:ring-[#F4C41C]"
                />
                <span className="font-mono text-slate-600 text-xs font-semibold">Hours</span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 bg-slate-50 border border-slate-200 rounded-xl">
              <div className="min-w-0">
                <strong className="block text-xs sm:text-[13px] font-bold text-slate-900">
                  Pre-Production QC Hard Gate Timeout
                </strong>
                <span className="text-[11px] sm:text-xs text-slate-500 leading-relaxed block mt-0.5">
                  Flag SLA risk if file remains in Pre-QC
                </span>
              </div>
              <div className="flex items-center justify-end gap-1.5 shrink-0 self-end sm:self-auto bg-white sm:bg-transparent px-2.5 py-1 sm:p-0 rounded-lg sm:rounded-none border sm:border-0 border-slate-200 shadow-2xs sm:shadow-none">
                <input
                  type="number"
                  defaultValue={2}
                  className="w-14 h-8 font-mono font-bold text-xs text-slate-900 tabular-nums px-2 bg-white border border-slate-300 rounded-lg text-center focus:outline-none focus:ring-2 focus:ring-[#F4C41C]"
                />
                <span className="font-mono text-slate-600 text-xs font-semibold">Hours</span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 bg-slate-50 border border-slate-200 rounded-xl">
              <div className="min-w-0">
                <strong className="block text-xs sm:text-[13px] font-bold text-slate-900">
                  Final QC to Courier Handover SLA
                </strong>
                <span className="text-[11px] sm:text-xs text-slate-500 leading-relaxed block mt-0.5">
                  Maximum allowed buffer in packaging station
                </span>
              </div>
              <div className="flex items-center justify-end gap-1.5 shrink-0 self-end sm:self-auto bg-white sm:bg-transparent px-2.5 py-1 sm:p-0 rounded-lg sm:rounded-none border sm:border-0 border-slate-200 shadow-2xs sm:shadow-none">
                <input
                  type="number"
                  defaultValue={3}
                  className="w-14 h-8 font-mono font-bold text-xs text-slate-900 tabular-nums px-2 bg-white border border-slate-300 rounded-lg text-center focus:outline-none focus:ring-2 focus:ring-[#F4C41C]"
                />
                <span className="font-mono text-slate-600 text-xs font-semibold">Hours</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
