'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ShoppingBag,
  ZoomIn,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  X,
  AlertTriangle,
  ArrowRight,
  FileText,
  Minus,
  Plus,
  RotateCcw,
  Pencil,
  Check,
  Trash2,
} from 'lucide-react';
import { api, DynamicProduct, resolveImageUrl } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { CustomerAuthModal } from '@/components/auth/CustomerAuthModal';
import { CartDrawer, CartDrawerItem } from '@/components/cart/CartDrawer';
import { validateDesignBrief } from '@/components/design/CommonDesignBriefForm';
import {
  QuantityTierDropdown,
  QuantityTierDropdownOption,
} from '@/components/products/QuantityTierDropdown';

const POPULAR_CATEGORIES = [
  { name: 'Visiting Cards', href: '/products?category=visiting-cards' },
  { name: 'Roll-Up Standees', href: '/products?category=signs-banners' },
  { name: 'Custom Rigid Boxes', href: '/products/custom-rigid-box' },
  { name: 'Corporate Apparel', href: '/products?category=corporate-apparel' },
  { name: 'Marketing Flyers', href: '/products?category=marketing-materials' },
  { name: 'Labels & Stickers', href: '/products?category=labels-stickers' },
];

interface PreviewMediaItem {
  url: string;
  label: string;
  isImage: boolean;
  fileName?: string;
}

