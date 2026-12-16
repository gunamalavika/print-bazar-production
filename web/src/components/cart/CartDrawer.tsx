'use client';

import React, { useEffect, useRef, useState, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  RiCloseLine,
  RiCheckLine,
  RiCheckboxCircleLine,
  RiAlertLine,
  RiUploadCloud2Line,
  RiFileTextLine,
  RiArrowRightLine,
  RiShoppingBag3Line,
  RiLoader4Line,
  RiInformationLine,
  RiDeleteBinLine,
  RiShieldCheckLine,
  RiAddLine,
  RiSubtractLine,
  RiPaletteLine,
  RiSparklingFill,
  RiLockLine,
  RiTruckLine,
} from 'react-icons/ri';
import { api, resolveImageUrl } from '@/lib/api';
import { formatCurrency } from '@/lib/utils';
import { Button, Modal } from '@/components/ui';
import {
  CommonDesignBriefForm,
  DesignBriefData,
  validateDesignBrief,
} from '@/components/design/CommonDesignBriefForm';

export interface CartDrawerArtworkSlot {
  slotKey: string;
  label: string;
  minMegapixels?: number;
  isRequired?: boolean;
  isCustomerSupplied?: boolean;
}

export interface CartDrawerArtworkSet {
  setId: string;
  copies: number;
  files: Record<string, CartDrawerArtworkFile>;
}

export interface CartDrawerArtworkConfig {
  status: 'REQUIRED' | 'OPTIONAL' | 'DISABLED';
  artworkUploadMode?: 'FIXED' | 'FLEXIBLE_COPIES';
  artworkSets?: CartDrawerArtworkSet[];
  allowedFormats?: string[];
  maxFileSizeMb?: number;
  minimumMegapixels?: number;
  slots?: CartDrawerArtworkSlot[];
  requireDesignBrief?: boolean;
  showDesignBrief?: boolean;
  requireReferenceImage?: boolean;
  matchedRuleName?: string;
  designServiceRequirement?: 'REQUIRED' | 'OPTIONAL' | 'DISABLED' | string;
  designServiceFee?: number;
  artworkPrice?: number;
}

export interface CartDrawerArtworkFile {
  fileUrl: string;
  originalFileName: string;
  fileSize: number;
  mimeType?: string;
  storageKey?: string;
  slotKey?: string;
  slotLabel?: string;
  uploadedAt?: string;
}

export interface CartDrawerItem {
  cartItemId?: string;
  productId: string;
  productSlug?: string;
  productImage?: string | null;
  productName: string;
  jobName?: string | null;
  sku: string;
  quantity: number;
  unitPrice: number;
  baseProductPrice?: number;
  totalPrice: number;
  subtotal: number;
  taxAmount?: number;
  grandTotal?: number;
  hasDesignService?: boolean;
  designServiceFee?: number;
  artworkFee?: number;
  specificationsSnapshot: Record<string, any>;
  selectedOptionsSummary?: Array<{
    fieldLabel?: string;
    optionLabel?: string;
    value?: string;
    priceAmount?: number;
  }>;
  artworkConfig?: CartDrawerArtworkConfig;
  artworkFile?: CartDrawerArtworkFile | null;
  artworkFiles?: Record<string, CartDrawerArtworkFile>;
  artworkSets?: any[];
  artworkUrl?: string | null;
  artworkStorageKey?: string | null;
  designNotes?: string;
  designBrief?: DesignBriefData | null;
  personalization?: any;
  paymentMode?: 'FULL' | 'SPLIT_50';
  advanceAmount?: number;
  balanceAmount?: number;
  shippingFee?: number;
  courierCharge?: number;
  shippingSnapshot?: any;
  variantLines?: any[];
  quote?: any;
}

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  activeItem?: CartDrawerItem | null;
  onUpdateItem?: (updated: CartDrawerItem) => void;
  onProceedToCheckout?: (item?: CartDrawerItem) => void;
}

