'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  Printer,
  AlertCircle,
  RefreshCw,
  ArrowRight,
  Package,
} from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import { api } from '@/lib/api';

export default function PricingEnginePage() {
  const [products, setProducts] = useState<any[]>([]);
  const [machines, setMachines] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadRates = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const data = await api.getPricingCatalogRates();
      setProducts(Array.isArray(data?.products) ? data.products : []);
      setMachines(Array.isArray(data?.machines) ? data.machines : []);
    } catch (err: any) {
      setProducts([]);
      setMachines([]);
      setErrorMsg(err?.message || 'Failed to load catalog pricing rates from database.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRates();
  }, [loadRates]);

  return (
    <div className="space-y-6">
      {/* 1. Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2 text-[12px] font-mono font-semibold text-slate-500 uppercase tracking-wider">
            <span>CALIBRATED ESTIMATING ENGINE</span>
            <span>•</span>
            <span className="text-slate-900 font-bold">AUTHORITATIVE POSTGRES RATES</span>
          </div>
          <h1 className="text-[24px] sm:text-[28px] font-semibold text-slate-900 tracking-tight leading-[1.2] mt-1">
            Product Rate Cards & Press Work Centers
          </h1>
          <p className="text-[13px] sm:text-[14px] text-slate-500 leading-normal mt-0.5">
            Live base prices, option modifiers, quantity matrices, and press work centers stored in PostgreSQL.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => loadRates()}
            disabled={isLoading}
            className="flex items-center gap-2 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 font-semibold text-[13px] px-3.5 py-2 rounded-lg shadow-xs transition cursor-pointer"
          >
            <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <Link
            href="/admin/products"
            className="flex items-center gap-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-[13px] px-4 py-2 rounded-lg shadow-sm transition"
          >
            <span>Configure Product Pricing</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-lg text-xs font-semibold text-rose-800 flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {errorMsg}
          </span>
          <button type="button" onClick={() => loadRates()} className="underline font-bold cursor-pointer">
            Retry
          </button>
        </div>
      )}

      {/* 2. Product Pricing Summary */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-sm space-y-4">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <h2 className="text-[15px] sm:text-[16px] font-semibold text-slate-900">
            Catalogue Pricing Rules & Matrices ({products.length})
          </h2>
          <span className="text-[11px] font-mono font-semibold text-slate-500 uppercase">DATABASE RATE CARDS</span>
        </div>

        {isLoading ? (
          <div className="py-10 text-center text-sm text-slate-500">Loading product pricing configurations...</div>
        ) : products.length === 0 ? (
          <div className="py-10 text-center text-slate-500 space-y-2">
            <Package className="h-9 w-9 mx-auto text-slate-300" />
            <p className="text-sm font-semibold text-slate-800">No products configured</p>
            <p className="text-xs text-slate-400">
              Create products and pricing matrices in Admin Catalogue to inspect active pricing rules here.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {products.map((p) => (
              <div key={p.id} className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-2 text-[13px]">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <strong className="block font-semibold text-slate-900">{p.name}</strong>
                    <span className="text-[11px] font-mono text-slate-500">
                      SKU: {p.sku} • Model: {p.pricingModel} • SLA: {p.productionDays}d
                    </span>
                  </div>
                  <span className="font-mono font-bold text-slate-900 bg-white px-2 py-1 rounded border border-slate-200">
                    {formatCurrency(p.basePrice)} base
                  </span>
                </div>
                <div className="text-[11px] font-mono text-slate-600 flex flex-wrap gap-3 pt-1 border-t border-slate-200/70">
                  <span>Qty: {p.minQuantity}–{p.maxQuantity}</span>
                  <span>Option Groups: {p.optionGroups?.length || 0}</span>
                  <span>Matrix Slabs: {p.pricingMatrices?.length || 0}</span>
                  {p.designServicePrice > 0 && <span>Design Fee: {formatCurrency(p.designServicePrice)}</span>}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 3. Machine Work Centers Table */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-sm space-y-4">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <h3 className="text-[15px] sm:text-[16px] font-semibold text-slate-900">
            Active Press & Work Centers ({machines.length})
          </h3>
          <span className="text-[11px] font-mono font-semibold text-slate-500 uppercase">MACHINE WORK CENTERS</span>
        </div>

        {isLoading ? (
          <div className="py-8 text-center text-sm text-slate-500">Loading machine work centers...</div>
        ) : machines.length === 0 ? (
          <div className="py-8 text-center text-slate-500 space-y-1.5">
            <Printer className="h-8 w-8 mx-auto text-slate-300" />
            <p className="text-sm font-semibold text-slate-800">No machines configured</p>
            <p className="text-xs text-slate-400">
              No active machine work centers exist in PostgreSQL yet.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-[13px]">
            {machines.map((m) => (
              <div key={m.id} className="p-4 bg-slate-50 border border-slate-200 rounded-lg">
                <span className="text-[11px] text-slate-500 block uppercase font-mono font-semibold">
                  {m.code} • {m.type}
                </span>
                <strong className="text-[14px] font-semibold text-slate-900 block mt-1">{m.name}</strong>
                <p className="text-[12px] text-slate-600 mt-2 font-mono tabular-nums">
                  Rated Capacity: {Number(m.hourlyCapacity || 0).toLocaleString()} units/hr
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