function formatMoney(val: number): string {
  const n = Number(val);
  if (!Number.isFinite(n)) return '0.00';
  return n.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function isImageMediaUrl(url?: string, mimeType?: string): boolean {
  if (mimeType && mimeType.startsWith('image/')) return true;
  if (!url) return false;
  return /\.(png|jpe?g|webp|gif|svg)(\?.*)?$/i.test(url);
}

function buildCartItemPreviews(item: any, product?: DynamicProduct): PreviewMediaItem[] {
  const list: PreviewMediaItem[] = [];
  const seen = new Set<string>();

  const pushUnique = (entry: PreviewMediaItem) => {
    if (!entry.url || seen.has(entry.url)) return;
    seen.add(entry.url);
    list.push(entry);
  };

  // 1. Slot-based artwork previews (e.g. Front / Back)
  if (item?.artworkFiles && typeof item.artworkFiles === 'object') {
    for (const [slotKey, fileObj] of Object.entries<any>(item.artworkFiles)) {
      const rawUrl = fileObj?.fileUrl || (typeof fileObj === 'string' ? fileObj : '');
      if (rawUrl) {
        const resolved = resolveImageUrl(rawUrl);
        pushUnique({
          url: resolved,
          label: fileObj?.slotLabel || slotKey || 'Uploaded Artwork',
          isImage: isImageMediaUrl(rawUrl, fileObj?.mimeType),
          fileName: fileObj?.originalFileName,
        });
      }
    }
  }

  // 2. Legacy single artwork file
  if (item?.artworkFile?.fileUrl) {
    const resolved = resolveImageUrl(item.artworkFile.fileUrl);
    pushUnique({
      url: resolved,
      label: item.artworkFile.slotLabel || 'Uploaded Artwork',
      isImage: isImageMediaUrl(item.artworkFile.fileUrl, item.artworkFile.mimeType),
      fileName: item.artworkFile.originalFileName,
    });
  } else if (item?.artworkUrl) {
    pushUnique({
      url: resolveImageUrl(item.artworkUrl),
      label: 'Uploaded Artwork',
      isImage: isImageMediaUrl(item.artworkUrl),
    });
  }

  // 3. Product images from cart item or fetched product
  if (item?.productImage) {
    pushUnique({
      url: resolveImageUrl(item.productImage),
      label: item.productName || 'Product Image',
      isImage: true,
    });
  }
  if (product?.images && Array.isArray(product.images)) {
    for (const img of product.images) {
      if (img?.url) {
        pushUnique({
          url: resolveImageUrl(img.url),
          label: img.altText || product.name || 'Product Image',
          isImage: true,
        });
      }
    }
  }

  return list;
}

function buildProductQuantityTiers(
  product: DynamicProduct | undefined,
  item: any,
): { isIncremental: boolean; minQty: number; maxQty: number; step: number; tiers: QuantityTierDropdownOption[] } {
  const minQty = Math.max(1, Number(product?.minQuantity || item?.minQuantity || 1));
  const maxQty = Math.max(minQty, Number(product?.maxQuantity || 100000));
  const step = Math.max(1, Number(product?.quantityStep || 1));
  const isIncremental =
    product?.pricingModel === 'SINGLE_FIXED_QUANTITY' && Number(product?.quantityStep || 0) > 0;

  if (!product) {
    const qty = Math.max(1, Number(item?.quantity) || minQty);
    const total = Number(item?.totalPrice) || Number(item?.subtotal) || 0;
    return {
      isIncremental: false,
      minQty,
      maxQty,
      step,
      tiers: [
        {
          quantity: qty,
          minQty: qty,
          maxQty: qty,
          isRange: false,
          label: `${qty} pcs`,
          totalPrice: total,
          unroundedUnitPrice: qty > 0 ? total / qty : 0,
          isBase: true,
          savingsPercent: 0,
        },
      ],
    };
  }

  const baseMatrices = (product.pricingMatrices || []).filter((m) => {
    const c = (m.attributeCombination as any) || {};
    if (c.isExcluded || c.status === 'EXCLUDED') return false;
    const isBase =
      c.isBasePrice === true ||
      c.type === 'BASE' ||
      Object.keys(c).filter(
        (k) =>
          ![
            'label',
            'rangeLabel',
            'discountPercent',
            'isBasePrice',
            'type',
            'isExcluded',
            'status',
            'totalPrice',
            'price',
          ].includes(k),
      ).length === 0;
    return isBase && (Number(m.unitPrice) > 0 || Number(c.totalPrice) > 0 || Number(c.price) > 0);
  });

  const sourceMatrices =
    baseMatrices.length > 0
      ? baseMatrices
      : (product.pricingMatrices || []).filter((m) => {
          const c = (m.attributeCombination as any) || {};
          return !c.isExcluded && c.status !== 'EXCLUDED' && Number(m.unitPrice) > 0;
        });

  const rawTiers: Array<{
    quantity: number;
    minQty: number;
    maxQty: number;
    isRange: boolean;
    label: string;
    baseUnitPrice: number;
    baseTotalPrice: number;
  }> = [];

  for (const m of [...sourceMatrices].sort((a, b) => Number(a.minQty) - Number(b.minQty))) {
    const q = Math.max(1, Number(m.minQty) || minQty);
    const maxQ = m.maxQty && Number(m.maxQty) >= q ? Number(m.maxQty) : q;
    const isRange = maxQ > q;
    const c = (m.attributeCombination as any) || {};
    const exactTotal = c.totalPrice ?? c.price;
    const uPrice = Number(m.unitPrice) || (exactTotal && q > 0 ? Number(exactTotal) / q : 0);
    const tPrice =
      exactTotal !== undefined && exactTotal !== null && Number(exactTotal) > 0
        ? Number(exactTotal)
        : Math.round(uPrice * q * 100) / 100;

    if (!rawTiers.some((t) => t.minQty === q && t.maxQty === maxQ)) {
      rawTiers.push({
        quantity: q,
        minQty: q,
        maxQty: maxQ,
        isRange,
        label: c.label || `${q} pcs`,
        baseUnitPrice: uPrice,
        baseTotalPrice: tPrice,
      });
    }
  }

  if (rawTiers.length === 0) {
    const baseTotal = Number(product.basePrice) || Number(item?.totalPrice) || 0;
    const u = minQty > 0 ? baseTotal / minQty : baseTotal;
    rawTiers.push({
      quantity: minQty,
      minQty,
      maxQty: minQty,
      isRange: false,
      label: `${minQty} pcs`,
      baseUnitPrice: u,
      baseTotalPrice: baseTotal,
    });
  }

  const snap = item?.specificationsSnapshot || {};
  const optionGroups = product.optionGroups || [];

  const computed = rawTiers.map((t) => {
    const q = t.quantity;
    let optionsUnitMod = 0;
    let bulkAddonTotal = 0;

    for (const grp of optionGroups) {
      const sel = snap[grp.code];
      if (!sel) continue;
      const vals = Array.isArray(sel) ? sel : [sel];
      for (const v of vals) {
        const addon = (product.additionalPricings || []).find((ap) => {
          if (ap.groupCode !== grp.code || ap.optionValue !== String(v)) return false;
          const apMin = Number(ap.minQty) || 1;
          const apMax = ap.maxQty ? Number(ap.maxQty) : apMin;
          return q >= apMin && q <= apMax;
        });
        if (addon && !addon.isExcluded) {
          if (addon.chargeBasis === 'PERCENTAGE') {
            optionsUnitMod += t.baseUnitPrice * (Number(addon.unitPrice) / 100);
          } else {
            bulkAddonTotal += Number(addon.unitPrice) || 0;
          }
        } else {
          const opt = grp.options?.find((o) => o.value === v);
          if (opt && opt.priceModifier) {
            const modNum = Number(opt.priceModifier) || 0;
            if (opt.priceModifierType === 'PERCENTAGE') {
              optionsUnitMod += t.baseUnitPrice * (modNum / 100);
            } else {
              optionsUnitMod += modNum;
            }
          }
        }
      }
    }

    const effUnit = Math.max(0, t.baseUnitPrice + optionsUnitMod);
    const totalPrice =
      !t.isRange && optionsUnitMod === 0 && bulkAddonTotal === 0
        ? t.baseTotalPrice
        : Math.round((effUnit * q + bulkAddonTotal) * 100) / 100;

    return {
      quantity: t.quantity,
      minQty: t.minQty,
      maxQty: t.maxQty,
      isRange: t.isRange,
      label: t.label,
      totalPrice,
      unroundedUnitPrice: q > 0 ? totalPrice / q : effUnit,
    };
  });

  const baseUnit = computed[0]?.unroundedUnitPrice || 0;
  const tiers: QuantityTierDropdownOption[] = computed.map((c, idx) => {
    const isBase = idx === 0;
    let savingsPercent = 0;
    if (!isBase && baseUnit > 0 && c.unroundedUnitPrice < baseUnit) {
      const pct = Math.round(((baseUnit - c.unroundedUnitPrice) / baseUnit) * 100);
      if (pct > 0) savingsPercent = pct;
    }
    return { ...c, isBase, savingsPercent };
  });

  return { isIncremental, minQty, maxQty, step, tiers };
}

export default function CartPage() {
  const router = useRouter();
  const { user } = useAuth();

  const [cartItems, setCartItems] = useState<any[]>([]);
  const [productMap, setProductMap] = useState<Record<string, DynamicProduct>>({});
  const [isLoading, setIsLoading] = useState(true);

  // Per-item UI state
  const [activePreviewIdxByItem, setActivePreviewIdxByItem] = useState<Record<string, number>>({});
  const [expandedOptions, setExpandedOptions] = useState<Record<string, boolean>>({});
  const [confirmRemoveIdx, setConfirmRemoveIdx] = useState<number | null>(null);
  const [lastRemoved, setLastRemoved] = useState<{ item: any; index: number } | null>(null);

  // Modals
  const [zoomModalState, setZoomModalState] = useState<{
    images: PreviewMediaItem[];
    index: number;
    title: string;
  } | null>(null);
  const [editingDesignIdx, setEditingDesignIdx] = useState<number | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

  // Job Name inline editing state
  const [editingJobNameIdx, setEditingJobNameIdx] = useState<number | null>(null);
  const [jobNameDraft, setJobNameDraft] = useState<string>('');

  // Promo code state
  const [promoOpen, setPromoOpen] = useState(false);
  const [promoCode, setPromoCode] = useState('');
  const [discountApplied, setDiscountApplied] = useState(false);
  const [promoError, setPromoError] = useState<string | null>(null);

  // Load cart from localStorage
  const syncCartFromStorage = useCallback(() => {
    try {
      const stored = localStorage.getItem('pb2_cart');
      const parsed = stored ? JSON.parse(stored) : [];
      const list = Array.isArray(parsed) ? parsed : [];
      setCartItems(list);
      setExpandedOptions((prev) => {
        const next = { ...prev };
        list.forEach((it: any, idx: number) => {
          const key = it.cartItemId || `${it.productId || it.sku}-${idx}`;
          if (next[key] === undefined) {
            next[key] = idx === 0;
          }
        });
        return next;
      });
    } catch {
      setCartItems([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    syncCartFromStorage();
    window.addEventListener('cart-updated', syncCartFromStorage);
    return () => window.removeEventListener('cart-updated', syncCartFromStorage);
  }, [syncCartFromStorage]);

  // Fetch product details once per unique product in cart
  useEffect(() => {
    if (cartItems.length === 0) return;
    let active = true;
    const keysToFetch = Array.from(
      new Set(
        cartItems
          .map((it) => it.productSlug || it.productId)
          .filter((k): k is string => Boolean(k) && !productMap[k]),
      ),
    );
    if (keysToFetch.length === 0) return;

    Promise.all(
      keysToFetch.map(async (k) => {
        try {
          const prod = await api.getProductBySlug(k);
          return [k, prod] as const;
        } catch {
          return null;
        }
      }),
    ).then((results) => {
      if (!active) return;
      const additions: Record<string, DynamicProduct> = {};
      for (const res of results) {
        if (res) {
          additions[res[0]] = res[1];
          if (res[1].id) additions[res[1].id] = res[1];
          if (res[1].slug) additions[res[1].slug] = res[1];
        }
      }
      if (Object.keys(additions).length > 0) {
        setProductMap((prev) => ({ ...prev, ...additions }));
      }
    });

    return () => {
      active = false;
    };
  }, [cartItems, productMap]);

  // Close zoom modal on Escape
  useEffect(() => {
    if (!zoomModalState) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setZoomModalState(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [zoomModalState]);

  const persistCart = (nextCart: any[]) => {
    setCartItems(nextCart);
    localStorage.setItem('pb2_cart', JSON.stringify(nextCart));
    window.dispatchEvent(new Event('cart-updated'));
  };

  const handleRemoveItem = (idx: number) => {
    const removed = cartItems[idx];
    const next = cartItems.filter((_, i) => i !== idx);
    persistCart(next);
    setConfirmRemoveIdx(null);
    setLastRemoved({ item: removed, index: idx });
  };

  const handleUndoRemove = () => {
    if (!lastRemoved) return;
    const next = [...cartItems];
    next.splice(Math.min(lastRemoved.index, next.length), 0, lastRemoved.item);
    persistCart(next);
    setLastRemoved(null);
  };

  const handleSaveJobName = (idx: number) => {
    const cleaned = jobNameDraft
      .replace(/[<>]/g, '')
      .trim()
      .slice(0, 100);
    const updated = [...cartItems];
    updated[idx] = {
      ...updated[idx],
      jobName: cleaned.length > 0 ? cleaned : null,
    };
    persistCart(updated);
    setEditingJobNameIdx(null);
    setJobNameDraft('');
  };

  const handleRemoveJobName = (idx: number) => {
    const updated = [...cartItems];
    updated[idx] = {
      ...updated[idx],
      jobName: null,
    };
    persistCart(updated);
    setEditingJobNameIdx(null);
    setJobNameDraft('');
  };

  const handleQuantityChange = (idx: number, newQty: number) => {
    if (newQty < 1) return;
    const updated = [...cartItems];
    const item = { ...updated[idx] };
    const prod = productMap[item.productSlug] || productMap[item.productId];
    const { tiers } = buildProductQuantityTiers(prod, item);
    const matchedTier =
      tiers.find((t) => (t.isRange ? newQty >= t.minQty && newQty <= t.maxQty : t.quantity === newQty)) ||
      tiers[0];

    const newProductTotal =
      matchedTier && !matchedTier.isRange && matchedTier.quantity === newQty
        ? matchedTier.totalPrice
        : Math.round((matchedTier?.unroundedUnitPrice || item.unitPrice || 0) * newQty * 100) / 100;

    const designFee = Number(item.designServiceFee) || 0;
    const artworkFee = Number(item.artworkFee) || 0;
    const newSubtotal = Math.round((newProductTotal + designFee + artworkFee) * 100) / 100;
    const newUnit = newQty > 0 ? Math.round((newProductTotal / newQty) * 10000) / 10000 : 0;
    const tax = Math.round((newSubtotal + (Number(item.shippingFee) || 0)) * 0.18 * 100) / 100;

    item.quantity = newQty;
    item.unitPrice = newUnit;
    item.totalPrice = newProductTotal;
    item.subtotal = newSubtotal;
    item.taxAmount = tax;
    item.grandTotal = Math.round((newSubtotal + (Number(item.shippingFee) || 0) + tax) * 100) / 100;
    if (item.specificationsSnapshot) {
      item.specificationsSnapshot = { ...item.specificationsSnapshot, quantity: newQty };
    }

    updated[idx] = item;
    persistCart(updated);
  };

  const isItemMissingArtwork = (item: any): boolean => {
    if (!item) return false;
    if (
      item.hasDesignService ||
      item.selectedDesignService ||
      item.designServiceRequirement === 'REQUIRED' ||
      item.artworkConfig?.designServiceRequirement === 'REQUIRED'
    ) {
      return false;
    }
    const status = item.artworkConfig?.status || item.artworkStatus || 'DISABLED';
    if (status === 'DISABLED') return false;

    const filesMap = item.artworkFiles || {};
    const hasLegacy = Boolean(
      item.artworkFile?.fileUrl ||
        item.artworkFile?.storageKey ||
        item.artworkUrl ||
        item.artworkStorageKey,
    );
    const hasAnySlot = Object.values(filesMap).some((f: any) =>
      Boolean(f?.fileUrl || f?.storageKey),
    );
    if (status === 'REQUIRED') {
      return !hasLegacy && !hasAnySlot;
    }
    return false;
  };

  const hasMissingArtwork = useMemo(() => cartItems.some(isItemMissingArtwork), [cartItems]);

  const itemNeedsDesignBrief = (item: any): boolean =>
    Boolean(
      item?.hasDesignService ||
        item?.selectedDesignService ||
        item?.designServiceRequirement === 'REQUIRED' ||
        item?.artworkConfig?.designServiceRequirement === 'REQUIRED',
    );

  const isItemMissingDesignBrief = (item: any): boolean => {
    if (!itemNeedsDesignBrief(item)) return false;
    return !validateDesignBrief(item?.designBrief).isValid;
  };

  const hasMissingDesignBrief = useMemo(
    () => cartItems.some(isItemMissingDesignBrief),
    [cartItems],
  );

  const subtotal = useMemo(
    () =>
      Math.round(
        cartItems.reduce(
          (acc, it) => acc + (Number(it.subtotal ?? it.totalPrice) || 0),
          0,
        ) * 100,
      ) / 100,
    [cartItems],
  );

  const discountAmount = discountApplied ? Math.round(subtotal * 0.05 * 100) / 100 : 0;
  const totalShipping = useMemo(
    () =>
      cartItems.reduce((acc, it) => {
        const fee = Number(it.shippingFee ?? it.shippingSnapshot?.finalShippingAmount ?? 0) || 0;
        return acc + fee;
      }, 0),
    [cartItems],
  );
  const taxableAmount = Math.max(0, subtotal - discountAmount + totalShipping);
  const gstAmount = Math.round(taxableAmount * 0.18 * 100) / 100;
  const estimatedTotal = Math.round((taxableAmount + gstAmount) * 100) / 100;

  const handleApplyPromo = (e: React.FormEvent) => {
    e.preventDefault();
    setPromoError(null);
    const code = promoCode.trim().toUpperCase();
    if (!code) {
      setPromoError('Please enter a promo code.');
      return;
    }
    if (code === 'SAVE5') {
      setDiscountApplied(true);
      setPromoError(null);
    } else {
      setDiscountApplied(false);
      setPromoError('Invalid promo code. Try SAVE5 for 5% off.');
    }
  };

  const handleProceedToCheckout = () => {
    if (cartItems.length === 0 || hasMissingArtwork) return;

    if (hasMissingDesignBrief) {
      const firstMissingIdx = cartItems.findIndex(isItemMissingDesignBrief);
      if (firstMissingIdx >= 0) {
        setEditingDesignIdx(firstMissingIdx);
      }
      return;
    }

    const checkoutSession = {
      ...cartItems[0],
      items: cartItems,
      discountApplied,
      promoCode: discountApplied ? promoCode.trim().toUpperCase() : '',
      subtotal,
      shippingFee: totalShipping,
      discountAmount,
      taxAmount: gstAmount,
      grandTotal: estimatedTotal,
    };

    sessionStorage.setItem('pb2_active_cart', JSON.stringify(checkoutSession));

    if (!user) {
      setIsAuthModalOpen(true);
      return;
    }
    router.push('/checkout');
  };

  if (isLoading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center bg-white">
        <div className="w-8 h-8 border-4 border-neutral-200 border-t-black rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white text-neutral-900 font-sans">
      <div className="store-container py-8 sm:py-12">
        {/* Undo Removal Banner */}
        {lastRemoved && (
          <div className="mb-6 px-4 py-3 rounded-xl bg-neutral-50 border border-neutral-200 flex items-center justify-between gap-3 text-xs sm:text-sm">
            <span className="text-neutral-700">
              Removed <strong>{lastRemoved.item.productName}</strong> from your cart.
            </span>
            <button
              type="button"
              onClick={handleUndoRemove}
              className="inline-flex items-center gap-1 font-bold text-black hover:underline shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Undo
            </button>
          </div>
        )}

        {cartItems.length === 0 ? (
          /* Empty Cart State */
          <div className="max-w-lg mx-auto text-center py-12 sm:py-16 space-y-5">
            <div className="w-16 h-16 mx-auto rounded-full bg-neutral-100 flex items-center justify-center">
              <ShoppingBag className="w-7 h-7 text-neutral-400" />
            </div>
            <div className="space-y-1.5">
              <h1 className="text-2xl font-bold text-neutral-950">Your cart is empty</h1>
              <p className="text-sm text-neutral-500">
                Explore our custom printing products and configure your order to get started.
              </p>
            </div>
            <Link
              href="/products"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#F4C41C] hover:bg-[#E0B212] text-black font-bold text-sm transition-colors"
            >
              <span>Browse All Products</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
            <div className="pt-6 border-t border-neutral-100">
              <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-400 mb-3">
                Popular Categories
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {POPULAR_CATEGORIES.map((cat) => (
                  <Link
                    key={cat.href}
                    href={cat.href}
                    className="px-3 py-1.5 rounded-lg border border-neutral-200 text-xs font-medium text-neutral-700 hover:border-black hover:text-black transition-colors"
                  >
                    {cat.name}
                  </Link>
                ))}
              </div>
            </div>
          </div>
        ) : (
          /* Two-Column 65/35 Cart Layout */
          <div className="grid grid-cols-1 lg:grid-cols-[1.85fr_1fr] gap-8 lg:gap-10 items-start">
            {/* LEFT SIDE (65%): My Cart */}
            <div className="min-w-0">
              <h1 className="text-2xl sm:text-3xl font-bold text-neutral-950 tracking-tight mb-6">
                My Cart
              </h1>

              <div className="divide-y divide-neutral-200 border-t border-b border-neutral-200">
                {cartItems.map((item, idx) => {
                  const itemKey = item.cartItemId || `${item.productId || item.sku}-${idx}`;
                  const product = productMap[item.productSlug] || productMap[item.productId];
                  const previews = buildCartItemPreviews(item, product);
                  const activePreviewIdx = Math.min(
                    activePreviewIdxByItem[itemKey] || 0,
                    Math.max(0, previews.length - 1),
                  );
                  const activePreview = previews[activePreviewIdx];
                  const { isIncremental, minQty, maxQty, step, tiers } = buildProductQuantityTiers(
                    product,
                    item,
                  );
                  const isOptionsOpen = expandedOptions[itemKey] !== false;
                  const missingArtwork = isItemMissingArtwork(item);
                  const isDesignApplicable =
                    item.artworkConfig?.status !== 'DISABLED' ||
                    item.hasDesignService ||
                    Boolean(item.artworkFile) ||
                    Boolean(item.artworkFiles && Object.keys(item.artworkFiles).length > 0);
                  const productSlug = item.productSlug || product?.slug || item.productId;
                  const editOptionsHref = `/products/${encodeURIComponent(productSlug)}?${
                    item.cartItemId
                      ? `editCartItem=${encodeURIComponent(item.cartItemId)}`
                      : `editCartIdx=${idx}`
                  }`;

                  // Build options breakdown
                  const summaryRows: Array<{ label: string; value: string; priceAmount: number }> =
                    (item.selectedOptionsSummary || [])
                      .filter(
                        (s: any) =>
                          String(s.fieldLabel || '').toLowerCase() !== 'order quantity',
                      )
                      .map((s: any) => ({
                        label: s.fieldLabel || s.optionName || 'Option',
                        value: s.optionLabel || s.value || s.valueName || '',
                        priceAmount: Number(s.priceAmount) || 0,
                      }));

                  const itemDesignFee = Number(item.designServiceFee) || 0;
                  const itemArtworkFee = Number(item.artworkFee) || 0;
                  const itemTotal = Number(item.subtotal ?? item.totalPrice) || 0;
                  const optionAddonsSum = summaryRows.reduce((s, r) => s + r.priceAmount, 0);
                  const basePriceDisplay = Math.max(
                    0,
                    Math.round((itemTotal - optionAddonsSum - itemDesignFee - itemArtworkFee) * 100) /
                      100,
                  );

                  return (
                    <div key={itemKey} className="py-6 first:pt-5 last:pb-5">
                      <div className="flex flex-col sm:flex-row gap-4 sm:gap-6">
                        {/* Left: Product Image / Artwork Preview + Dots + Zoom + Edit Links */}
                        <div className="flex sm:flex-col items-start sm:items-center gap-4 sm:gap-2.5 shrink-0">
                          <div className="w-24 sm:w-28 flex flex-col items-center gap-2">
                            <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-xl border border-neutral-200 bg-neutral-50 overflow-hidden relative flex items-center justify-center">
                              {activePreview ? (
                                activePreview.isImage ? (
                                  <img
                                    src={activePreview.url}
                                    alt={activePreview.label}
                                    className="w-full h-full object-contain"
                                  />
                                ) : (
                                  <div className="p-2 text-center">
                                    <FileText className="w-7 h-7 text-neutral-500 mx-auto mb-1" />
                                    <span className="text-[10px] font-medium text-neutral-600 line-clamp-2 break-all">
                                      {activePreview.fileName || activePreview.label}
                                    </span>
                                  </div>
                                )
                              ) : (
                                <ShoppingBag className="w-8 h-8 text-neutral-300" />
                              )}
                            </div>

                            {/* Carousel dots when multiple artwork/product images exist */}
                            {previews.length > 1 && (
                              <div className="flex items-center justify-center gap-1.5">
                                {previews.map((p, pIdx) => (
                                  <button
                                    key={p.url + pIdx}
                                    type="button"
                                    aria-label={`View ${p.label}`}
                                    onClick={() =>
                                      setActivePreviewIdxByItem((prev) => ({
                                        ...prev,
                                        [itemKey]: pIdx,
                                      }))
                                    }
                                    className={`h-1.5 rounded-full transition-all cursor-pointer ${
                                      pIdx === activePreviewIdx
                                        ? 'w-4 bg-black'
                                        : 'w-1.5 bg-neutral-300 hover:bg-neutral-400'
                                    }`}
                                  />
                                ))}
                              </div>
                            )}

                            {/* Zoom Icon */}
                            {previews.length > 0 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setZoomModalState({
                                    images: previews,
                                    index: activePreviewIdx,
                                    title: item.productName,
                                  })
                                }
                                aria-label="Zoom preview"
                                className="p-1 text-neutral-600 hover:text-black transition-colors cursor-pointer"
                              >
                                <ZoomIn className="w-4 h-4" />
                              </button>
                            )}
                          </div>

                          {/* Edit Design & Edit Options Links */}
                          <div className="flex flex-col items-start sm:items-center gap-1.5 text-xs">
                            {isDesignApplicable && (
                              <button
                                type="button"
                                onClick={() => setEditingDesignIdx(idx)}
                                className="text-neutral-700 hover:text-black underline underline-offset-2 font-medium cursor-pointer"
                              >
                                Edit design
                              </button>
                            )}
                            {productSlug && (
                              <Link
                                href={editOptionsHref}
                                className="text-neutral-700 hover:text-black underline underline-offset-2 font-medium"
                              >
                                Edit options
                              </Link>
                            )}
                          </div>
                        </div>

                        {/* Right: Product Title, Quantity, Remove, Expandable Selected Options & Item Total */}
                        <div className="flex-1 min-w-0 space-y-3.5">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <Link
                                href={`/products/${encodeURIComponent(productSlug || '')}`}
                                className="text-sm sm:text-base font-bold text-neutral-950 hover:underline leading-snug block"
                              >
                                {item.productName}
                              </Link>

                              {/* Optional Customer Job Name (per cart item) */}
                              <div className="mt-1.5">
                                {editingJobNameIdx === idx ? (
                                  <div className="flex flex-wrap items-center gap-1.5 max-w-md">
                                    <input
                                      type="text"
                                      maxLength={100}
                                      value={jobNameDraft}
                                      onChange={(e) => setJobNameDraft(e.target.value)}
                                      onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                          e.preventDefault();
                                          handleSaveJobName(idx);
                                        } else if (e.key === 'Escape') {
                                          setEditingJobNameIdx(null);
                                          setJobNameDraft('');
                                        }
                                      }}
                                      placeholder="e.g. The Vitalcare Medical"
                                      autoFocus
                                      className="flex-1 min-w-[170px] h-8 px-2.5 text-xs border border-neutral-300 rounded-lg focus:outline-none focus:border-black bg-white text-neutral-950"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => handleSaveJobName(idx)}
                                      className="h-8 px-2.5 rounded-lg bg-[#F4C41C] hover:bg-[#e5b716] text-black text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      <Check className="w-3.5 h-3.5" />
                                      Save
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingJobNameIdx(null);
                                        setJobNameDraft('');
                                      }}
                                      className="h-8 px-2 rounded-lg border border-neutral-200 text-neutral-600 hover:text-black text-xs cursor-pointer"
                                    >
                                      Cancel
                                    </button>
                                    {item.jobName && (
                                      <button
                                        type="button"
                                        onClick={() => handleRemoveJobName(idx)}
                                        className="h-8 px-2 text-xs text-red-600 hover:underline cursor-pointer"
                                      >
                                        Remove
                                      </button>
                                    )}
                                  </div>
                                ) : item.jobName ? (
                                  <div className="flex items-center gap-1.5 flex-wrap text-xs sm:text-[13px] text-neutral-700">
                                    <span className="text-neutral-500">Job Name:</span>
                                    <span className="font-semibold text-neutral-950 break-words">
                                      {item.jobName}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingJobNameIdx(idx);
                                        setJobNameDraft(item.jobName || '');
                                      }}
                                      aria-label="Edit Job Name"
                                      title="Edit Job Name"
                                      className="p-1 text-neutral-500 hover:text-black rounded hover:bg-neutral-100 transition-colors cursor-pointer"
                                    >
                                      <Pencil className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingJobNameIdx(idx);
                                      setJobNameDraft('');
                                    }}
                                    className="inline-flex items-center gap-1 text-xs text-neutral-500 hover:text-black underline underline-offset-2 cursor-pointer"
                                  >
                                    <Pencil className="w-3 h-3" />
                                    <span>Add Job Name (Optional)</span>
                                  </button>
                                )}
                              </div>
                              {itemNeedsDesignBrief(item) && (
                                isItemMissingDesignBrief(item) ? (
                                  <button
                                    type="button"
                                    onClick={() => setEditingDesignIdx(idx)}
                                    className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-[8px] bg-[#F4C41C] hover:bg-[#E0B212] text-black cursor-pointer transition-colors"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                    <span>Complete Design Brief</span>
                                  </button>
                                ) : (
                                  <div className="mt-1.5 inline-flex items-center gap-2 text-xs px-3 py-1.5 rounded-[8px] border-[1.5px] border-[#F4C41C] bg-[#FFF9E0] text-neutral-900">
                                    <span className="font-semibold">Design Details Saved ✓</span>
                                    <button
                                      type="button"
                                      onClick={() => setEditingDesignIdx(idx)}
                                      className="font-semibold underline hover:text-black cursor-pointer"
                                    >
                                      Edit
                                    </button>
                                  </div>
                                )
                              )}

                              {missingArtwork && (
                                <button
                                  type="button"
                                  onClick={() => setEditingDesignIdx(idx)}
                                  className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-300 px-2 py-0.5 rounded-md cursor-pointer"
                                >
                                  <AlertTriangle className="w-3 h-3 text-amber-600" />
                                  Artwork required — Click to upload
                                </button>
                              )}
                            </div>

                            {confirmRemoveIdx === idx ? (
                              <div className="flex items-center gap-2 shrink-0 text-xs">
                                <button
                                  type="button"
                                  onClick={() => handleRemoveItem(idx)}
                                  className="font-bold text-red-600 hover:underline cursor-pointer"
                                >
                                  Confirm
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmRemoveIdx(null)}
                                  className="text-neutral-500 hover:text-black cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmRemoveIdx(idx)}
                                className="inline-flex items-center gap-1 text-xs font-medium text-neutral-500 hover:text-black shrink-0 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Remove</span>
                              </button>
                            )}
                          </div>

                          {/* Quantity Control */}
                          <div className="max-w-md">
                            {!isIncremental && tiers.length > 0 ? (
                              <QuantityTierDropdown
                                tiers={tiers}
                                selectedQuantity={Number(item.quantity) || minQty}
                                onSelectQuantity={(q) => handleQuantityChange(idx, q)}
                                excludesGst={true}
                              />
                            ) : (
                              <div className="inline-flex items-center border border-neutral-300 rounded-xl bg-white overflow-hidden">
                                <button
                                  type="button"
                                  disabled={(Number(item.quantity) || 1) <= minQty}
                                  onClick={() =>
                                    handleQuantityChange(
                                      idx,
                                      Math.max(minQty, (Number(item.quantity) || minQty) - step),
                                    )
                                  }
                                  className="w-10 h-10 flex items-center justify-center text-neutral-700 hover:bg-neutral-50 disabled:opacity-40 cursor-pointer"
                                  aria-label="Decrease quantity"
                                >
                                  <Minus className="w-3.5 h-3.5" />
                                </button>
                                <span className="px-4 text-xs sm:text-sm font-bold text-neutral-950 font-mono">
                                  {(Number(item.quantity) || 1).toLocaleString('en-IN')} pcs
                                </span>
                                <button
                                  type="button"
                                  disabled={(Number(item.quantity) || 1) >= maxQty}
                                  onClick={() =>
                                    handleQuantityChange(
                                      idx,
                                      Math.min(maxQty, (Number(item.quantity) || minQty) + step),
                                    )
                                  }
                                  className="w-10 h-10 flex items-center justify-center text-neutral-700 hover:bg-neutral-50 disabled:opacity-40 cursor-pointer"
                                  aria-label="Increase quantity"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </div>

                          {/* Expandable Selected Options */}
                          <div className="pt-1">
                            <button
                              type="button"
                              aria-expanded={isOptionsOpen}
                              onClick={() =>
                                setExpandedOptions((prev) => ({
                                  ...prev,
                                  [itemKey]: !isOptionsOpen,
                                }))
                              }
                              className="w-full flex items-center justify-between py-2 text-xs sm:text-sm font-semibold text-neutral-800 hover:text-black cursor-pointer"
                            >
                              <span>Selected options</span>
                              {isOptionsOpen ? (
                                <ChevronUp className="w-4 h-4 text-neutral-500" />
                              ) : (
                                <ChevronDown className="w-4 h-4 text-neutral-500" />
                              )}
                            </button>

                            {isOptionsOpen && (
                              <div className="space-y-1.5 pt-1 pb-3 text-xs">
                                {summaryRows.length > 0 && basePriceDisplay > 0 && (
                                  <div className="flex items-center justify-between gap-4 text-neutral-600">
                                    <span>Base Product ({Number(item.quantity).toLocaleString('en-IN')} units)</span>
                                    <span className="font-medium text-neutral-900">
                                      ₹{formatMoney(basePriceDisplay)}
                                    </span>
                                  </div>
                                )}

                                {summaryRows.map((row, rIdx) => (
                                  <div
                                    key={rIdx}
                                    className="flex items-center justify-between gap-4 text-neutral-600"
                                  >
                                    <span className="truncate">
                                      {row.label}: <span className="text-neutral-800">{row.value}</span>
                                    </span>
                                    <span
                                      className={`shrink-0 ${
                                        row.priceAmount > 0
                                          ? 'font-bold text-neutral-950'
                                          : 'text-neutral-500'
                                      }`}
                                    >
                                      {row.priceAmount > 0
                                        ? `₹${formatMoney(row.priceAmount)}`
                                        : 'Included'}
                                    </span>
                                  </div>
                                ))}

                                {itemDesignFee > 0 && (
                                  <div className="flex items-center justify-between gap-4 text-neutral-600">
                                    <span>Design Assistance Service</span>
                                    <span className="font-bold text-neutral-950">
                                      ₹{formatMoney(itemDesignFee)}
                                    </span>
                                  </div>
                                )}

                                {itemArtworkFee > 0 && (
                                  <div className="flex items-center justify-between gap-4 text-neutral-600">
                                    <span>Prepress Artwork Fee</span>
                                    <span className="font-bold text-neutral-950">
                                      ₹{formatMoney(itemArtworkFee)}
                                    </span>
                                  </div>
                                )}
                              </div>
                            )}

                            {/* Item Total */}
                            <div className="pt-2.5 border-t border-neutral-200 flex items-center justify-between text-xs sm:text-sm">
                              <span className="font-medium text-neutral-700">Item Total</span>
                              <span className="font-bold text-neutral-950">
                                ₹{formatMoney(itemTotal)}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* RIGHT SIDE (35%): Order Summary */}
            <div className="min-w-0">
              <div className="bg-white rounded-xl border border-neutral-200 p-5 sm:p-6 space-y-4 lg:sticky lg:top-24">
                <h2 className="text-xl sm:text-2xl font-bold text-neutral-950 tracking-tight">
                  Order Summary
                </h2>

                <div className="space-y-2.5 text-sm">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-neutral-900">Subtotal</span>
                    <span className="font-bold text-neutral-950">₹{formatMoney(subtotal)}</span>
                  </div>

                  {discountApplied && discountAmount > 0 && (
                    <div className="flex items-center justify-between text-emerald-700 text-xs sm:text-sm">
                      <span>Promo ({promoCode.trim().toUpperCase()})</span>
                      <span className="font-semibold">-₹{formatMoney(discountAmount)}</span>
                    </div>
                  )}

                  <div className="flex items-center justify-between text-xs text-neutral-500">
                    <span>Shipping</span>
                    <span>
                      {totalShipping > 0
                        ? `₹${formatMoney(totalShipping)}`
                        : 'Calculated at checkout'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs text-neutral-500">
                    <span>Estimated GST (18%)</span>
                    <span>₹{formatMoney(gstAmount)}</span>
                  </div>

                  <div className="pt-2.5 border-t border-neutral-200 flex items-center justify-between text-sm sm:text-base">
                    <span className="font-bold text-neutral-950">Estimated Total</span>
                    <span className="font-bold text-neutral-950">
                      ₹{formatMoney(estimatedTotal)}
                    </span>
                  </div>
                </div>

                {/* Expandable Promo Code */}
                <div className="pt-1 border-t border-neutral-100">
                  <button
                    type="button"
                    aria-expanded={promoOpen}
                    onClick={() => setPromoOpen((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium text-neutral-800 hover:text-black py-1.5 cursor-pointer"
                  >
                    <span>Have a promo code?</span>
                    {promoOpen ? (
                      <ChevronUp className="w-4 h-4 text-neutral-500" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-neutral-500" />
                    )}
                  </button>

                  {promoOpen && (
                    <div className="mt-2 space-y-2">
                      {discountApplied ? (
                        <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
                          <span>
                            Code <strong>{promoCode.trim().toUpperCase()}</strong> applied (5% off)
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setDiscountApplied(false);
                              setPromoCode('');
                            }}
                            className="font-bold text-emerald-900 hover:underline cursor-pointer"
                          >
                            Remove
                          </button>
                        </div>
                      ) : (
                        <form onSubmit={handleApplyPromo} className="flex items-center gap-2">
                          <input
                            type="text"
                            value={promoCode}
                            onChange={(e) => setPromoCode(e.target.value)}
                            placeholder="Enter promo code (e.g. SAVE5)"
                            className="flex-1 min-w-0 h-10 px-3 text-xs sm:text-sm border border-neutral-300 rounded-xl focus:outline-none focus:border-black"
                          />
                          <button
                            type="submit"
                            className="h-10 px-4 rounded-xl bg-black text-white text-xs font-bold hover:bg-neutral-800 transition-colors cursor-pointer shrink-0"
                          >
                            Apply
                          </button>
                        </form>
                      )}
                      {promoError && (
                        <p className="text-[11px] text-red-600 font-medium">{promoError}</p>
                      )}
                    </div>
                  )}
                </div>

                {hasMissingArtwork && (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <span>
                      Please upload required artwork via <strong>Edit design</strong> before proceeding to checkout.
                    </span>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleProceedToCheckout}
                  disabled={cartItems.length === 0 || hasMissingArtwork}
                  className="w-full h-12 rounded-xl bg-[#F4C41C] hover:bg-[#E0B212] disabled:bg-neutral-200 disabled:text-neutral-400 text-black font-bold text-sm sm:text-base transition-colors cursor-pointer disabled:cursor-not-allowed flex items-center justify-center gap-2 shadow-2xs"
                >
                  <span>Checkout</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Responsive Image / Artwork Zoom Modal */}
      {zoomModalState && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Artwork & Product Preview"
          className="fixed inset-0 z-[130] bg-black/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setZoomModalState(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative bg-white rounded-2xl max-w-3xl w-full overflow-hidden shadow-2xl"
          >
            <div className="px-4 py-3 border-b border-neutral-200 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-bold text-neutral-950 truncate">
                  {zoomModalState.title}
                </div>
                <div className="text-[11px] text-neutral-500 truncate">
                  {zoomModalState.images[zoomModalState.index]?.label}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setZoomModalState(null)}
                aria-label="Close preview"
                className="w-8 h-8 rounded-full hover:bg-neutral-100 flex items-center justify-center text-neutral-600 hover:text-black cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="relative bg-neutral-50 flex items-center justify-center p-4 min-h-[280px] max-h-[75vh]">
              {zoomModalState.images[zoomModalState.index]?.isImage ? (
                <img
                  src={zoomModalState.images[zoomModalState.index].url}
                  alt={zoomModalState.images[zoomModalState.index].label}
                  className="max-h-[68vh] w-auto max-w-full object-contain"
                />
              ) : (
                <div className="text-center py-12 space-y-2">
                  <FileText className="w-12 h-12 text-neutral-400 mx-auto" />
                  <p className="text-xs font-medium text-neutral-700">
                    {zoomModalState.images[zoomModalState.index]?.fileName || 'Uploaded Artwork File'}
                  </p>
                </div>
              )}

              {zoomModalState.images.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setZoomModalState((prev) =>
                        prev
                          ? {
                              ...prev,
                              index: (prev.index - 1 + prev.images.length) % prev.images.length,
                            }
                          : null,
                      )
                    }
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white border border-neutral-200 shadow flex items-center justify-center hover:bg-[#F4C41C] cursor-pointer"
                    aria-label="Previous image"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setZoomModalState((prev) =>
                        prev ? { ...prev, index: (prev.index + 1) % prev.images.length } : null,
                      )
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white border border-neutral-200 shadow flex items-center justify-center hover:bg-[#F4C41C] cursor-pointer"
                    aria-label="Next image"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Reuse CartDrawer for Edit Design on the exact selected cart item */}
      {editingDesignIdx !== null && cartItems[editingDesignIdx] && (
        <CartDrawer
          isOpen={true}
          onClose={() => setEditingDesignIdx(null)}
          activeItem={cartItems[editingDesignIdx] as CartDrawerItem}
          onUpdateItem={(updated) => {
            const next = [...cartItems];
            next[editingDesignIdx] = {
              ...next[editingDesignIdx],
              ...updated,
              cartItemId: next[editingDesignIdx].cartItemId || updated.cartItemId,
            };
            persistCart(next);
          }}
          onProceedToCheckout={() => {
            setEditingDesignIdx(null);
          }}
        />
      )}

      {/* Authentication Modal for Checkout */}
      <CustomerAuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        onSuccess={() => {
          setIsAuthModalOpen(false);
          router.push('/checkout');
        }}
      />
    </div>
  );
}
