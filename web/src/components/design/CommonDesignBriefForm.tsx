'use client';

import React, { useEffect, useRef, useState } from 'react';
import { api, resolveImageUrl } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { RiCloseLine, RiLoader4Line, RiUploadCloud2Line } from 'react-icons/ri';

export interface DesignBriefReferenceFile {
  fileUrl: string;
  storageKey?: string;
  originalFileName: string;
  fileSize?: number;
  mimeType?: string;
}

export interface DesignBriefData {
  customerName: string;
  mobileNumber: string;
  designType: string;
  customDesignType?: string;
  designPurpose?: string;
  designRequirement: string;
  preferredStyle?: string;
  preferredColor?: string;
  referenceFiles?: DesignBriefReferenceFile[];
  requestedCompletionDate: string;
  agreedCompletionDate?: string;
  oeConfirmedRequirements?: string;
  designerNotes?: string;
}

export const DESIGN_TYPE_OPTIONS = [
  'Logo',
  'Visiting Card',
  'Banner',
  'Brochure',
  'Invitation',
  'Packaging',
  'Social Media Design',
  'Others',
] as const;

export const DESIGN_PURPOSE_OPTIONS = [
  'Business',
  'Personal',
  'Event',
  'Marketing',
] as const;

export const DESIGN_STYLE_OPTIONS = [
  'Modern',
  'Minimal',
  'Premium',
  'Creative',
  'Traditional',
  'No Preference',
] as const;

export function inferDesignTypeFromProduct(productName?: string): string {
  const n = (productName || '').toLowerCase();
  if (!n) return '';
  if (n.includes('visiting card') || n.includes('business card') || n.includes('spot uv card')) {
    return 'Visiting Card';
  }
  if (n.includes('banner') || n.includes('standee') || n.includes('flex') || n.includes('rollup')) {
    return 'Banner';
  }
  if (n.includes('brochure') || n.includes('flyer') || n.includes('pamphlet')) {
    return 'Brochure';
  }
  if (n.includes('invitation') || n.includes('invite')) {
    return 'Invitation';
  }
  if (n.includes('box') || n.includes('packaging') || n.includes('pouch') || n.includes('bag')) {
    return 'Packaging';
  }
  if (n.includes('logo')) {
    return 'Logo';
  }
  return '';
}

