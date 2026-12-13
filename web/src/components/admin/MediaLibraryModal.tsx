'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Modal } from '@/components/ui/Modal';
import { api, resolveImageUrl } from '@/lib/api';
import {
  RiCheckLine,
  RiImageLine,
  RiLoader4Line,
  RiSearchLine,
  RiUploadCloud2Line,
} from 'react-icons/ri';

export interface MediaLibraryItem {
  url: string;
  name: string;
  source: string;
}

interface MediaLibraryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (url: string) => void;
  selectedUrl?: string | null;
  title?: string;
}

export function MediaLibraryModal({
  isOpen,
  onClose,
  onSelect,
  selectedUrl,
  title = 'Media Library',
}: MediaLibraryModalProps) {
  const [items, setItems] = useState<MediaLibraryItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    setIsLoading(true);
    setErrorMsg(null);
    api
      .adminListMedia()
      .then((res) => {
        if (active) setItems(Array.isArray(res) ? res : []);
      })
      .catch((err: any) => {
        if (active) setErrorMsg(err?.message || 'Failed to load media library');
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isOpen]);

  const handleUploadChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    if (!file.type.startsWith('image/')) {
      setErrorMsg('Please select a valid image file.');
      return;
    }

    setIsUploading(true);
    setErrorMsg(null);
    try {
      const res = await api.uploadMedia(file);
      const newItem: MediaLibraryItem = {
        url: res.url,
        name: res.originalName || res.filename || file.name,
        source: 'uploads',
      };
      setItems((prev) => [newItem, ...prev.filter((i) => i.url !== res.url)]);
      onSelect(res.url);
      onClose();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Image upload failed.');
    } finally {
      setIsUploading(false);
    }
  };

  const filteredItems = items.filter((item) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return item.name.toLowerCase().includes(q) || item.url.toLowerCase().includes(q);
  });

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={title}
      subtitle="Select an existing image or upload a new image."
      maxWidth="3xl"
      zIndex="z-[250]"
    >
      <div className="space-y-4">
        {/* Toolbar: Search + Upload */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
          <div className="relative flex-1">
            <RiSearchLine className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search images by name..."
              className="w-full h-9 pl-9 pr-3 text-xs bg-slate-50 text-slate-900 border border-slate-200 rounded-lg focus:outline-none focus:border-[#F4C41C] focus:ring-1 focus:ring-[#F4C41C]"
            />
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleUploadChange}
            className="hidden"
          />
          <button
            type="button"
            disabled={isUploading}
            onClick={() => fileInputRef.current?.click()}
            className="h-9 px-4 bg-[#F4C41C] hover:bg-[#E0B212] text-black text-xs font-bold rounded-lg border border-[#E0B212]/40 flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 shrink-0"
          >
            {isUploading ? (
              <RiLoader4Line className="w-4 h-4 animate-spin" />
            ) : (
              <RiUploadCloud2Line className="w-4 h-4" />
            )}
            <span>{isUploading ? 'Uploading...' : 'Upload New Image'}</span>
          </button>
        </div>

        {errorMsg && (
          <div className="px-3 py-2 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
            {errorMsg}
          </div>
        )}

        {/* Image Grid */}
        {isLoading ? (
          <div className="py-12 flex items-center justify-center text-xs text-slate-500 gap-2">
            <RiLoader4Line className="w-4 h-4 animate-spin text-[#F4C41C]" />
            <span>Loading media library...</span>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="py-12 flex flex-col items-center justify-center text-center border border-dashed border-slate-200 rounded-xl bg-slate-50/60">
            <RiImageLine className="w-8 h-8 text-slate-300 mb-2" />
            <p className="text-xs font-semibold text-slate-700">No images found</p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Upload a new image using the button above.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2.5 sm:gap-3 max-h-[55vh] overflow-y-auto pr-1">
            {filteredItems.map((item) => {
              const isSelected = selectedUrl === item.url;
              return (
                <button
                  key={item.url}
                  type="button"
                  onClick={() => {
                    onSelect(item.url);
                    onClose();
                  }}
                  className={`group relative flex flex-col rounded-xl border p-1.5 text-left transition-all cursor-pointer ${
                    isSelected
                      ? 'border-[#F4C41C] bg-[#F4C41C]/10 ring-2 ring-[#F4C41C]'
                      : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <div className="w-full aspect-square rounded-lg bg-slate-50 overflow-hidden flex items-center justify-center p-1">
                    <img
                      src={resolveImageUrl(item.url)}
                      alt={item.name}
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <span className="mt-1.5 text-[11px] font-medium text-slate-700 truncate w-full px-0.5">
                    {item.name}
                  </span>
                  {isSelected && (
                    <span className="absolute top-2 right-2 w-5 h-5 rounded-full bg-[#F4C41C] text-black flex items-center justify-center shadow-xs">
                      <RiCheckLine className="w-3.5 h-3.5" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </Modal>
  );
}
