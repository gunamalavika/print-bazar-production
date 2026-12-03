'use client';

import React, { useRef, useState } from 'react';
import {
  Building2,
  Upload,
  Trash2,
  ArrowUp,
  ArrowDown,
  Eye,
  EyeOff,
  RefreshCw,
  Save,
  ArrowLeftRight,
  Loader2,
} from 'lucide-react';
import { api } from '@/lib/api';
import {
  SiteClientLogo,
  SiteSettings,
  resolveSiteAssetUrl,
} from '@/lib/site-settings';

interface ClientLogosSettingsSectionProps {
  settings: SiteSettings;
  setSettings: React.Dispatch<React.SetStateAction<SiteSettings>>;
  onPersist: (nextSettings: SiteSettings) => Promise<void>;
  isSaving: boolean;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Failed to read file'));
    reader.readAsDataURL(file);
  });
}

function normalizeRowOrder(logos: SiteClientLogo[]): SiteClientLogo[] {
  const row1 = logos
    .filter((l) => Number(l.row) !== 2)
    .map((l, idx) => ({ ...l, row: 1 as const, order: idx }));
  const row2 = logos
    .filter((l) => Number(l.row) === 2)
    .map((l, idx) => ({ ...l, row: 2 as const, order: idx }));
  return [...row1, ...row2];
}

