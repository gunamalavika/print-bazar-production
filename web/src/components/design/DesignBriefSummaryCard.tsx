'use client';

import React, { useState } from 'react';
import { resolveImageUrl } from '@/lib/api';
import { DesignBriefData } from './CommonDesignBriefForm';
import { downloadDesignBriefPdf } from '@/lib/design-brief-pdf';
import { RiDownload2Line } from 'react-icons/ri';

interface DesignBriefSummaryCardProps {
  brief?: Partial<DesignBriefData> | null;
  title?: string;
  orderNumber?: string;
  orderDate?: string;
  itemId?: string;
  productName?: string;
  sku?: string;
  quantity?: number;
  specifications?: Record<string, any>;
  oeEditable?: boolean;
  onSaveOeConfirmation?: (data: {
    agreedCompletionDate: string;
    oeConfirmedRequirements: string;
  }) => Promise<void>;
}

export function DesignBriefSummaryCard({
  brief,
  title = 'Design Brief',
  orderNumber,
  orderDate,
  itemId,
  productName,
  sku,
  quantity,
  specifications,
  oeEditable = false,
  onSaveOeConfirmation,
}: DesignBriefSummaryCardProps) {
  const [agreedDate, setAgreedDate] = useState(brief?.agreedCompletionDate || '');
  const [oeNotes, setOeNotes] = useState(brief?.oeConfirmedRequirements || '');
  const [isSaving, setIsSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  if (!brief || (!brief.designType && !brief.designRequirement)) {
    return null;
  }

  const displayType =
    brief.designType === 'Others' && brief.customDesignType
      ? `Others (${brief.customDesignType})`
      : brief.designType;

  const handleSave = async () => {
    if (!onSaveOeConfirmation) return;
    setIsSaving(true);
    setSavedMsg(null);
    try {
      await onSaveOeConfirmation({
        agreedCompletionDate: agreedDate,
        oeConfirmedRequirements: oeNotes,
      });
      setSavedMsg('Saved');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="p-3.5 rounded-xl border border-amber-200 bg-amber-50/40 space-y-2.5 text-xs">
      <div className="flex items-center justify-between gap-3 border-b border-amber-200/70 pb-2.5 flex-wrap">
        <span className="font-bold text-slate-900 text-[13px]">{title}</span>
        <button
          type="button"
          onClick={() =>
            downloadDesignBriefPdf({
              orderNumber,
              orderDate,
              itemId,
              productName,
              sku,
              quantity,
              specifications,
              brief,
            })
          }
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] bg-[#F4C41C] hover:bg-[#E0B212] text-black text-xs font-semibold cursor-pointer transition-colors shadow-2xs shrink-0"
        >
          <RiDownload2Line className="w-4 h-4 shrink-0" />
          <span>Download Brief (PDF)</span>
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1.5">
        {brief.customerName && (
          <div>
            <span className="text-slate-500">Customer: </span>
            <span className="font-semibold text-slate-900">{brief.customerName}</span>
          </div>
        )}
        {brief.mobileNumber && (
          <div>
            <span className="text-slate-500">Mobile / WhatsApp: </span>
            <a
              href={`tel:${brief.mobileNumber}`}
              className="font-semibold text-slate-900 hover:underline"
            >
              {brief.mobileNumber}
            </a>
          </div>
        )}
        {displayType && (
          <div>
            <span className="text-slate-500">Design Type: </span>
            <span className="font-semibold text-slate-900">{displayType}</span>
          </div>
        )}
        {brief.designPurpose && (
          <div>
            <span className="text-slate-500">Purpose: </span>
            <span className="font-semibold text-slate-900">{brief.designPurpose}</span>
          </div>
        )}
        {brief.preferredStyle && (
          <div>
            <span className="text-slate-500">Style: </span>
            <span className="font-semibold text-slate-900">{brief.preferredStyle}</span>
          </div>
        )}
        {brief.preferredColor && (
          <div>
            <span className="text-slate-500">Preferred Colour: </span>
            <span className="font-semibold text-slate-900">{brief.preferredColor}</span>
          </div>
        )}
        {brief.requestedCompletionDate && (
          <div>
            <span className="text-slate-500">Requested Completion Date: </span>
            <span className="font-semibold text-slate-900">{brief.requestedCompletionDate}</span>
          </div>
        )}
        {brief.agreedCompletionDate && !oeEditable && (
          <div>
            <span className="text-slate-500">Agreed Date: </span>
            <span className="font-semibold text-emerald-800">{brief.agreedCompletionDate}</span>
          </div>
        )}
      </div>

      {brief.designRequirement && (
        <div className="pt-1">
          <span className="text-slate-500 block mb-0.5">Design Requirement:</span>
          <p className="text-slate-900 bg-white/80 p-2 rounded-lg border border-amber-200/60 whitespace-pre-wrap">
            {brief.designRequirement}
          </p>
        </div>
      )}

      {brief.oeConfirmedRequirements && !oeEditable && (
        <div className="pt-1">
          <span className="text-slate-500 block mb-0.5">OE Confirmed Requirements:</span>
          <p className="text-slate-900 bg-white/80 p-2 rounded-lg border border-slate-200 whitespace-pre-wrap">
            {brief.oeConfirmedRequirements}
          </p>
        </div>
      )}

      {Array.isArray(brief.referenceFiles) && brief.referenceFiles.length > 0 && (
        <div className="pt-1">
          <div className="flex items-center justify-between gap-2 mb-1">
            <span className="text-slate-500">Reference Files:</span>
            {brief.referenceFiles.length > 1 && (
              <button
                type="button"
                onClick={() => {
                  (brief.referenceFiles || []).forEach((rf) => {
                    const a = document.createElement('a');
                    a.href = resolveImageUrl(rf.fileUrl);
                    a.download = rf.originalFileName || 'reference-file';
                    a.target = '_blank';
                    a.rel = 'noopener noreferrer';
                    document.body.appendChild(a);
                    a.click();
                    document.body.removeChild(a);
                  });
                }}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-800 hover:text-black underline cursor-pointer"
              >
                <RiDownload2Line className="w-3 h-3" />
                <span>Download All</span>
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {brief.referenceFiles.map((rf, idx) => {
              const url = resolveImageUrl(rf.fileUrl);
              return (
                <div
                  key={`${rf.fileUrl}-${idx}`}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-slate-800 text-[11px] font-medium"
                >
                  <a
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="truncate max-w-[160px] hover:underline"
                  >
                    {rf.originalFileName || 'Reference'}
                  </a>
                  <a
                    href={url}
                    download={rf.originalFileName || 'reference-file'}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-0.5 text-slate-500 hover:text-black"
                    title="Download reference file"
                  >
                    <RiDownload2Line className="w-3.5 h-3.5" />
                  </a>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {oeEditable && onSaveOeConfirmation && (
        <div className="pt-2 border-t border-amber-200/70 space-y-2">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                Agreed Completion Date
              </label>
              <input
                type="date"
                value={agreedDate}
                onChange={(e) => setAgreedDate(e.target.value)}
                className="w-full h-8 px-2.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#F4C41C]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                OE Confirmed Requirements / Notes
              </label>
              <input
                type="text"
                value={oeNotes}
                onChange={(e) => setOeNotes(e.target.value)}
                placeholder="Add confirmed instructions for designer..."
                className="w-full h-8 px-2.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#F4C41C]"
              />
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={isSaving}
              onClick={handleSave}
              className="px-3 py-1.5 rounded-lg bg-[#F4C41C] hover:bg-[#E0B212] text-black text-xs font-bold cursor-pointer disabled:opacity-60"
            >
              {isSaving ? 'Saving...' : 'Confirm Brief Details'}
            </button>
            {savedMsg && <span className="text-[11px] font-semibold text-emerald-700">{savedMsg}</span>}
          </div>
        </div>
      )}
    </div>
  );
}