export function validateDesignBrief(brief?: Partial<DesignBriefData> | null): {
  isValid: boolean;
  errors: Record<string, string>;
} {
  const errors: Record<string, string> = {};
  const name = String(brief?.customerName || '').trim();
  const mobile = String(brief?.mobileNumber || '').trim();
  const digits = mobile.replace(/[^0-9]/g, '');
  const designType = String(brief?.designType || '').trim();
  const customDesignType = String(brief?.customDesignType || '').trim();
  const requirement = String(brief?.designRequirement || '').trim();
  const dateStr = String(brief?.requestedCompletionDate || '').trim();
  const todayStr = new Date().toISOString().split('T')[0];

  if (!name) errors.customerName = 'Customer name is required.';
  if (!mobile || digits.length < 10) errors.mobileNumber = 'Enter a valid 10-digit mobile / WhatsApp number.';
  if (!designType) errors.designType = 'Please select a design type.';
  if (designType === 'Others' && !customDesignType) {
    errors.customDesignType = 'Please specify the design type.';
  }
  if (!requirement) errors.designRequirement = 'Please describe your design requirement.';
  if (!dateStr) {
    errors.requestedCompletionDate = 'Required completion date is required.';
  } else if (dateStr < todayStr) {
    errors.requestedCompletionDate = 'Completion date cannot be in the past.';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

interface CommonDesignBriefFormProps {
  value: Partial<DesignBriefData>;
  onChange: (next: DesignBriefData) => void;
  errors?: Record<string, string>;
  productName?: string;
}

export function CommonDesignBriefForm({
  value,
  onChange,
  errors = {},
  productName,
}: CommonDesignBriefFormProps) {
  const { user } = useAuth();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const todayStr = new Date().toISOString().split('T')[0];

  const current: DesignBriefData = {
    customerName: value.customerName ?? '',
    mobileNumber: value.mobileNumber ?? '',
    designType: value.designType ?? '',
    customDesignType: value.customDesignType ?? '',
    designPurpose: value.designPurpose ?? '',
    designRequirement: value.designRequirement ?? '',
    preferredStyle: value.preferredStyle ?? '',
    preferredColor: value.preferredColor ?? '',
    referenceFiles: Array.isArray(value.referenceFiles) ? value.referenceFiles : [],
    requestedCompletionDate: value.requestedCompletionDate ?? '',
  };

  // Prefill logged-in customer name/phone and inferred product design type once when empty
  useEffect(() => {
    const inferredType = !current.designType ? inferDesignTypeFromProduct(productName) : '';
    const nextName = !current.customerName && user?.fullName ? user.fullName : current.customerName;
    const nextPhone = !current.mobileNumber && user?.phone ? user.phone : current.mobileNumber;
    const nextType = current.designType || inferredType;

    if (
      nextName !== current.customerName ||
      nextPhone !== current.mobileNumber ||
      nextType !== current.designType
    ) {
      onChange({
        ...current,
        customerName: nextName,
        mobileNumber: nextPhone,
        designType: nextType,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.fullName, user?.phone, productName]);

  const updateField = <K extends keyof DesignBriefData>(key: K, val: DesignBriefData[K]) => {
    onChange({
      ...current,
      [key]: val,
    });
  };

  const handleFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    e.target.value = '';
    if (files.length === 0) return;

    setIsUploading(true);
    setUploadError(null);
    const uploaded: DesignBriefReferenceFile[] = [];

    try {
      for (const file of files) {
        if (file.size > 50 * 1024 * 1024) {
          setUploadError(`"${file.name}" exceeds 50 MB limit.`);
          continue;
        }
        const res = await api.uploadReferenceImage(file);
        uploaded.push({
          fileUrl: res.fileUrl,
          storageKey: res.storageKey,
          originalFileName: res.originalFileName || file.name,
          fileSize: res.fileSize || file.size,
          mimeType: res.mimeType || file.type,
        });
      }
      if (uploaded.length > 0) {
        updateField('referenceFiles', [...(current.referenceFiles || []), ...uploaded]);
      }
    } catch (err: any) {
      setUploadError(err?.message || 'Failed to upload reference file.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleRemoveFile = (idx: number) => {
    const next = (current.referenceFiles || []).filter((_, i) => i !== idx);
    updateField('referenceFiles', next);
  };

  return (
    <div className="space-y-3 text-[13px] font-sans">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {/* Customer Name * */}
        <div data-brief-error={errors.customerName ? 'true' : undefined}>
          <label className="block text-[13px] font-semibold text-slate-900 mb-1">
            Customer Name <span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            value={current.customerName}
            onChange={(e) => updateField('customerName', e.target.value)}
            placeholder="Your name"
            className={`w-full h-10 px-3 text-[13px] bg-white border rounded-lg focus:outline-none ${
              errors.customerName
                ? 'border-rose-500 focus:border-rose-500'
                : 'border-slate-300 focus:border-[#F4C41C]'
            }`}
          />
          {errors.customerName && (
            <p className="text-[12px] text-rose-600 mt-1">{errors.customerName}</p>
          )}
        </div>

        {/* Mobile / WhatsApp Number * */}
        <div data-brief-error={errors.mobileNumber ? 'true' : undefined}>
          <label className="block text-[13px] font-semibold text-slate-900 mb-1">
            Mobile / WhatsApp Number <span className="text-rose-500">*</span>
          </label>
          <input
            type="tel"
            inputMode="tel"
            value={current.mobileNumber}
            onChange={(e) => updateField('mobileNumber', e.target.value)}
            placeholder="10-digit mobile number"
            className={`w-full h-10 px-3 text-[13px] bg-white border rounded-lg focus:outline-none ${
              errors.mobileNumber
                ? 'border-rose-500 focus:border-rose-500'
                : 'border-slate-300 focus:border-[#F4C41C]'
            }`}
          />
          {errors.mobileNumber && (
            <p className="text-[12px] text-rose-600 mt-1">{errors.mobileNumber}</p>
          )}
        </div>

        {/* Design Type * */}
        <div data-brief-error={errors.designType ? 'true' : undefined}>
          <label className="block text-[13px] font-semibold text-slate-900 mb-1">
            Design Type <span className="text-rose-500">*</span>
          </label>
          <select
            value={current.designType}
            onChange={(e) => updateField('designType', e.target.value)}
            className={`w-full h-10 px-3 text-[13px] bg-white border rounded-lg focus:outline-none ${
              errors.designType
                ? 'border-rose-500 focus:border-rose-500'
                : 'border-slate-300 focus:border-[#F4C41C]'
            }`}
          >
            <option value="">Select design type</option>
            {DESIGN_TYPE_OPTIONS.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          {errors.designType && (
            <p className="text-[12px] text-rose-600 mt-1">{errors.designType}</p>
          )}
        </div>

        {/* Design Purpose (Optional) */}
        <div>
          <label className="block text-[13px] font-semibold text-slate-900 mb-1">
            Design Purpose
          </label>
          <select
            value={current.designPurpose || ''}
            onChange={(e) => updateField('designPurpose', e.target.value)}
            className="w-full h-10 px-3 text-[13px] bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#F4C41C]"
          >
            <option value="">Select purpose (optional)</option>
            {DESIGN_PURPOSE_OPTIONS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Custom Design Type if Others selected */}
      {current.designType === 'Others' && (
        <div data-brief-error={errors.customDesignType ? 'true' : undefined}>
          <label className="block text-[13px] font-semibold text-slate-900 mb-1">
            Specify Design Type <span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            value={current.customDesignType || ''}
            onChange={(e) => updateField('customDesignType', e.target.value)}
            placeholder="e.g. Menu Card, Sticker, Label"
            className={`w-full h-10 px-3 text-[13px] bg-white border rounded-lg focus:outline-none ${
              errors.customDesignType
                ? 'border-rose-500 focus:border-rose-500'
                : 'border-slate-300 focus:border-[#F4C41C]'
            }`}
          />
          {errors.customDesignType && (
            <p className="text-[12px] text-rose-600 mt-1">{errors.customDesignType}</p>
          )}
        </div>
      )}

      {/* Design Requirement * */}
      <div data-brief-error={errors.designRequirement ? 'true' : undefined}>
        <label className="block text-[13px] font-semibold text-slate-900 mb-1">
          Design Requirement <span className="text-rose-500">*</span>
        </label>
        <textarea
          rows={3}
          value={current.designRequirement}
          onChange={(e) => updateField('designRequirement', e.target.value)}
          placeholder="Tell us what you would like to design..."
          className={`w-full p-2.5 text-[13px] bg-white border rounded-lg focus:outline-none ${
            errors.designRequirement
              ? 'border-rose-500 focus:border-rose-500'
              : 'border-slate-300 focus:border-[#F4C41C]'
          }`}
        />
        {errors.designRequirement && (
          <p className="text-[12px] text-rose-600 mt-1">{errors.designRequirement}</p>
        )}
      </div>

      {/* Preferred Design Style (Optional) */}
      <div>
        <label className="block text-[13px] font-semibold text-slate-900 mb-1.5">
          Preferred Design Style
        </label>
        <div className="flex flex-wrap gap-1.5">
          {DESIGN_STYLE_OPTIONS.map((style) => {
            const isSelected = current.preferredStyle === style;
            return (
              <button
                key={style}
                type="button"
                onClick={() => updateField('preferredStyle', isSelected ? '' : style)}
                className={`px-3 py-1.5 rounded-lg border text-[13px] transition-colors cursor-pointer ${
                  isSelected
                    ? 'border-[#F4C41C] bg-[#FFF9E0] text-slate-900 font-semibold'
                    : 'border-slate-300 bg-white text-slate-700 hover:border-slate-400'
                }`}
              >
                {style}
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {/* Preferred Colour (Optional) */}
        <div>
          <label className="block text-[13px] font-semibold text-slate-900 mb-1">
            Preferred Colour
          </label>
          <input
            type="text"
            value={current.preferredColor || ''}
            onChange={(e) => updateField('preferredColor', e.target.value)}
            placeholder="e.g. Black and Yellow"
            className="w-full h-10 px-3 text-[13px] bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#F4C41C]"
          />
        </div>

        {/* Required Completion Date * */}
        <div data-brief-error={errors.requestedCompletionDate ? 'true' : undefined}>
          <label className="block text-[13px] font-semibold text-slate-900 mb-1">
            Required Completion Date <span className="text-rose-500">*</span>
          </label>
          <input
            type="date"
            min={todayStr}
            value={current.requestedCompletionDate}
            onChange={(e) => updateField('requestedCompletionDate', e.target.value)}
            className={`w-full h-10 px-3 text-[13px] bg-white border rounded-lg focus:outline-none ${
              errors.requestedCompletionDate
                ? 'border-rose-500 focus:border-rose-500'
                : 'border-slate-300 focus:border-[#F4C41C]'
            }`}
          />
          {errors.requestedCompletionDate && (
            <p className="text-[12px] text-rose-600 mt-1">{errors.requestedCompletionDate}</p>
          )}
        </div>
      </div>

      {/* Reference Images / Logo / Content (Optional) */}
      <div>
        <label className="block text-[13px] font-semibold text-slate-900 mb-1">
          Reference Images / Logo / Content
        </label>
        <input
          ref={fileInputRef}
          type="file"
          multiple
          onChange={handleFilesSelected}
          className="hidden"
        />
        <button
          type="button"
          disabled={isUploading}
          onClick={() => fileInputRef.current?.click()}
          className="w-full h-10 px-3 rounded-lg border border-dashed border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700 text-[13px] font-medium flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
        >
          {isUploading ? (
            <RiLoader4Line className="w-4 h-4 animate-spin" />
          ) : (
            <RiUploadCloud2Line className="w-4 h-4 text-slate-500" />
          )}
          <span>{isUploading ? 'Uploading...' : 'Upload Reference Files (Optional)'}</span>
        </button>

        {uploadError && (
          <p className="text-[12px] text-rose-600 mt-1">{uploadError}</p>
        )}

        {(current.referenceFiles || []).length > 0 && (
          <div className="mt-2 space-y-1.5">
            {(current.referenceFiles || []).map((rf, idx) => {
              const isImg = (rf.mimeType || '').startsWith('image/');
              return (
                <div
                  key={`${rf.fileUrl}-${idx}`}
                  className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {isImg && (
                      <img
                        src={resolveImageUrl(rf.fileUrl)}
                        alt={rf.originalFileName}
                        className="w-8 h-8 rounded object-contain bg-slate-50 border border-slate-200 shrink-0"
                      />
                    )}
                    <span className="text-[13px] text-slate-800 truncate">
                      {rf.originalFileName}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemoveFile(idx)}
                    className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer shrink-0"
                    aria-label="Remove reference file"
                  >
                    <RiCloseLine className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
