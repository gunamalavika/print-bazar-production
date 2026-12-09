'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import {
  Users,
  Search,
  CheckCircle,
  AlertCircle,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import { api } from '@/lib/api';

interface CustomerRecord {
  id: string;
  name: string;
  fullName: string;
  company: string;
  companyName: string | null;
  email: string;
  phone: string;
  gstin: string | null;
  city: string | null;
  segment: string;
  totalOrders: number;
  activeOrders: number;
  totalBilling: number;
  totalPaid: number;
  pendingBalance: number;
  lastOrderAt: string | null;
  lastOrderNumber: string | null;
}

export default function CustomersAdminPage() {
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [metrics, setMetrics] = useState<{
    totalCustomers: number;
    corporateCustomers: number;
    totalBilling: number;
    totalPaid: number;
    totalReceivable: number;
    collectionRatePercent: number | null;
  }>({
    totalCustomers: 0,
    corporateCustomers: 0,
    totalBilling: 0,
    totalPaid: 0,
    totalReceivable: 0,
    collectionRatePercent: null,
  });
  const [search, setSearch] = useState('');
  const [segmentFilter, setSegmentFilter] = useState('ALL');
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadCustomers = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const res = await api.getCustomers({
        search: search.trim() || undefined,
        segment: segmentFilter !== 'ALL' ? segmentFilter : undefined,
      });
      setCustomers(Array.isArray(res?.data) ? res.data : []);
      if (res?.metrics) {
        setMetrics(res.metrics);
      }
    } catch (err: any) {
      setCustomers([]);
      setErrorMsg(err?.message || 'Failed to load customer ledger from API.');
    } finally {
      setIsLoading(false);
    }
  }, [search, segmentFilter]);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  const activeJobsSum = customers.reduce((sum, c) => sum + (c.activeOrders || 0), 0);

  return (
    <div className="space-y-6">
      {/* 1. Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-200">
        <div>
          <div className="flex items-center gap-2 text-[12px] font-mono font-semibold text-slate-500 uppercase tracking-wider">
            <span>CLIENT DIRECTORY</span>
            <span>•</span>
            <span className="text-slate-900 font-bold">CREDIT TERMS & TAX VALIDATION</span>
          </div>
          <h1 className="text-[24px] sm:text-[28px] font-semibold text-slate-900 tracking-tight leading-[1.2] mt-1">
            Customers & Accounts Ledger
          </h1>
          <p className="text-[13px] sm:text-[14px] text-slate-500 leading-normal mt-0.5">
            Live customer profiles, GSTIN records, order volume, and receivable balances from PostgreSQL.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => loadCustomers()}
            disabled={isLoading}
            className="inline-flex items-center gap-2 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 font-semibold text-[13px] px-3.5 py-2 rounded-lg shadow-xs transition cursor-pointer"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
          <Link
            href="/sales/walk-in"
            className="bg-slate-900 hover:bg-slate-800 text-white font-semibold text-[13px] px-4 py-2 rounded-lg shadow-sm transition"
          >
            + New Walk-in Order
          </Link>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-lg text-xs font-semibold text-rose-800 flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {errorMsg}
          </span>
          <button
            type="button"
            onClick={() => loadCustomers()}
            className="underline font-bold cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {/* 2. KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-sm">
          <span className="text-slate-500 font-mono text-[12px] font-medium uppercase tracking-wider block">TOTAL CUSTOMERS</span>
          <span className="text-[24px] sm:text-[28px] font-semibold text-slate-900 font-mono mt-1 block tabular-nums">
            {isLoading ? '—' : metrics.totalCustomers}
          </span>
          <span className="text-[11px] text-slate-400 font-mono">
            {metrics.corporateCustomers} Corporate GST accounts
          </span>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-sm">
          <span className="text-slate-500 font-mono text-[12px] font-medium uppercase tracking-wider block">ACTIVE PRODUCTION JOBS</span>
          <span className="text-[24px] sm:text-[28px] font-semibold text-slate-900 font-mono mt-1 block tabular-nums">
            {isLoading ? '—' : activeJobsSum}
          </span>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-sm">
          <span className="text-slate-500 font-mono text-[12px] font-medium uppercase tracking-wider block">TOTAL RECEIVABLE BALANCE</span>
          <span className="text-[24px] sm:text-[28px] font-semibold text-slate-900 font-mono mt-1 block tabular-nums">
            {isLoading ? '—' : formatCurrency(metrics.totalReceivable)}
          </span>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-sm">
          <span className="text-slate-500 font-mono text-[12px] font-medium uppercase tracking-wider block">COLLECTION REALIZATION</span>
          <span className="text-[24px] sm:text-[28px] font-semibold text-emerald-700 font-mono mt-1 block tabular-nums">
            {isLoading
              ? '—'
              : metrics.collectionRatePercent !== null
              ? `${metrics.collectionRatePercent}%`
              : 'N/A'}
          </span>
        </div>
      </div>

      {/* 3. Search & Filter Bar */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative max-w-md flex-1">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by company, GSTIN, phone, or contact name..."
            className="w-full h-10 text-[14px] font-normal leading-[1.4] bg-white border border-slate-300 rounded-lg pl-3.5 pr-10 focus:outline-none focus:border-slate-900 focus:ring-1 focus:ring-slate-900 placeholder:text-slate-400"
          />
          <Search className="h-4 w-4 text-slate-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        </div>

        <select
          value={segmentFilter}
          onChange={(e) => setSegmentFilter(e.target.value)}
          className="h-10 px-3 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800"
        >
          <option value="ALL">All Segments</option>
          <option value="CORPORATE">Corporate / GSTIN</option>
          <option value="RETAIL">Retail / Direct</option>
        </select>
      </div>

      {/* 4. Table */}
      <div className="bg-white border border-slate-200 rounded-lg shadow-sm overflow-hidden">
        {isLoading ? (
          <div className="p-12 text-center text-sm text-slate-500">Loading customers from database...</div>
        ) : customers.length === 0 ? (
          <div className="p-12 text-center text-slate-500 space-y-2">
            <Users className="h-10 w-10 mx-auto text-slate-300" />
            <p className="text-sm font-semibold text-slate-800">No customers found</p>
            <p className="text-xs text-slate-400">
              Customer records will appear automatically as storefront or walk-in orders are created.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-mono text-[12px] font-semibold uppercase">
                  <th className="p-3.5">COMPANY / CLIENT</th>
                  <th className="p-3.5">GSTIN & LOCATION</th>
                  <th className="p-3.5">SEGMENT</th>
                  <th className="p-3.5">TOTAL BILLING & DUE</th>
                  <th className="p-3.5 text-center">ORDERS</th>
                  <th className="p-3.5 text-right">ACTIONS</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[13px]">
                {customers.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="p-3.5">
                      <div className="flex items-center gap-3">
                        <div className="h-8 w-8 rounded-full bg-slate-900 text-amber-300 font-semibold flex items-center justify-center text-[11px] shrink-0">
                          {(c.company || c.fullName || 'PB').substring(0, 2).toUpperCase()}
                        </div>
                        <div>
                          <strong className="block text-slate-900 font-semibold text-[13px]">
                            {c.company || c.fullName}
                          </strong>
                          <span className="text-slate-500 text-[12px]">
                            {c.fullName} • {c.phone}
                          </span>
                        </div>
                      </div>
                    </td>

                    <td className="p-3.5 font-mono">
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-slate-900 tabular-nums">
                          {c.gstin || 'Unregistered / Retail'}
                        </span>
                        {c.gstin && (
                          <CheckCircle className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                        )}
                      </div>
                      <span className="text-[11px] text-slate-400">{c.city || c.email}</span>
                    </td>

                    <td className="p-3.5">
                      <span className="bg-amber-100 text-amber-900 text-[11px] font-mono font-semibold px-2 py-0.5 rounded border border-amber-200">
                        {c.segment}
                      </span>
                    </td>

                    <td className="p-3.5 font-mono">
                      <span className="font-semibold text-slate-900 tabular-nums">
                        {formatCurrency(c.totalBilling)}
                      </span>
                      <span className="text-[11px] text-slate-500 block tabular-nums">
                        Outstanding: {formatCurrency(c.pendingBalance)}
                      </span>
                    </td>

                    <td className="p-3.5 text-center font-mono">
                      <span className="font-semibold text-slate-900 tabular-nums">{c.totalOrders}</span>
                      <span className="text-[11px] text-emerald-700 block font-medium tabular-nums">
                        ({c.activeOrders} Active)
                      </span>
                    </td>

                    <td className="p-3.5 text-right">
                      <Link
                        href={`/sales/orders`}
                        className="inline-flex items-center gap-1 bg-white hover:bg-slate-100 text-slate-900 font-medium px-2.5 py-1.5 rounded-lg border border-slate-200 text-[12px] transition"
                      >
                        <span>View Orders</span>
                        <ArrowRight className="h-3 w-3" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