export function ClientLogosSettingsSection({
  settings,
  setSettings,
  onPersist,
  isSaving,
}: ClientLogosSettingsSectionProps) {
  const multiUploadRef = useRef<HTMLInputElement | null>(null);
  const replaceInputRefs = useRef<Record<string, HTMLInputElement | null>>({});
  const [uploadRow, setUploadRow] = useState<1 | 2>(1);
  const [isUploading, setIsUploading] = useState(false);

  const isSectionEnabled = settings.ourClientsEnabled !== false;
  const allLogos = Array.isArray(settings.clientLogos) ? settings.clientLogos : [];

  const row1Logos = allLogos
    .filter((l) => Number(l.row) !== 2)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const row2Logos = allLogos
    .filter((l) => Number(l.row) === 2)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

  const updateLogos = (nextLogos: SiteClientLogo[]) => {
    const normalized = normalizeRowOrder(nextLogos);
    setSettings((prev) => ({
      ...prev,
      clientLogos: normalized,
    }));
  };

  const uploadSingleAsset = async (file: File): Promise<string> => {
    try {
      const uploaded = await api.uploadMedia(file);
      if (uploaded?.url || uploaded?.fileUrl) {
        return uploaded.url || uploaded.fileUrl;
      }
    } catch {
      // Fallback to base64 data URL if media upload fails
    }
    return readFileAsDataUrl(file);
  };

  const handleMultiUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    setIsUploading(true);
    try {
      const added: SiteClientLogo[] = [];
      const baseCount = uploadRow === 1 ? row1Logos.length : row2Logos.length;

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const imageUrl = await uploadSingleAsset(file);
        const rawName = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').trim();
        added.push({
          id: `client-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`,
          name: rawName || `Client ${baseCount + i + 1}`,
          imageUrl,
          row: uploadRow,
          order: baseCount + i,
          isActive: true,
        });
      }

      updateLogos([...allLogos, ...added]);
    } finally {
      setIsUploading(false);
      if (multiUploadRef.current) {
        multiUploadRef.current.value = '';
      }
    }
  };

  const handleReplaceLogo = async (logoId: string, file: File) => {
    setIsUploading(true);
    try {
      const imageUrl = await uploadSingleAsset(file);
      updateLogos(
        allLogos.map((l) => (l.id === logoId ? { ...l, imageUrl } : l))
      );
    } finally {
      setIsUploading(false);
    }
  };

  const handleNameChange = (logoId: string, name: string) => {
    setSettings((prev) => ({
      ...prev,
      clientLogos: (prev.clientLogos || []).map((l) =>
        l.id === logoId ? { ...l, name } : l
      ),
    }));
  };

  const handleToggleActive = (logoId: string) => {
    updateLogos(
      allLogos.map((l) =>
        l.id === logoId ? { ...l, isActive: l.isActive === false } : l
      )
    );
  };

  const handleSwitchRow = (logoId: string) => {
    const target = allLogos.find((l) => l.id === logoId);
    if (!target) return;
    const nextRow: 1 | 2 = Number(target.row) === 2 ? 1 : 2;
    const nextOrder = nextRow === 1 ? row1Logos.length : row2Logos.length;
    updateLogos(
      allLogos.map((l) =>
        l.id === logoId ? { ...l, row: nextRow, order: nextOrder } : l
      )
    );
  };

  const handleMoveInRow = (rowNum: 1 | 2, index: number, direction: -1 | 1) => {
    const rowList = rowNum === 1 ? [...row1Logos] : [...row2Logos];
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= rowList.length) return;

    const [moved] = rowList.splice(index, 1);
    rowList.splice(targetIdx, 0, moved);
    const reorderedRow = rowList.map((item, idx) => ({ ...item, order: idx }));
    const otherRow = rowNum === 1 ? row2Logos : row1Logos;

    updateLogos(rowNum === 1 ? [...reorderedRow, ...otherRow] : [...otherRow, ...reorderedRow]);
  };

  const handleDelete = (logoId: string) => {
    updateLogos(allLogos.filter((l) => l.id !== logoId));
  };

  const renderRowList = (rowNum: 1 | 2, items: SiteClientLogo[]) => {
    const directionLabel = rowNum === 1 ? 'Row 1 (Scrolls Right →)' : 'Row 2 (← Scrolls Left)';
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
            {directionLabel} • {items.filter((i) => i.isActive !== false).length}/{items.length} Active
          </h3>
        </div>

        {items.length === 0 ? (
          <div className="p-6 rounded-xl border border-dashed border-slate-300 bg-slate-50 text-center text-xs text-slate-500">
            No logos assigned to Row {rowNum} yet. Upload logos above or move an existing logo here.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {items.map((logo, idx) => {
              const active = logo.isActive !== false;
              return (
                <div
                  key={logo.id}
                  className={`p-3 rounded-xl border transition-all flex flex-col gap-2.5 ${
                    active
                      ? 'bg-white border-slate-200 shadow-2xs'
                      : 'bg-slate-50 border-slate-200/70 opacity-65'
                  }`}
                >
                  <div className="h-16 w-full rounded-lg border border-slate-200/80 bg-white flex items-center justify-center p-2 overflow-hidden">
                    <img
                      src={resolveSiteAssetUrl(logo.imageUrl)}
                      alt={logo.name || 'Client logo'}
                      className="max-h-full max-w-full object-contain"
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-bold uppercase text-slate-500 block mb-1">
                      Client Name
                    </label>
                    <input
                      type="text"
                      value={logo.name}
                      onChange={(e) => handleNameChange(logo.id, e.target.value)}
                      placeholder="Client Name"
                      className="w-full h-8 px-2.5 text-xs font-semibold text-slate-900 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-1.5 pt-1 border-t border-slate-100">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleMoveInRow(rowNum, idx, -1)}
                        disabled={idx === 0}
                        title="Move earlier"
                        className="p-1.5 rounded-md border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveInRow(rowNum, idx, 1)}
                        disabled={idx === items.length - 1}
                        title="Move later"
                        className="p-1.5 rounded-md border border-slate-200 text-slate-600 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSwitchRow(logo.id)}
                        title={`Move to Row ${rowNum === 1 ? 2 : 1}`}
                        className="px-2 py-1 rounded-md border border-slate-200 text-[10px] font-bold text-slate-700 hover:bg-slate-100 flex items-center gap-1 cursor-pointer"
                      >
                        <ArrowLeftRight className="w-3 h-3" />
                        <span>R{rowNum === 1 ? 2 : 1}</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-1">
                      <input
                        ref={(el) => {
                          replaceInputRefs.current[logo.id] = el;
                        }}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleReplaceLogo(logo.id, file);
                          e.target.value = '';
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => replaceInputRefs.current[logo.id]?.click()}
                        title="Replace logo image"
                        className="p-1.5 rounded-md border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleActive(logo.id)}
                        title={active ? 'Disable logo' : 'Enable logo'}
                        className={`p-1.5 rounded-md border cursor-pointer ${
                          active
                            ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                            : 'border-slate-200 bg-slate-100 text-slate-400'
                        }`}
                      >
                        {active ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(logo.id)}
                        title="Delete logo"
                        className="p-1.5 rounded-md border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-xs space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-slate-900 text-[#FFED00] shrink-0">
            <Building2 className="h-4 w-4" />
          </div>
          <h2 className="text-sm sm:text-base font-bold text-slate-900">
            Our Clients
          </h2>
        </div>

        <button
          type="button"
          onClick={() =>
            setSettings((prev) => ({
              ...prev,
              ourClientsEnabled: prev.ourClientsEnabled === false,
            }))
          }
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-xs font-bold transition cursor-pointer self-start sm:self-auto ${
            isSectionEnabled
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-slate-100 border-slate-200 text-slate-600'
          }`}
        >
          {isSectionEnabled ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
          <span>{isSectionEnabled ? 'Section Enabled' : 'Section Disabled'}</span>
        </button>
      </div>

      <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <span className="text-xs font-bold text-slate-900">
          Add Client Logos
        </span>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={uploadRow}
            onChange={(e) => setUploadRow(Number(e.target.value) === 2 ? 2 : 1)}
            className="h-9 px-3 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-800"
          >
            <option value={1}>Add to Row 1 (Scrolls Right)</option>
            <option value={2}>Add to Row 2 (Scrolls Left)</option>
          </select>

          <input
            ref={multiUploadRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={handleMultiUpload}
          />

          <button
            type="button"
            disabled={isUploading}
            onClick={() => multiUploadRef.current?.click()}
            className="h-9 px-3.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
          >
            {isUploading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Upload className="w-3.5 h-3.5" />
            )}
            <span>{isUploading ? 'Uploading...' : 'Upload Logos'}</span>
          </button>
        </div>
      </div>

      <div className="space-y-6">
        {renderRowList(1, row1Logos)}
        {renderRowList(2, row2Logos)}
      </div>

      <div className="flex items-center justify-end pt-4 border-t border-slate-200">
        <button
          type="button"
          onClick={() => onPersist(settings)}
          disabled={isSaving || isUploading}
          className="inline-flex items-center gap-2 bg-[#FFED00] hover:bg-[#F2DE00] text-black font-bold text-xs px-4 py-2 rounded-lg border border-black/20 shadow-xs transition active:scale-95 cursor-pointer disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          <span>{isSaving ? 'PUBLISHING...' : 'SAVE & PUBLISH'}</span>
        </button>
      </div>
    </div>
  );
}
