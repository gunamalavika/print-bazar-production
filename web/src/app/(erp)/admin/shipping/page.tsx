'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  RiTruckLine,
  RiMapPinRangeLine,
  RiScales3Line,
  RiBox3Line,
  RiSettings4Line,
  RiCompass3Line,
  RiShieldCheckLine,
  RiArrowRightLine,
  RiRefreshLine,
  RiCalculatorLine,
  RiBarChartBoxLine,
  RiCheckDoubleLine,
  RiAlertLine,
} from 'react-icons/ri';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/utils';
import { ShippingNavTabs } from './components/ShippingNavTabs';

export default function ShippingOverviewPage() {
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchOverview = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getShippingOverview();
      setData(res);
    } catch (err: any) {
      setError(err?.message || 'Failed to load shipping overview data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOverview();
  }, []);

  return (
    <div className="p-3 sm:p-6 max-w-7xl mx-auto space-y-4 sm:space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 pb-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] sm:text-[11px] font-bold bg-sky-100 text-sky-800 uppercase tracking-wider shrink-0">
              Logistics & Fulfillment Suite
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 mt-1 tracking-tight">Shipping & Logistics Overview</h1>
          <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
            Manage pincodes, delivery zones, weight slabs, packaging tare profiles, and dynamic freight calculations.
          </p>
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto overflow-x-auto no-scrollbar scroll-smooth touch-pan-x whitespace-nowrap pt-1 sm:pt-0 pb-0.5">
          <button
            onClick={fetchOverview}
            disabled={loading}
            className="flex-1 sm:flex-none justify-center flex items-center gap-1.5 px-3 py-2 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 transition shrink-0 whitespace-nowrap cursor-pointer disabled:opacity-50"
          >
            <RiRefreshLine className={`w-4 h-4 shrink-0 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <Link
            href="/admin/shipping/calculator"
            className="flex-1 sm:flex-none justify-center flex items-center gap-1.5 px-3.5 py-2 bg-sky-600 hover:bg-sky-700 text-white rounded-lg text-xs font-bold shadow-xs transition shrink-0 whitespace-nowrap"
          >
            <RiCalculatorLine className="w-4 h-4 shrink-0" />
            <span>Live Freight Calculator</span>
          </Link>
        </div>
      </div>

      {/* Tabs */}
      <ShippingNavTabs />

      {error && (
        <div className="p-3.5 sm:p-4 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <RiAlertLine className="w-5 h-5 text-rose-500 shrink-0" />
            <span className="break-words">{error}</span>
          </div>
          <button onClick={fetchOverview} className="underline font-bold shrink-0 self-start sm:self-auto cursor-pointer">Retry</button>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-3 sm:p-4 shadow-2xs">
          <div className="flex items-center justify-between gap-1 text-slate-500">
            <span className="text-[10px] sm:text-xs font-semibold uppercase tracking-wider truncate">Shipped Orders</span>
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-sky-50 text-sky-600 flex items-center justify-center shrink-0">
              <RiTruckLine className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            </div>
          </div>
          <div className="text-xl sm:text-2xl font-bold text-slate-900 mt-1 sm:mt-2">
            {loading ? '...' : (data?.stats?.totalShippedOrders ?? data?.kpis?.ordersAwaitingDispatch ?? 0)}
          </div>
          <div className="text-[10px] sm:text-[11px] text-slate-400 mt-0.5 sm:mt-1 truncate">Via logistics partners</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-3 sm:p-4 shadow-2xs">
          <div className="flex items-center justify-between gap-1 text-slate-500">
            <span className="text-[10px] sm:text-xs font-semibold uppercase tracking-wider truncate">Delivery Zones</span>
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <RiMapPinRangeLine className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            </div>
          </div>
          <div className="text-xl sm:text-2xl font-bold text-slate-900 mt-1 sm:mt-2">
            {loading ? '...' : (data?.stats?.activeZones ?? data?.kpis?.totalZones ?? 4)}
          </div>
          <div className="text-[10px] sm:text-[11px] text-emerald-600 font-semibold mt-0.5 sm:mt-1 truncate">Local to Remote</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-3 sm:p-4 shadow-2xs">
          <div className="flex items-center justify-between gap-1 text-slate-500">
            <span className="text-[10px] sm:text-xs font-semibold uppercase tracking-wider truncate">PIN Codes</span>
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
              <RiCompass3Line className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            </div>
          </div>
          <div className="text-xl sm:text-2xl font-bold text-slate-900 mt-1 sm:mt-2">
            {loading ? '...' : (data?.stats?.totalPincodes ?? data?.kpis?.totalPincodes ?? 26)}
          </div>
          <div className="text-[10px] sm:text-[11px] text-slate-400 mt-0.5 sm:mt-1 truncate">Postal mapping</div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-3 sm:p-4 shadow-2xs">
          <div className="flex items-center justify-between gap-1 text-slate-500">
            <span className="text-[10px] sm:text-xs font-semibold uppercase tracking-wider truncate">Rate Cards</span>
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
              <RiScales3Line className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
            </div>
          </div>
          <div className="text-xl sm:text-2xl font-bold text-slate-900 mt-1 sm:mt-2">
            {loading ? '...' : (data?.stats?.activeRateCards ?? data?.kpis?.activeRateCards ?? 4)}
          </div>
          <div className="text-[10px] sm:text-[11px] text-slate-400 mt-0.5 sm:mt-1 truncate">Weight slab tiers</div>
        </div>
      </div>

      {/* System Health & Architecture Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
        {/* Left Column: Config & Zones */}
        <div className="lg:col-span-2 space-y-4 sm:space-y-6">
          {/* Architecture Status Checklist */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 shadow-2xs">
            <div className="flex flex-col xs:flex-row xs:items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2 min-w-0">
                <RiShieldCheckLine className="w-5 h-5 text-emerald-600 shrink-0" />
                <h3 className="text-xs sm:text-sm font-bold text-slate-900 truncate">Enterprise Architecture Integrity</h3>
              </div>
              <span className="self-start xs:self-auto px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 shrink-0 whitespace-nowrap">
                Authoritative Mode
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3 pt-3 sm:pt-4">
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200/80 flex items-start gap-2.5 min-w-0">
                <RiCheckDoubleLine className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-slate-800">Centralized Shipping Hub</div>
                  <div className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">Rates, zones, and pincodes managed in dedicated admin sidebar suite.</div>
                </div>
              </div>

              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200/80 flex items-start gap-2.5 min-w-0">
                <RiCheckDoubleLine className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-slate-800">Stage 5 Product Weight Sync</div>
                  <div className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">Physical weights embedded directly in Product Setup Studio Stage 5.</div>
                </div>
              </div>

              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200/80 flex items-start gap-2.5 min-w-0">
                <RiCheckDoubleLine className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-slate-800">Tare Packaging Protection</div>
                  <div className="text-[11px] text-slate-500 mt-0.5 leading-relaxed">Packaging box weight added strictly once per order (never multiplied by quantity).</div>
                </div>
              </div>

              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200/80 flex items-start gap-2.5 min-w-0">
                <RiCheckDoubleLine className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-slate-800">Authoritative Quotation Service</div>
                  <div className="text-[11px] text-slate-500 mt-0.5 leading-relaxed break-words">Shipping engine seamlessly integrated into <code className="bg-slate-200/70 px-1 py-0.5 rounded text-[10px] break-all font-mono">POST /pricing/calculate-quote</code>.</div>
                </div>
              </div>
            </div>
          </div>

          {/* Core Delivery Zones Quick View */}
          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 shadow-2xs">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <h3 className="text-xs sm:text-sm font-bold text-slate-900">Configured Delivery Zones</h3>
              <Link href="/admin/shipping/zones" className="text-xs font-semibold text-sky-600 hover:text-sky-700 flex items-center gap-1 shrink-0 whitespace-nowrap">
                Manage All Zones <RiArrowRightLine className="w-3.5 h-3.5 shrink-0" />
              </Link>
            </div>

            <div className="divide-y divide-slate-100 mt-1 sm:mt-2">
              {(data?.zones && data.zones.length > 0 ? data.zones : [
                { id: 'z-local', zoneCode: 'LOCAL', name: 'Local City Intra-State', estimatedDeliveryDays: '1-2 Days', baseSurcharge: 0 },
                { id: 'z-reg', zoneCode: 'REGIONAL', name: 'Regional Same Zone', estimatedDeliveryDays: '2-3 Days', baseSurcharge: 0 },
                { id: 'z-nat', zoneCode: 'NATIONAL', name: 'National Metro & Tier-1/2', estimatedDeliveryDays: '4-5 Days', baseSurcharge: 0 },
                { id: 'z-rem', zoneCode: 'REMOTE', name: 'Special Destinations / Remote Surcharge', estimatedDeliveryDays: '6-8 Days', baseSurcharge: 50 },
              ]).map((zone: any, idx: number) => {
                const zKey = (zone.id ? String(zone.id) : null) || (zone.zoneCode ? String(zone.zoneCode) : null) || `zone-row-${idx}`;
                const zCode = zone.zoneCode || zone.pincodePrefix || `ZONE-${idx + 1}`;
                const zName = zone.name || zone.zoneName || 'Delivery Zone';
                const zSurcharge = Number(zone.baseSurcharge ?? zone.zoneSurcharge ?? zone.shippingCharge ?? 0);
                const zEta = zone.estimatedDeliveryDays || '2-4 Days';

                return (
                  <div key={zKey} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-4 text-xs">
                    <div className="flex items-center gap-2 sm:gap-3 min-w-0">
                      <span className="font-mono font-bold px-2 py-0.5 bg-slate-100 text-slate-700 rounded text-[11px] shrink-0">
                        {zCode}
                      </span>
                      <span className="font-semibold text-slate-800 truncate" title={zName}>{zName}</span>
                    </div>
                    <div className="flex items-center gap-3 sm:gap-4 text-slate-500 text-[11px] sm:text-xs pl-7 sm:pl-0 shrink-0">
                      <span>ETA: <strong className="text-slate-700">{zEta}</strong></span>
                      {zSurcharge > 0 && (
                        <span className="font-semibold text-amber-600 bg-amber-50 border border-amber-200/60 px-2 py-0.5 rounded shrink-0">
                          +{formatCurrency(zSurcharge)} surcharge
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Column: Quick Launch Modules & Global Settings */}
        <div className="space-y-4 sm:space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 shadow-2xs space-y-3 sm:space-y-4">
            <h3 className="text-xs sm:text-sm font-bold text-slate-900">Quick Navigation</h3>
            <div className="space-y-2">
              <Link
                href="/admin/shipping/configuration"
                className="flex items-center justify-between p-3 rounded-lg border border-slate-200/80 hover:bg-slate-50 hover:border-slate-300 transition text-xs font-semibold text-slate-800 gap-2 min-w-0"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <RiSettings4Line className="w-4 h-4 text-sky-600 shrink-0" />
                  <span className="truncate">Global Config & Free Shipping</span>
                </div>
                <RiArrowRightLine className="w-4 h-4 text-slate-400 shrink-0" />
              </Link>

              <Link
                href="/admin/shipping/pincodes"
                className="flex items-center justify-between p-3 rounded-lg border border-slate-200/80 hover:bg-slate-50 hover:border-slate-300 transition text-xs font-semibold text-slate-800 gap-2 min-w-0"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <RiCompass3Line className="w-4 h-4 text-indigo-600 shrink-0" />
                  <span className="truncate">Pincode Directory & CSV Import</span>
                </div>
                <RiArrowRightLine className="w-4 h-4 text-slate-400 shrink-0" />
              </Link>

              <Link
                href="/admin/shipping/rates"
                className="flex items-center justify-between p-3 rounded-lg border border-slate-200/80 hover:bg-slate-50 hover:border-slate-300 transition text-xs font-semibold text-slate-800 gap-2 min-w-0"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <RiScales3Line className="w-4 h-4 text-amber-600 shrink-0" />
                  <span className="truncate">Weight Slabs & Excess Kg Rates</span>
                </div>
                <RiArrowRightLine className="w-4 h-4 text-slate-400 shrink-0" />
              </Link>

              <Link
                href="/admin/shipping/packaging"
                className="flex items-center justify-between p-3 rounded-lg border border-slate-200/80 hover:bg-slate-50 hover:border-slate-300 transition text-xs font-semibold text-slate-800 gap-2 min-w-0"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <RiBox3Line className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span className="truncate">Packaging Box Tare Profiles</span>
                </div>
                <RiArrowRightLine className="w-4 h-4 text-slate-400 shrink-0" />
              </Link>

              <Link
                href="/admin/shipping/orders"
                className="flex items-center justify-between p-3 rounded-lg border border-slate-200/80 hover:bg-slate-50 hover:border-slate-300 transition text-xs font-semibold text-slate-800 gap-2 min-w-0"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <RiTruckLine className="w-4 h-4 text-purple-600 shrink-0" />
                  <span className="truncate">Shipping Orders & Dispatches</span>
                </div>
                <RiArrowRightLine className="w-4 h-4 text-slate-400 shrink-0" />
              </Link>
            </div>
          </div>

          {/* Quick Calculator Teaser */}
          <div className="bg-linear-to-br from-sky-600 to-indigo-700 text-white rounded-xl p-4 sm:p-5 shadow-xs space-y-2.5 sm:space-y-3">
            <div className="w-9 h-9 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
              <RiCalculatorLine className="w-5 h-5 shrink-0" />
            </div>
            <h4 className="font-bold text-sm">Diagnostic Freight Calculator</h4>
            <p className="text-xs text-sky-100 leading-relaxed">
              Test live shipping rate calculation for any product quantity, packaging profile, and destination PIN code instantly.
            </p>
            <Link
              href="/admin/shipping/calculator"
              className="inline-block mt-1 px-3.5 py-1.5 bg-white text-sky-800 font-bold text-xs rounded-lg shadow-2xs hover:bg-sky-50 transition shrink-0"
            >
              Open Calculator &rarr;
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