export function CartDrawer({
  isOpen,
  onClose,
  activeItem,
  onUpdateItem,
  onProceedToCheckout,
}: CartDrawerProps) {
  const router = useRouter();
  const drawerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [uploadingSlotKey, setUploadingSlotKey] = useState<string | null>(null);
  const [activeUploadSlotKey, setActiveUploadSlotKey] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [customerNotes, setCustomerNotes] = useState(activeItem?.designNotes || '');
  const [isNotesExpanded, setIsNotesExpanded] = useState(false);
  const [briefErrors, setBriefErrors] = useState<Record<string, string>>({});
  const [isBriefModalOpen, setIsBriefModalOpen] = useState(false);
  const [draftBrief, setDraftBrief] = useState<Partial<DesignBriefData>>({});

  // Sync customer notes when activeItem changes
  useEffect(() => {
    if (activeItem?.designNotes) {
      setCustomerNotes(activeItem.designNotes);
    }
  }, [activeItem?.designNotes]);

  // Lock body scroll and handle Escape key
  useEffect(() => {
    if (!isOpen) return;

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (isBriefModalOpen) {
          setIsBriefModalOpen(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, isBriefModalOpen, onClose]);

  // Fallback to locally stored active cart item if activeItem is not directly supplied
  const [storedItem, setStoredItem] = useState<CartDrawerItem | null>(null);

  useEffect(() => {
    if (!activeItem && isOpen) {
      try {
        const raw = sessionStorage.getItem('pb2_active_cart') || localStorage.getItem('pb2_cart');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setStoredItem(parsed[parsed.length - 1]);
          } else if (parsed && typeof parsed === 'object') {
            setStoredItem(parsed);
          }
        }
      } catch (e) {
        console.warn('Storage read warning', e);
      }
    }
  }, [activeItem, isOpen]);

  const item = activeItem || storedItem;
  const specs = item?.specificationsSnapshot || {};
  const qty = Number(item?.quantity) || 1;
  const rawTotalPrice = Number(item?.totalPrice ?? 0);
  const rawSubtotal = Number(item?.subtotal ?? 0);

  const artworkConfig = item?.artworkConfig;
  const artworkStatus = artworkConfig?.status || 'DISABLED';
  const designServiceRequirement = artworkConfig?.designServiceRequirement || 'DISABLED';
  const artworkFee = Number(item?.artworkFee ?? artworkConfig?.artworkPrice ?? 0);

  // Logically determine if customer made a specification choice regarding design service
  const { specDesignChoice, specDesignFieldLabel, specDesignValueLabel } = useMemo(() => {
    // 1. Check selectedOptionsSummary (has user-visible fieldLabel and option label/value)
    const summary = item?.selectedOptionsSummary || [];
    for (const s of summary) {
      const normLbl = String(s.fieldLabel || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      const rawVal = s.optionLabel || s.value || '';
      const strVal = String(rawVal).toLowerCase().trim();
      if (
        normLbl.includes('design') ||
        normLbl.includes('artworkservice') ||
        normLbl.includes('hireservice') ||
        normLbl.includes('designer') ||
        (normLbl.includes('artwork') && (strVal.includes('hire') || strVal.includes('assist') || strVal.includes('upload') || strVal.includes('own')))
      ) {
        if (
          strVal === 'yes' ||
          strVal === 'true' ||
          strVal === 'required' ||
          strVal.includes('hire') ||
          strVal.includes('assist') ||
          strVal.includes('need') ||
          strVal.includes('yes_please')
        ) {
          return {
            specDesignChoice: 'YES' as const,
            specDesignFieldLabel: s.fieldLabel,
            specDesignValueLabel: String(rawVal),
          };
        }
        if (
          strVal === 'no' ||
          strVal === 'false' ||
          strVal === 'none' ||
          strVal.includes('upload') ||
          strVal.includes('own_file') ||
          strVal.includes('self') ||
          strVal.includes('provide_own') ||
          strVal.includes('skip')
        ) {
          return {
            specDesignChoice: 'NO' as const,
            specDesignFieldLabel: s.fieldLabel,
            specDesignValueLabel: String(rawVal),
          };
        }
      }
    }

    // 2. Check specificationsSnapshot
    const snap = item?.specificationsSnapshot || {};
    for (const [k, v] of Object.entries(snap)) {
      if (v === undefined || v === null) continue;
      const normK = k.toLowerCase().replace(/[^a-z0-9]/g, '');
      const strV = String(v).toLowerCase().trim();
      if (
        normK.includes('design') ||
        normK.includes('artworkservice') ||
        normK.includes('hireservice') ||
        normK.includes('designer') ||
        (normK.includes('artwork') && (strV.includes('hire') || strV.includes('assist') || strV.includes('upload') || strV.includes('own')))
      ) {
        if (
          strV === 'yes' ||
          strV === 'true' ||
          strV === 'required' ||
          strV.includes('hire') ||
          strV.includes('assist') ||
          strV.includes('need') ||
          strV.includes('yes_please')
        ) {
          return {
            specDesignChoice: 'YES' as const,
            specDesignFieldLabel: k,
            specDesignValueLabel: String(v),
          };
        }
        if (
          strV === 'no' ||
          strV === 'false' ||
          strV === 'none' ||
          strV.includes('upload') ||
          strV.includes('own_file') ||
          strV.includes('self') ||
          strV.includes('provide_own') ||
          strV.includes('skip')
        ) {
          return {
            specDesignChoice: 'NO' as const,
            specDesignFieldLabel: k,
            specDesignValueLabel: String(v),
          };
        }
      }
    }

    return {
      specDesignChoice: 'NONE' as const,
      specDesignFieldLabel: null,
      specDesignValueLabel: null,
    };
  }, [item?.specificationsSnapshot, item?.selectedOptionsSummary]);

  const rawDesignFeeUnit = Number(item?.designServiceFee ?? artworkConfig?.designServiceFee ?? 0);
  const designFeeUnit =
    rawDesignFeeUnit > 0
      ? rawDesignFeeUnit
      : specDesignChoice === 'YES' || item?.hasDesignService || designServiceRequirement === 'REQUIRED'
      ? 150
      : 0;

  // Logical calculation: Is "Upload My Own Files" disabled?
  // 1. Customer selected "YES" to design service in specifications
  // 2. OR product/rule configuration mandates design service (designServiceRequirement === 'REQUIRED')
  const { isUploadDisabled, uploadDisabledReason } = useMemo(() => {
    if (specDesignChoice === 'YES') {
      return {
        isUploadDisabled: true,
        uploadDisabledReason: `Locked by specifications: "${specDesignFieldLabel || 'Design required'}: ${specDesignValueLabel || 'yes'}" was selected`,
      };
    }
    if (designServiceRequirement === 'REQUIRED') {
      return {
        isUploadDisabled: true,
        uploadDisabledReason: 'Design assistance is required for this product configuration',
      };
    }
    return {
      isUploadDisabled: false,
      uploadDisabledReason: null,
    };
  }, [specDesignChoice, specDesignFieldLabel, specDesignValueLabel, designServiceRequirement]);

  // Logical calculation: Is "Hire Design Assistance" disabled?
  // 1. Customer selected "NO" to design service in specifications
  // 2. OR product/rule configuration disabled design service (designServiceRequirement === 'DISABLED')
  // 3. OR no design service fee configured (designFeeUnit <= 0)
  const { isHireDesignerDisabled, hireDesignerDisabledReason } = useMemo(() => {
    if (specDesignChoice === 'NO') {
      return {
        isHireDesignerDisabled: true,
        hireDesignerDisabledReason: `Locked by specifications: "${specDesignFieldLabel || 'Design required'}: ${specDesignValueLabel || 'no'}" was selected`,
      };
    }
    if (designServiceRequirement === 'DISABLED' && specDesignChoice !== 'YES') {
      return {
        isHireDesignerDisabled: true,
        hireDesignerDisabledReason: 'Design assistance is disabled by product configuration',
      };
    }
    if (designFeeUnit <= 0 && specDesignChoice !== 'YES') {
      return {
        isHireDesignerDisabled: true,
        hireDesignerDisabledReason: 'No design assistance fee configured for this item',
      };
    }
    return {
      isHireDesignerDisabled: false,
      hireDesignerDisabledReason: null,
    };
  }, [specDesignChoice, specDesignFieldLabel, specDesignValueLabel, designServiceRequirement, designFeeUnit]);

  // Derive initial wantsDesignService:
  const detectedDesignInItem = useMemo(() => {
    if (specDesignChoice === 'YES') return true;
    if (specDesignChoice === 'NO') return false;
    if (designServiceRequirement === 'REQUIRED') return true;
    if (designServiceRequirement === 'DISABLED') return false;
    if (item?.hasDesignService !== undefined) return Boolean(item.hasDesignService);
    return false;
  }, [specDesignChoice, designServiceRequirement, item?.hasDesignService]);

  const [manualWantsDesignService, setManualWantsDesignService] = useState<boolean>(detectedDesignInItem);
  const setWantsDesignService = setManualWantsDesignService;
  const wantsDesignService =
    artworkConfig?.requireDesignBrief !== undefined
      ? Boolean(artworkConfig.requireDesignBrief)
      : specDesignChoice === 'YES' || designServiceRequirement === 'REQUIRED'
      ? true
      : specDesignChoice === 'NO' || designServiceRequirement === 'DISABLED' || isHireDesignerDisabled
      ? false
      : manualWantsDesignService;

  const activeDesignFee = wantsDesignService ? designFeeUnit : 0;

  // Clean production base subtotal (clean of design fee and artwork fee)
  const baseSubtotal = useMemo(() => {
    if (rawTotalPrice > 0) return rawTotalPrice;
    if (item?.hasDesignService && rawSubtotal > designFeeUnit) {
      return Math.round((rawSubtotal - designFeeUnit - artworkFee) * 100) / 100;
    }
    if (rawSubtotal > 0) return rawSubtotal;
    const uP = Number(item?.unitPrice) || 0;
    if (uP > 0 && qty > 0) return Math.round(uP * qty * 100) / 100;
    return 0;
  }, [rawTotalPrice, rawSubtotal, item?.hasDesignService, designFeeUnit, artworkFee, item?.unitPrice, qty]);

  const unitPrice =
    item?.unitPrice !== undefined && item?.unitPrice !== null && Number(item.unitPrice) > 0
      ? Number(item.unitPrice)
      : qty > 0 && baseSubtotal > 0
      ? Math.round((baseSubtotal / qty) * 10000) / 10000
      : 0;

  const subtotal = Math.round((baseSubtotal + activeDesignFee + artworkFee) * 100) / 100;
  const shippingTotal = Number(item?.shippingFee ?? (item?.shippingSnapshot?.finalShippingAmount ?? (item?.courierCharge ?? 0))) || 0;
  // GST (18%) calculated including the courier price
  const taxableAmount = Math.round((subtotal + shippingTotal) * 100) / 100;
  const tax = Math.round(taxableAmount * 0.18 * 100) / 100;
  const grandTotal = Math.round((taxableAmount + tax) * 100) / 100;

  const handleToggleDesignService = (selected: boolean) => {
    // Guard against toggling to disabled states
    if (!selected && isUploadDisabled) return;
    if (selected && isHireDesignerDisabled) return;

    setWantsDesignService(selected);
    if (!item) return;

    const newDesignFee = selected ? designFeeUnit : 0;
    const newSubtotal = Math.round((baseSubtotal + newDesignFee + artworkFee) * 100) / 100;
    const newTaxable = Math.round((newSubtotal + shippingTotal) * 100) / 100;
    const newTax = Math.round(newTaxable * 0.18 * 100) / 100;
    const newGrandTotal = Math.round((newTaxable + newTax) * 100) / 100;

    const updatedItem: CartDrawerItem = {
      ...item,
      hasDesignService: selected,
      totalPrice: baseSubtotal,
      designServiceFee: designFeeUnit,
      subtotal: newSubtotal,
      shippingFee: shippingTotal,
      taxAmount: newTax,
      grandTotal: newGrandTotal,
    };

    if (onUpdateItem) {
      onUpdateItem(updatedItem);
    }
    updateCartStorage(updatedItem);
  };

  // Circular parent-child synchronization useEffect removed to prevent Maximum update depth exceeded.
  // Item updates are emitted only from explicit user interactions.

  const maxFileSizeMb = Number(artworkConfig?.maxFileSizeMb) || 50;
  const allowedFormats =
    artworkConfig?.allowedFormats && artworkConfig.allowedFormats.length > 0
      ? artworkConfig.allowedFormats
      : ['PDF', 'AI', 'PSD', 'EPS', 'TIFF', 'PNG', 'JPG', 'ZIP'];
  const acceptPattern = allowedFormats
    .map((fmt) => (fmt.startsWith('.') ? fmt.toLowerCase() : `.${fmt.toLowerCase()}`))
    .join(',');
  const formatsDisplayText = allowedFormats.join(', ');

  // Deterministically resolve slots: if 1 slot -> 1 slot, if 2 slots -> 2 slots
  const effectiveSlots: CartDrawerArtworkSlot[] = useMemo(() => {
    if (artworkConfig?.slots && artworkConfig.slots.length > 0) {
      return artworkConfig.slots;
    }
    if (artworkStatus !== 'DISABLED') {
      return [
        {
          slotKey: 'slot_1_front_side',
          label: 'Front Side',
          isRequired: artworkStatus === 'REQUIRED',
        },
      ];
    }
    return [];
  }, [artworkConfig?.slots, artworkStatus]);

  // Map of uploaded files per slotKey with fallback to legacy artworkFile
  const slotFilesMap: Record<string, CartDrawerArtworkFile> = useMemo(() => {
    const map: Record<string, CartDrawerArtworkFile> = { ...(item?.artworkFiles || {}) };
    if (item?.artworkFile && Object.keys(map).length === 0 && effectiveSlots.length > 0) {
      map[effectiveSlots[0].slotKey] = item.artworkFile;
    }
    return map;
  }, [item?.artworkFiles, item?.artworkFile, effectiveSlots]);

  const uploadedCount = useMemo(() => {
    return effectiveSlots.filter((slot) => Boolean(slotFilesMap[slot.slotKey]?.fileUrl)).length;
  }, [effectiveSlots, slotFilesMap]);

  const isFlexibleCopiesMode =
    artworkConfig?.artworkUploadMode === 'FLEXIBLE_COPIES' && artworkStatus !== 'DISABLED';

  const artworkSets: CartDrawerArtworkSet[] = useMemo(() => {
    if (!isFlexibleCopiesMode) return [];
    if (Array.isArray(artworkConfig?.artworkSets) && artworkConfig.artworkSets.length > 0) {
      return artworkConfig.artworkSets;
    }
    return [
      {
        setId: 'set-1',
        copies: qty,
        files: {},
      },
    ];
  }, [isFlexibleCopiesMode, artworkConfig?.artworkSets, qty]);

  const totalAllocatedCopies = useMemo(() => {
    return artworkSets.reduce((sum, s) => sum + (Number(s.copies) || 0), 0);
  }, [artworkSets]);

  const remainingCopies = Math.max(0, qty - totalAllocatedCopies);

  const persistArtworkSets = (nextSets: CartDrawerArtworkSet[]) => {
    if (!item) return;
    const flattenedFiles: Record<string, CartDrawerArtworkFile> = {};
    let firstFile: CartDrawerArtworkFile | null = null;
    nextSets.forEach((set, idx) => {
      Object.entries(set.files || {}).forEach(([sKey, fileObj]) => {
        const flatKey = `set_${idx + 1}_${sKey}`;
        const enriched: CartDrawerArtworkFile = {
          ...fileObj,
          slotLabel: `${fileObj.slotLabel || 'Artwork'} (Artwork ${idx + 1} — ${set.copies} ${set.copies === 1 ? 'copy' : 'copies'})`,
        };
        flattenedFiles[flatKey] = enriched;
        if (!firstFile) firstFile = enriched;
      });
    });

    const updatedItem: CartDrawerItem = {
      ...item,
      artworkFiles: flattenedFiles,
      artworkFile: firstFile,
      artworkUrl: (firstFile as CartDrawerArtworkFile | null)?.fileUrl || (item as any).artworkUrl,
      artworkStorageKey: (firstFile as CartDrawerArtworkFile | null)?.storageKey || (item as any).artworkStorageKey,
      artworkConfig: {
        ...(item.artworkConfig || { status: artworkStatus }),
        artworkSets: nextSets,
      },
    };
    if (onUpdateItem) onUpdateItem(updatedItem);
    updateCartStorage(updatedItem);
  };

  const handleSetCopiesChange = (setId: string, nextCopies: number) => {
    const clamped = Math.max(1, Math.min(qty, nextCopies));
    const nextSets = artworkSets.map((s) =>
      s.setId === setId ? { ...s, copies: clamped } : s
    );
    persistArtworkSets(nextSets);
  };

  const handleAddArtworkSet = () => {
    if (qty <= 1 || artworkSets.length >= qty) return;
    if (remainingCopies > 0) {
      const nextSets: CartDrawerArtworkSet[] = [
        ...artworkSets,
        {
          setId: `set-${Date.now().toString(36)}`,
          copies: remainingCopies,
          files: {},
        },
      ];
      persistArtworkSets(nextSets);
      return;
    }
    const donorIdx = artworkSets.findIndex((s) => s.copies > 1);
    if (donorIdx === -1) return;
    const nextSets: CartDrawerArtworkSet[] = artworkSets.map((s, idx) =>
      idx === donorIdx ? { ...s, copies: s.copies - 1 } : s
    );
    nextSets.push({
      setId: `set-${Date.now().toString(36)}`,
      copies: 1,
      files: {},
    });
    persistArtworkSets(nextSets);
  };

  const handleRemoveArtworkSet = (setId: string) => {
    if (artworkSets.length <= 1) return;
    const target = artworkSets.find((s) => s.setId === setId);
    const hasFiles = target && Object.keys(target.files || {}).length > 0;
    if (hasFiles && !confirm('Remove this artwork set and its uploaded files?')) {
      return;
    }
    persistArtworkSets(artworkSets.filter((s) => s.setId !== setId));
  };

  const allRequiredUploaded = useMemo(() => {
    if (isFlexibleCopiesMode) {
      if (artworkStatus !== 'REQUIRED') return true;
      if (totalAllocatedCopies !== qty) return false;
      const requiredSlots = effectiveSlots.filter((s) => s.isRequired);
      return artworkSets.every((set) => {
        if (requiredSlots.length === 0) {
          return Object.values(set.files || {}).some((f) => Boolean(f?.fileUrl));
        }
        return requiredSlots.every((s) => Boolean(set.files?.[s.slotKey]?.fileUrl));
      });
    }
    const requiredSlots = effectiveSlots.filter((s) => s.isRequired);
    if (requiredSlots.length === 0) {
      return uploadedCount > 0;
    }
    return requiredSlots.every((s) => Boolean(slotFilesMap[s.slotKey]?.fileUrl));
  }, [isFlexibleCopiesMode, artworkStatus, totalAllocatedCopies, qty, artworkSets, effectiveSlots, slotFilesMap, uploadedCount]);

  // Strict condition to decide if the Artwork & Design section should be rendered at all:
  const hasArtworkOrDesignSection = useMemo(() => {
    if (artworkStatus === 'DISABLED' && designServiceRequirement === 'DISABLED') {
      return false;
    }
    if (specDesignChoice === 'YES' || specDesignChoice === 'NO') return true;
    if (item?.hasDesignService || designServiceRequirement === 'REQUIRED') return true;
    if (artworkStatus === 'REQUIRED') return true;
    if (
      artworkStatus === 'OPTIONAL' &&
      (effectiveSlots.length > 0 || item?.artworkFile?.fileUrl || Object.keys(slotFilesMap).length > 0)
    ) {
      return true;
    }
    return false;
  }, [
    artworkStatus,
    designServiceRequirement,
    specDesignChoice,
    item?.hasDesignService,
    effectiveSlots.length,
    item?.artworkFile?.fileUrl,
    slotFilesMap,
  ]);

  const isArtworkRequired = useMemo(() => {
    if (artworkStatus === 'DISABLED' && designServiceRequirement === 'DISABLED') {
      return false;
    }
    // If customer selected "Hire Design Assistance", no upload is required
    if (wantsDesignService && activeDesignFee > 0) {
      return false;
    }
    if (wantsDesignService) {
      return false;
    }
    // If artwork status is REQUIRED or any slots are marked required
    if (artworkStatus === 'REQUIRED') {
      return true;
    }
    if (effectiveSlots.some((s) => s.isRequired)) {
      return true;
    }
    return false;
  }, [artworkStatus, designServiceRequirement, wantsDesignService, activeDesignFee, effectiveSlots]);

  const flexibleValidationMessage = useMemo(() => {
    if (!isFlexibleCopiesMode || !isArtworkRequired) return null;
    if (totalAllocatedCopies !== qty) {
      return remainingCopies > 0
        ? `Please assign the remaining ${remainingCopies} ${remainingCopies === 1 ? 'copy' : 'copies'}.`
        : 'Total assigned copies cannot exceed the ordered quantity.';
    }
    const requiredSlots = effectiveSlots.filter((s) => s.isRequired);
    const missingIdx = artworkSets.findIndex((set) => {
      if (requiredSlots.length === 0) {
        return !Object.values(set.files || {}).some((f) => Boolean(f?.fileUrl));
      }
      return !requiredSlots.every((s) => Boolean(set.files?.[s.slotKey]?.fileUrl));
    });
    if (missingIdx >= 0) {
      return `Please upload artwork for Artwork ${missingIdx + 1}.`;
    }
    return null;
  }, [isFlexibleCopiesMode, isArtworkRequired, totalAllocatedCopies, qty, remainingCopies, effectiveSlots, artworkSets]);

  const isArtworkMissing = useMemo(() => {
    if (!item) return false;
    if (!isArtworkRequired) return false;
    if (isFlexibleCopiesMode) {
      return !allRequiredUploaded;
    }

    if (effectiveSlots.length > 0) {
      const requiredSlots = effectiveSlots.filter((s) => s.isRequired);
      if (requiredSlots.length > 0) {
        return !requiredSlots.every((s) => Boolean(slotFilesMap[s.slotKey]?.fileUrl));
      }
      return uploadedCount === 0;
    }

    return !item.artworkFile?.fileUrl && Object.keys(slotFilesMap).length === 0;
  }, [item, isArtworkRequired, effectiveSlots, slotFilesMap, uploadedCount]);

  // Trigger file selection for a specific upload slot
  const triggerUploadForSlot = (slotKey: string) => {
    setActiveUploadSlotKey(slotKey);
    setUploadError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
      fileInputRef.current.click();
    }
  };

  // File Upload Handler (Per-Slot)
  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const targetSlotKey = activeUploadSlotKey || effectiveSlots[0]?.slotKey;
    if (!file || !item || !targetSlotKey) return;

    // Validate size and extensions dynamically from artworkConfig
    const validExtensions = allowedFormats.map((f) =>
      f.startsWith('.') ? f.toLowerCase() : `.${f.toLowerCase()}`
    );
    if (validExtensions.includes('.jpg') && !validExtensions.includes('.jpeg')) {
      validExtensions.push('.jpeg');
    }

    const hasValidExt = validExtensions.some((ext) => file.name.toLowerCase().endsWith(ext));
    if (!hasValidExt) {
      setUploadError(`Please select a valid print-ready file (${formatsDisplayText})`);
      return;
    }

    const maxBytes = maxFileSizeMb * 1024 * 1024;
    if (file.size > maxBytes) {
      setUploadError(`Artwork exceeds the maximum allowable size of ${maxFileSizeMb} MB.`);
      return;
    }

    setUploadingSlotKey(targetSlotKey);
    setUploadError(null);

    try {
      const res = await api.uploadArtwork(file, item.productId);
      const isSetUpload = isFlexibleCopiesMode && targetSlotKey.includes('::');
      const [setIdPart, realSlotKey] = isSetUpload
        ? targetSlotKey.split('::')
        : ['', targetSlotKey];
      const targetSlot = effectiveSlots.find((s) => s.slotKey === (realSlotKey || targetSlotKey));

      const newArtworkFile: CartDrawerArtworkFile = {
        fileUrl: res.fileUrl,
        originalFileName: file.name,
        fileSize: file.size,
        mimeType: file.type,
        storageKey: res.storageKey,
        slotKey: realSlotKey || targetSlotKey,
        slotLabel: targetSlot?.label || 'Artwork File',
        uploadedAt: new Date().toISOString(),
      };

      if (isSetUpload) {
        const nextSets = artworkSets.map((s) =>
          s.setId === setIdPart
            ? { ...s, files: { ...(s.files || {}), [realSlotKey]: newArtworkFile } }
            : s
        );
        persistArtworkSets(nextSets);
      } else {
        const updatedArtworkFiles: Record<string, CartDrawerArtworkFile> = {
          ...slotFilesMap,
          [targetSlotKey]: newArtworkFile,
        };

        // Keep primary artworkFile synchronized for backward compatibility
        const primaryFile = updatedArtworkFiles[effectiveSlots[0]?.slotKey] || newArtworkFile;

        const updatedItem: CartDrawerItem = {
          ...item,
          artworkFiles: updatedArtworkFiles,
          artworkFile: primaryFile,
          artworkUrl: primaryFile?.fileUrl || (item as any).artworkUrl,
          artworkStorageKey: primaryFile?.storageKey || (item as any).artworkStorageKey,
        };

        if (onUpdateItem) {
          onUpdateItem(updatedItem);
        }

        // Update storage
        updateCartStorage(updatedItem);
      }
    } catch (err: any) {
      setUploadError(err?.message || 'Failed to upload artwork. Please try again.');
    } finally {
      setUploadingSlotKey(null);
      setActiveUploadSlotKey(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleRemoveSlotArtwork = (slotKey: string) => {
    if (!item) return;
    const updatedArtworkFiles: Record<string, CartDrawerArtworkFile> = {
      ...slotFilesMap,
    };
    delete updatedArtworkFiles[slotKey];

    const remainingFiles = Object.values(updatedArtworkFiles);
    const primaryFile = remainingFiles.length > 0 ? remainingFiles[0] : null;

    const updatedItem: CartDrawerItem = {
      ...item,
      artworkFiles: updatedArtworkFiles,
      artworkFile: primaryFile,
      artworkUrl: primaryFile?.fileUrl || null,
      artworkStorageKey: primaryFile?.storageKey || null,
    };

    if (onUpdateItem) {
      onUpdateItem(updatedItem);
    }
    updateCartStorage(updatedItem);
  };

  const handleNotesBlur = () => {
    if (!item) return;
    const updatedItem: CartDrawerItem = {
      ...item,
      designNotes: customerNotes,
    };
    if (onUpdateItem) {
      onUpdateItem(updatedItem);
    }
    updateCartStorage(updatedItem);
  };

  const updateCartStorage = (updatedItem: CartDrawerItem) => {
    try {
      const raw = localStorage.getItem('pb2_cart');
      let cart = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(cart)) cart = [];

      // Update or replace existing item matching cartItemId first, then sku/productId
      const idx = cart.findIndex((it: any) =>
        updatedItem.cartItemId
          ? it.cartItemId === updatedItem.cartItemId
          : it.sku === updatedItem.sku || it.productId === updatedItem.productId
      );
      if (idx >= 0) {
        cart[idx] = updatedItem;
      } else {
        cart.push(updatedItem);
      }
      localStorage.setItem('pb2_cart', JSON.stringify(cart));
      sessionStorage.setItem('pb2_active_cart', JSON.stringify(updatedItem));
      window.dispatchEvent(new Event('cart-updated'));
    } catch (e) {
      console.warn('Storage sync warning', e);
    }
  };

  const isBriefSaved = useMemo(
    () => validateDesignBrief(item?.designBrief).isValid,
    [item?.designBrief],
  );

  const openBriefModal = (showValidation = false) => {
    const existing = item?.designBrief || {};
    setDraftBrief(existing);
    if (showValidation) {
      setBriefErrors(validateDesignBrief(existing).errors);
    } else {
      setBriefErrors({});
    }
    setIsBriefModalOpen(true);
  };

  const handleSaveBriefDetails = () => {
    if (!item) return;
    const { isValid, errors } = validateDesignBrief(draftBrief);
    if (!isValid) {
      setBriefErrors(errors);
      setTimeout(() => {
        const firstErr = document.querySelector('[data-brief-error="true"]');
        firstErr?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 50);
      return;
    }

    const updatedItem: CartDrawerItem = {
      ...item,
      designBrief: draftBrief as DesignBriefData,
    };
    setBriefErrors({});
    if (onUpdateItem) onUpdateItem(updatedItem);
    updateCartStorage(updatedItem);
    setIsBriefModalOpen(false);
  };

  const handleCheckoutClick = () => {
    if (!item) return;

    if (wantsDesignService && !isBriefSaved) {
      openBriefModal(true);
      return;
    }

    if (isArtworkMissing) {
      setUploadError('Please upload all required artwork files before proceeding to checkout.');
      return;
    }

    // Always ensure latest item is stored in both sessionStorage and localStorage
    updateCartStorage(item);

    if (onProceedToCheckout) {
      onProceedToCheckout(item);
    } else {
      sessionStorage.setItem('pb2_active_cart', JSON.stringify(item));
      router.push('/checkout');
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[100] flex justify-end">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-xs transition-opacity animate-in fade-in duration-200"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Drawer Panel */}
      <div
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="drawer-title"
        className="relative w-full max-w-lg bg-white h-full shadow-2xl z-10 flex flex-col justify-between overflow-hidden animate-in slide-in-from-right duration-300"
      >
        {/* ======================================================== */}
        {/* A. DRAWER HEADER                                         */}
        {/* ======================================================== */}
        <div className="px-5 py-4 border-b border-slate-200 bg-white flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center flex-shrink-0">
              <RiCheckboxCircleLine className="w-4 h-4" />
            </div>
            <h2 id="drawer-title" className="text-base font-bold text-slate-900 leading-tight">
              Added to Cart
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
            aria-label="Close drawer"
          >
            <RiCloseLine className="w-5 h-5" />
          </button>
        </div>

        {/* ======================================================== */}
        {/* SCROLLABLE BODY                                          */}
        {/* ======================================================== */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {item ? (
            <>
              {/* ======================================================== */}
              {/* B. PRODUCT SUMMARY                                       */}
              {/* ======================================================== */}
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  {item.productImage && (
                    <div className="w-12 h-12 rounded-lg border border-slate-200 bg-slate-50 overflow-hidden shrink-0 flex items-center justify-center p-1">
                      <img
                        src={resolveImageUrl(item.productImage)}
                        alt={item.productName}
                        className="w-full h-full object-contain"
                      />
                    </div>
                  )}
                  <h3 className="text-sm font-bold text-slate-900 leading-snug">
                    {item.productName}
                  </h3>
                </div>

                {/* Specifications Rows */}
                <div className="divide-y divide-slate-100 border-t border-b border-slate-100 text-[13px]">
                  {item.selectedOptionsSummary && item.selectedOptionsSummary.length > 0 ? (
                    item.selectedOptionsSummary.map((opt, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between gap-3 py-1.5"
                      >
                        <span className="text-slate-500">
                          {opt.fieldLabel || 'Option'}:
                        </span>
                        <span className="font-semibold text-slate-900 text-right truncate max-w-[60%]">
                          {opt.optionLabel || opt.value}
                        </span>
                      </div>
                    ))
                  ) : (
                    <>
                      {specs.boxStyle && (
                        <div className="flex items-center justify-between py-1 border-b border-slate-200/60">
                          <span className="text-slate-500 font-medium">Box Style:</span>
                          <span className="font-semibold text-slate-900">{specs.boxStyle}</span>
                        </div>
                      )}
                      {specs.dimensions && (
                        <div className="flex items-center justify-between py-1 border-b border-slate-200/60">
                          <span className="text-slate-500 font-medium">Dimensions:</span>
                          <span className="font-mono font-semibold text-slate-900">{specs.dimensions}</span>
                        </div>
                      )}
                      {specs.boardThickness && (
                        <div className="flex items-center justify-between py-1 border-b border-slate-200/60">
                          <span className="text-slate-500 font-medium">Board Thickness:</span>
                          <span className="font-semibold text-slate-900">{specs.boardThickness}</span>
                        </div>
                      )}
                      {specs.outerWrap && (
                        <div className="flex items-center justify-between py-1 border-b border-slate-200/60">
                          <span className="text-slate-500 font-medium">Outer Wrap:</span>
                          <span className="font-semibold text-slate-900">{specs.outerWrap}</span>
                        </div>
                      )}
                      {specs.finishing && (
                        <div className="flex items-center justify-between py-1 border-b border-slate-200/60">
                          <span className="text-slate-500 font-medium">Finishing:</span>
                          <span className="font-semibold text-slate-900">{specs.finishing}</span>
                        </div>
                      )}
                    </>
                  )}

                  {(!item.selectedOptionsSummary || !item.selectedOptionsSummary.some((s) => s.fieldLabel?.toLowerCase().includes('quantity'))) && (
                    <div className="flex items-center justify-between pt-1">
                      <span className="text-slate-500 font-medium">Quantity:</span>
                      <span className="font-mono font-bold text-slate-950">
                        {qty.toLocaleString()} units
                      </span>
                    </div>
                  )}

                  {/* Multi-Variant Allocation Breakdown */}
                  {Array.isArray(item.variantLines) && item.variantLines.length > 0 && (
                    <div className="pt-2.5 border-t border-slate-200/80 space-y-1.5">
                      <div className="text-[10px] font-mono font-bold uppercase text-amber-900 flex justify-between">
                        <span>Variant Breakdown ({item.variantLines.length} combinations)</span>
                        <span>{item.quantity} total units</span>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {item.variantLines.map((vl: any, idx: number) => {
                          const comboText = Object.values(vl.combination || {}).join(' / ');
                          return (
                            <span
                              key={idx}
                              className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300"
                            >
                              {vl.quantity}× {comboText.toUpperCase()}
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* ======================================================== */}
              {/* C. ARTWORK UPLOAD & DESIGN MATRIX                        */}
              {/* ======================================================== */}
              {!hasArtworkOrDesignSection ? null : (
                <div className="space-y-3 pt-4 border-t border-slate-100">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="text-[13px] font-bold text-slate-900">
                      Artwork
                    </h4>
                    {wantsDesignService && activeDesignFee > 0 && (
                      <span className="text-[13px] font-semibold text-slate-800">
                        Design Assistance — {formatCurrency(activeDesignFee)}
                      </span>
                    )}
                  </div>

                  {/* Design Service Toggle only when not already chosen on product page */}
                  {specDesignChoice === 'NONE' &&
                    designServiceRequirement !== 'DISABLED' &&
                    designFeeUnit > 0 && (
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => handleToggleDesignService(false)}
                          disabled={isUploadDisabled}
                          className={`p-2.5 rounded-lg border text-left text-[13px] transition cursor-pointer ${
                            !wantsDesignService
                              ? 'border-[#F4C41C] bg-[#FFF9E0] font-semibold text-slate-900'
                              : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                          }`}
                        >
                          Upload My Own Files
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleDesignService(true)}
                          disabled={isHireDesignerDisabled}
                          className={`p-2.5 rounded-lg border text-left text-[13px] transition cursor-pointer ${
                            wantsDesignService
                              ? 'border-[#F4C41C] bg-[#FFF9E0] font-semibold text-slate-900'
                              : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                          }`}
                        >
                          Design Assistance (+{formatCurrency(designFeeUnit)})
                        </button>
                      </div>
                    )}

                  {wantsDesignService ? (
                    <div className="space-y-2">
                      <label className="block text-[13px] font-bold text-slate-900">
                        Design Brief <span className="text-rose-500">*</span>
                      </label>

                      {isBriefSaved ? (
                        <div className="w-full px-3.5 py-2.5 rounded-[8px] border-[1.5px] border-[#F4C41C] bg-[#FFF9E0] flex items-center justify-between gap-2">
                          <span className="text-[13px] font-semibold text-slate-900">
                            Design details saved ✓
                          </span>
                          <button
                            type="button"
                            onClick={() => openBriefModal(false)}
                            className="text-[13px] font-semibold text-slate-900 underline hover:text-black cursor-pointer shrink-0"
                          >
                            Edit Details
                          </button>
                        </div>
                      ) : (
                        <div className="space-y-1.5">
                          <button
                            type="button"
                            onClick={() => openBriefModal(false)}
                            className="w-full h-11 rounded-[8px] border-[1.5px] border-[#F4C41C] bg-[#FFF9E0] hover:bg-[#F4C41C]/25 text-slate-900 text-[13px] font-semibold transition-colors cursor-pointer"
                          >
                            Fill Design Details
                          </button>
                          <p className="text-[12px] text-slate-500">
                            Please complete your design brief to continue.
                          </p>
                        </div>
                      )}
                    </div>
                  ) : (
                    <>
                      {/* Format & Size Specs (only when customer supplies artwork) */}
                      <div className="text-[12px] text-slate-500">
                        Formats: {formatsDisplayText} · Max {maxFileSizeMb} MB
                      </div>

                      {/* Configured Upload Slots (Flexible Copies vs Fixed Slots) */}
                      {isFlexibleCopiesMode ? (
                        <div className="space-y-3">
                          <div>
                            <h5 className="text-[13px] font-bold text-slate-900">
                              Upload Your Artwork
                            </h5>
                            <p className="text-[12px] text-slate-500">
                              Use the same artwork for all copies or add different artworks.
                            </p>
                          </div>
                          {artworkSets.map((set, setIdx) => (
                            <div
                              key={set.setId}
                              className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/60 space-y-2.5"
                            >
                              <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200/70">
                                <span className="text-xs font-bold text-slate-900">
                                  Artwork {setIdx + 1}
                                </span>
                                <div className="flex items-center gap-2">
                                  <span className="text-[11px] text-slate-500">Print this artwork:</span>
                                  <div className="inline-flex items-center border border-slate-300 rounded-md overflow-hidden bg-white">
                                    <button
                                      type="button"
                                      disabled={set.copies <= 1}
                                      onClick={() => handleSetCopiesChange(set.setId, set.copies - 1)}
                                      className="w-7 h-7 flex items-center justify-center text-xs font-bold text-slate-700 hover:bg-[#FFF9E0] disabled:opacity-40 cursor-pointer border-r border-slate-200"
                                    >
                                      −
                                    </button>
                                    <input
                                      type="text"
                                      inputMode="numeric"
                                      value={set.copies}
                                      onChange={(e) => {
                                        const val = parseInt(e.target.value.replace(/[^0-9]/g, ''), 10);
                                        if (Number.isFinite(val)) {
                                          handleSetCopiesChange(set.setId, val);
                                        }
                                      }}
                                      className="w-10 h-7 text-center text-xs font-bold text-slate-900 focus:outline-none bg-white"
                                    />
                                    <button
                                      type="button"
                                      disabled={totalAllocatedCopies >= qty}
                                      onClick={() => handleSetCopiesChange(set.setId, set.copies + 1)}
                                      className="w-7 h-7 flex items-center justify-center text-xs font-bold text-slate-700 hover:bg-[#FFF9E0] disabled:opacity-40 cursor-pointer border-l border-slate-200"
                                    >
                                      +
                                    </button>
                                  </div>
                                  <span className="text-[11px] text-slate-500">
                                    {set.copies === 1 ? 'copy' : 'copies'}
                                  </span>
                                  {artworkSets.length > 1 && (
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveArtworkSet(set.setId)}
                                      className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                                      title="Remove Artwork"
                                    >
                                      <RiDeleteBinLine className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              </div>

                              <div className="space-y-2">
                                {effectiveSlots.map((slot, sIdx) => {
                                  const file = set.files?.[slot.slotKey];
                                  const hasFile = Boolean(file?.fileUrl);
                                  const compositeKey = `${set.setId}::${slot.slotKey}`;
                                  const isThisSlotUploading = uploadingSlotKey === compositeKey;
                                  return (
                                    <div
                                      key={compositeKey}
                                      className={`p-2.5 rounded-lg border flex items-center justify-between gap-2 ${
                                        hasFile
                                          ? 'bg-emerald-50/40 border-emerald-200'
                                          : 'bg-white border-slate-200'
                                      }`}
                                    >
                                      <div className="min-w-0">
                                        <span className="text-xs font-semibold text-slate-900 block truncate">
                                          {sIdx + 1}. {slot.label}
                                        </span>
                                        {hasFile && (
                                          <span className="text-[11px] text-emerald-700 block truncate">
                                            {file.originalFileName}
                                          </span>
                                        )}
                                      </div>
                                      <div className="flex items-center gap-1.5 shrink-0">
                                        {hasFile && (
                                          <button
                                            type="button"
                                            onClick={() => {
                                              const nextSets = artworkSets.map((s) => {
                                                if (s.setId !== set.setId) return s;
                                                const nextFiles = { ...(s.files || {}) };
                                                delete nextFiles[slot.slotKey];
                                                return { ...s, files: nextFiles };
                                              });
                                              persistArtworkSets(nextSets);
                                            }}
                                            className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                                            title="Remove file"
                                          >
                                            <RiDeleteBinLine className="w-3.5 h-3.5" />
                                          </button>
                                        )}
                                        <button
                                          type="button"
                                          onClick={() => triggerUploadForSlot(compositeKey)}
                                          disabled={Boolean(uploadingSlotKey)}
                                          className="h-8 px-3 bg-white hover:bg-[#FFF9E0] text-slate-900 text-xs font-bold rounded-lg border border-slate-300 cursor-pointer disabled:opacity-50"
                                        >
                                          {isThisSlotUploading
                                            ? 'Uploading...'
                                            : hasFile
                                            ? 'Replace'
                                            : `Upload ${slot.label}`}
                                        </button>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          ))}

                          <div className="flex items-center justify-between text-xs pt-1">
                            <span
                              className={`font-semibold ${
                                totalAllocatedCopies === qty ? 'text-emerald-700' : 'text-amber-800'
                              }`}
                            >
                              Total copies: {totalAllocatedCopies} / {qty}
                              {remainingCopies > 0
                                ? ` · ${remainingCopies} more ${remainingCopies === 1 ? 'copy' : 'copies'} to assign.`
                                : ` · All ${qty} copies assigned.`}
                            </span>
                            <button
                              type="button"
                              disabled={
                                qty <= 1 ||
                                artworkSets.length >= qty ||
                                (remainingCopies === 0 && !artworkSets.some((s) => s.copies > 1))
                              }
                              onClick={handleAddArtworkSet}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#FFF9E0] border border-[#F4C41C] text-xs font-bold text-slate-900 hover:bg-[#F4C41C]/30 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                            >
                              <RiAddLine className="w-3.5 h-3.5" />
                              <span>Add Different Artwork</span>
                            </button>
                          </div>
                        </div>
                      ) : (
                      <div className="space-y-2.5">
                        {effectiveSlots.map((slot, index) => {
                          const file = slotFilesMap[slot.slotKey];
                          const hasFile = Boolean(file?.fileUrl);
                          const isThisSlotUploading = uploadingSlotKey === slot.slotKey;

                          return (
                            <div
                              key={slot.slotKey || index}
                              className={`p-3.5 rounded-xl border transition-all ${
                                hasFile
                                  ? 'bg-emerald-50/40 border-emerald-200'
                                  : slot.isRequired
                                  ? 'bg-amber-50/40 border-amber-200/90'
                                  : 'bg-slate-50/80 border-slate-200'
                              }`}
                            >
                          {/* Slot Header */}
                          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-200/60">
                            <div className="flex items-center gap-2">
                              <span className="w-5 h-5 rounded-full bg-slate-200/80 text-slate-700 font-mono text-[10px] font-bold flex items-center justify-center">
                                {index + 1}
                              </span>
                              <span className="text-xs font-bold text-slate-900 font-display">
                                {slot.label}
                              </span>
                            </div>
                            <div>
                              {slot.isRequired ? (
                                <span className="text-[10px] font-bold text-amber-800 bg-amber-100/80 border border-amber-300 px-2 py-0.5 rounded-full">
                                  Required
                                </span>
                              ) : (
                                <span className="text-[10px] font-semibold text-slate-600 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-full">
                                  Optional
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Slot Body: Uploaded Card or Upload Trigger */}
                          <div className="pt-2.5">
                            {hasFile ? (
                              <div className="flex items-center justify-between gap-3">
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <div className="w-8 h-8 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center flex-shrink-0">
                                    <RiCheckboxCircleLine className="w-4 h-4 text-emerald-700" />
                                  </div>
                                  <div className="min-w-0">
                                    <p className="text-xs font-bold text-slate-900 truncate">
                                      {file.originalFileName}
                                    </p>
                                    <p className="text-[10px] text-slate-500 font-mono">
                                      {file.fileSize
                                        ? `${(file.fileSize / (1024 * 1024)).toFixed(2)} MB • Ready for Prepress`
                                        : 'Validated'}
                                    </p>
                                  </div>
                                </div>

                                <div className="flex items-center gap-1.5 flex-shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => triggerUploadForSlot(slot.slotKey)}
                                    disabled={Boolean(uploadingSlotKey)}
                                    className="text-xs font-semibold text-slate-700 hover:text-black hover:underline px-2 py-1 cursor-pointer disabled:opacity-50"
                                  >
                                    Replace
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveSlotArtwork(slot.slotKey)}
                                    disabled={Boolean(uploadingSlotKey)}
                                    className="p-1 text-slate-400 hover:text-rose-600 transition-colors cursor-pointer disabled:opacity-50"
                                    title="Remove file"
                                  >
                                    <RiDeleteBinLine className="w-4 h-4" />
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="flex items-center justify-between gap-3">
                                <div className="flex items-center gap-2 min-w-0 text-slate-500">
                                  <RiUploadCloud2Line className="w-4 h-4 text-amber-600 shrink-0" />
                                  <span className="text-[11px] truncate">
                                    {isThisSlotUploading
                                      ? `Uploading ${slot.label}...`
                                      : `Attach ${slot.label} design`}
                                  </span>
                                </div>

                                <button
                                  type="button"
                                  onClick={() => triggerUploadForSlot(slot.slotKey)}
                                  disabled={Boolean(uploadingSlotKey)}
                                  className="h-8 px-3.5 bg-white hover:bg-amber-100/70 text-slate-900 text-xs font-bold rounded-lg border border-amber-300 shadow-2xs transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shrink-0"
                                >
                                  {isThisSlotUploading ? (
                                    <>
                                      <RiLoader4Line className="w-3.5 h-3.5 animate-spin" />
                                      <span>Uploading...</span>
                                    </>
                                  ) : (
                                    <>
                                      <RiAddLine className="w-3.5 h-3.5 text-amber-700" />
                                      <span>Upload {slot.label}</span>
                                    </>
                                  )}
                                </button>
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  )}
                    </>
                  )}

                  {uploadError && (
                    <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700 flex items-center gap-2">
                      <RiAlertLine className="w-4 h-4 shrink-0 text-rose-600" />
                      <span>{uploadError}</span>
                    </div>
                  )}

                  <div className="pt-1 text-[11px] leading-relaxed">
                    {isArtworkMissing ? (
                      <p className="text-amber-800 font-semibold flex items-center gap-1.5 bg-amber-50 p-2 rounded-lg border border-amber-200">
                        <RiAlertLine className="w-4 h-4 text-amber-600 shrink-0" />
                        <span>Artwork upload is required. Please upload files in all required slots above to enable checkout.</span>
                      </p>
                    ) : allRequiredUploaded && uploadedCount > 0 ? (
                      <p className="text-emerald-800 font-semibold flex items-center gap-1.5 bg-emerald-50 p-2 rounded-lg border border-emerald-200">
                        <RiCheckLine className="w-4 h-4 text-emerald-600 shrink-0" />
                        <span>All required artwork uploaded successfully. You can now proceed to checkout.</span>
                      </p>
                    ) : (
                      <p className="text-slate-500">
                        Production begins upon digital proof sign-off.
                      </p>
                    )}
                  </div>

                  {/* Hidden File Input */}
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept={acceptPattern}
                    onChange={handleFileChange}
                    className="hidden"
                  />
                </div>
              )}

              {/* ======================================================== */}
              {/* D. ADDITIONAL DESCRIPTION (OPTIONAL, WHEN NO DESIGN)     */}
              {/* ======================================================== */}
              {!wantsDesignService && (
                <div className="space-y-1.5 pt-4 border-t border-slate-100">
                  <label className="block text-[13px] font-semibold text-slate-900">
                    Additional Description (Optional)
                  </label>
                  <textarea
                    rows={2}
                    value={customerNotes}
                    onChange={(e) => setCustomerNotes(e.target.value)}
                    onBlur={handleNotesBlur}
                    placeholder="Any additional instructions for your order..."
                    className="w-full text-[13px] p-2.5 bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#F4C41C]"
                  />
                </div>
              )}

              {/* ======================================================== */}
              {/* E. PRICE SUMMARY                                         */}
              {/* ======================================================== */}
              <div className="space-y-2.5 pt-4 border-t border-slate-100">
                <h4 className="text-[13px] font-bold text-slate-900">Price Summary</h4>

                <div className="space-y-1.5 text-[13px]">
                  <div className="flex items-center justify-between text-slate-600">
                    <span>Product Price</span>
                    <span className="font-medium text-slate-900">
                      {formatCurrency(baseSubtotal)}
                    </span>
                  </div>

                  {wantsDesignService && activeDesignFee > 0 && (
                    <div className="flex items-center justify-between text-slate-600">
                      <span>Design Fee</span>
                      <span className="font-medium text-slate-900">
                        {formatCurrency(activeDesignFee)}
                      </span>
                    </div>
                  )}

                  {artworkFee > 0 && (
                    <div className="flex items-center justify-between text-slate-600">
                      <span>Artwork Processing</span>
                      <span className="font-medium text-slate-900">
                        {formatCurrency(artworkFee)}
                      </span>
                    </div>
                  )}

                  <div className="flex items-center justify-between text-slate-600">
                    <span>Delivery</span>
                    {shippingTotal > 0 ? (
                      <span className="font-medium text-slate-900">
                        {formatCurrency(shippingTotal)}
                      </span>
                    ) : item?.shippingSnapshot?.isFreeShippingApplied ||
                      (item?.shippingSnapshot?.status === 'CALCULATED' &&
                        item?.shippingSnapshot?.finalShippingAmount === 0) ? (
                      <span className="text-emerald-700 font-medium">Free</span>
                    ) : item?.shippingSnapshot?.deliveryMethod === 'STORE_PICKUP' ? (
                      <span className="font-medium text-slate-900">Store Pickup</span>
                    ) : (
                      <span className="text-slate-500">Calculated at checkout</span>
                    )}
                  </div>

                  <div className="flex items-center justify-between text-slate-600">
                    <span>GST (18%)</span>
                    <span className="font-medium text-slate-900">
                      {formatCurrency(tax)}
                    </span>
                  </div>

                  <div className="pt-2 border-t border-slate-200 flex items-center justify-between">
                    <div>
                      <span className="text-sm font-bold text-slate-900 block">Total</span>
                      {shippingTotal <= 0 &&
                        !item?.shippingSnapshot?.isFreeShippingApplied &&
                        item?.shippingSnapshot?.deliveryMethod !== 'STORE_PICKUP' &&
                        item?.shippingSnapshot?.status !== 'CALCULATED' && (
                          <span className="text-[11px] text-slate-500">
                            Excludes delivery
                          </span>
                        )}
                    </div>
                    <span className="text-base font-bold text-slate-900">
                      {formatCurrency(grandTotal)}
                    </span>
                  </div>
                </div>
              </div>
            </>
          ) : (
            <div className="py-12 text-center space-y-3">
              <RiShoppingBag3Line className="w-12 h-12 text-slate-300 mx-auto" />
              <p className="text-sm font-bold text-slate-700">Your cart is empty</p>
              <p className="text-xs text-slate-400">Configure a product to add it to your order queue.</p>
            </div>
          )}
        </div>

        {/* ======================================================== */}
        {/* F. DRAWER ACTIONS (STICKY FOOTER)                        */}
        {/* ======================================================== */}
        <div className="p-4 sm:p-5 border-t border-slate-200 bg-white space-y-2.5 flex-shrink-0">
          {isArtworkMissing && (
            <div className="p-2.5 bg-amber-50 rounded-lg border border-amber-200 text-[12px] text-amber-950 font-medium flex items-center gap-2">
              <RiAlertLine className="w-4 h-4 text-amber-600 shrink-0" />
              <span>
                {flexibleValidationMessage || 'Please upload required artwork above to proceed.'}
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={handleCheckoutClick}
            disabled={!item || isArtworkMissing}
            className={`w-full h-[48px] font-semibold text-sm rounded-[8px] flex items-center justify-center gap-2 transition-colors ${
              !item || isArtworkMissing
                ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                : 'bg-[#F4C41C] hover:bg-[#E0B212] text-black cursor-pointer'
            }`}
          >
            {isArtworkMissing ? (
              <>
                <RiLockLine className="w-4 h-4" />
                <span>Upload Artwork to Proceed</span>
              </>
            ) : (
              <>
                <span>Proceed to Checkout</span>
                <RiArrowRightLine className="w-4 h-4" />
              </>
            )}
          </button>

          <div className="flex items-center justify-between gap-2 pt-0.5 text-[13px]">
            <button
              type="button"
              onClick={onClose}
              className="text-slate-600 hover:text-black font-medium py-1 px-1.5 rounded hover:bg-slate-100 transition-colors cursor-pointer"
            >
              Continue Shopping
            </button>

            <Link
              href="/cart"
              onClick={onClose}
              className="text-slate-700 hover:text-black font-semibold py-1 px-1.5 rounded hover:bg-slate-100 transition-colors"
            >
              View Cart
            </Link>
          </div>
        </div>
      </div>

      {/* Design Brief Popup Modal */}
      {item && (
        <Modal
          isOpen={isBriefModalOpen}
          onClose={() => setIsBriefModalOpen(false)}
          title="Design Brief"
          maxWidth="3xl"
          zIndex="z-[250]"
          className="max-w-[720px]"
        >
          <div className="space-y-4">
            <CommonDesignBriefForm
              value={draftBrief}
              onChange={(next) => {
                setDraftBrief(next);
                if (Object.keys(briefErrors).length > 0) {
                  setBriefErrors(validateDesignBrief(next).errors);
                }
              }}
              errors={briefErrors}
              productName={item.productName}
            />

            <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setIsBriefModalOpen(false)}
                className="px-4 h-10 rounded-[8px] border border-slate-300 text-slate-700 text-[13px] font-semibold hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveBriefDetails}
                className="px-5 h-10 rounded-[8px] bg-[#F4C41C] hover:bg-[#E0B212] text-black text-[13px] font-semibold cursor-pointer"
              >
                Save Details
              </button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
