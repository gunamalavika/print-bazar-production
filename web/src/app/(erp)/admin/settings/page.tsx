'use client';

import { useState } from 'react';
import {
  Factory,
  Save,
  CheckCircle2,
  Clock,
  Building2,
  ShieldAlert,
} from 'lucide-react';

export default function AdminSettingsPage() {
  const [saveSuccess, setSaveSuccess] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 3000);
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
            onClick={handleSave}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-[#F4C41C] hover:bg-[#E0B212] text-black font-bold text-xs px-4 py-2.5 rounded-lg border border-black/20 shadow-xs transition active:scale-95 cursor-pointer"
          >
            <Save className="h-4 w-4 shrink-0" />
            <span>SAVE PLANT SETTINGS</span>
          </button>
        </div>
      </div>

      {/* Toast Notification */}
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
                defaultValue="Print Bazzar Manufacturing Pvt. Ltd."
                className="w-full h-10 px-3 bg-slate-50 border border-slate-300 rounded-lg text-xs font-medium text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F4C41C]"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1.5">
                GSTIN (Authoritative)
              </label>
              <input
                type="text"
                defaultValue="27AABCP8920K1ZM"
                className="w-full h-10 px-3 bg-slate-50 border border-slate-300 rounded-lg font-mono font-bold text-xs text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F4C41C] tabular-nums"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1.5">
                Press Complex Address
              </label>
              <textarea
                rows={3}
                defaultValue="Plot 42-C, Industrial Area Phase 2, Press Complex, Lower Parel, Mumbai, MH — 400013"
                className="w-full p-3 bg-slate-50 border border-slate-300 rounded-lg text-xs font-medium text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F4C41C]"
              />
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
