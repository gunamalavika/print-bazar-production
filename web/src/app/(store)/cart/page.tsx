'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ShoppingBag,
  Trash2,
  FileCheck,
  AlertTriangle,
  ArrowRight,
  ShieldCheck,
  Truck,
  ArrowLeft,
  Sparkles,
  Lock,
  Tag,
  Check,
} from 'lucide-react';
import { formatCurrency, getEstimatedDeliveryText } from '@/lib/utils';
import { useAuth } from '@/lib/auth-context';
import { CustomerAuthModal } from '@/components/auth/CustomerAuthModal';
import { Button } from '@/components/ui';

const POPULAR_CATEGORIES = [
  { name: 'Visiting Cards', href: '/products?category=visiting-cards' },
  { name: 'Roll-Up Standees', href: '/products?category=signs-banners' },
  { name: 'Custom Rigid Boxes', href: '/products/custom-rigid-box' },
  { name: 'Corporate Apparel', href: '/products?category=corporate-apparel' },
  { name: 'Marketing Flyers', href: '/products?category=marketing-materials' },
  { name: 'Labels & Stickers', href: '/products?category=labels-stickers' },
];

export default function CartPage() {
  const router = useRouter();
  const { user } = useAuth();

  const [cartItems, setCartItems] = useState<any[]>([]);
  const [promoCode, setPromoCode] = useState('');
  const [discountApplied, setDiscountApplied] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Global payment mode for checkout (defaults to SPLIT_50 if any item selected it, else FULL)
  const [cartPaymentMode, setCartPaymentMode] = useState<'FULL' | 'SPLIT_50'>('FULL');

  // Sync items from localStorage
  useEffect(() => {
    try {
      const stored = localStorage.getItem('pb2_cart');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setCartItems(parsed);
          const hasSplit = parsed.some((it: any) => it.paymentMode === 'SPLIT_50');
          if (hasSplit) {
            setCartPaymentMode('SPLIT_50');
          }
        } else {
          setCartItems([]);
        }
      } else {
        setCartItems([]);
      }
    } catch {
      setCartItems([]);
    } finally {
      setIsLoading(false);
    }
  }, []);

  const removeItem = (idx: number) => {
    const updated = cartItems.filter((_, i) => i !== idx);
    setCartItems(updated);
    localStorage.setItem('pb2_cart', JSON.stringify(updated));
    window.dispatchEvent(new Event('cart-updated'));
  };

  const updateQuantity = (idx: number, newQty: number) => {
    if (newQty < 1) return;
    const updated = [...cartItems];
    const item = updated[idx];
    item.quantity = newQty;
    if (item.unitPrice) {
      item.totalPrice = Math.round(item.unitPrice * newQty * 100) / 100;
      item.subtotal = item.totalPrice;
      const tax = Math.round(item.totalPrice * 0.18 * 100) / 100;
      item.taxAmount = tax;
      item.grandTotal = item.totalPrice + tax;
      if (item.paymentMode === 'SPLIT_50') {
        item.advanceAmount = Math.round(item.grandTotal * 0.5 * 100) / 100;
        item.balanceAmount = Math.round((item.grandTotal - item.advanceAmount) * 100) / 100;
      }
    }
    setCartItems(updated);
    localStorage.setItem('pb2_cart', JSON.stringify(updated));
    window.dispatchEvent(new Event('cart-updated'));
  };

  const subtotal = cartItems.reduce((acc, it) => acc + (Number(it.totalPrice) || 0), 0);
  const totalShipping = cartItems.reduce((acc, it) => {
    const fee = Number(it.shippingFee ?? (it.shippingSnapshot?.finalShippingAmount ?? (it.courierCharge ?? 0))) || 0;
    return acc + fee;
  }, 0);
  const discountAmount = discountApplied ? Math.round(subtotal * 0.05 * 100) / 100 : 0;
  const taxableAmount = Math.max(0, subtotal - discountAmount + totalShipping);
  const gstAmount = Math.round(taxableAmount * 0.18 * 100) / 100;
  const totalAmount = Math.round((taxableAmount + gstAmount) * 100) / 100;

  const isSplit = cartPaymentMode === 'SPLIT_50';
  const advanceAmountDue = isSplit ? Math.round(totalAmount * 0.5 * 100) / 100 : totalAmount;
  const balanceAmountDue = isSplit ? Math.round((totalAmount - advanceAmountDue) * 100) / 100 : 0;

  const handleApplyPromo = (e: React.FormEvent) => {
    e.preventDefault();
    if (promoCode.trim().toUpperCase() === 'SAVE5') {
      setDiscountApplied(true);
    } else {
      alert('Invalid promo code. Use SAVE5 for 5% off.');
    }
  };

  const isItemMissingArtwork = (item: any): boolean => {
    if (!item) return false;

    // 1. If the customer hired a designer or design assistance is required, customer file uploads are NOT required
    if (
      item.hasDesignService ||
      item.selectedDesignService ||
      item.designServiceRequirement === 'REQUIRED' ||
      item.artworkConfig?.designServiceRequirement === 'REQUIRED'
    ) {
      return false;
    }

    // 2. If artwork config explicitly disables artwork upload
    const status = item.artworkConfig?.status || item.artworkStatus || 'REQUIRED';
    if (status === 'DISABLED') {
      return false;
    }

    const filesMap = item.artworkFiles || {};
    const hasLegacySingleFile = Boolean(
      item.artworkFile?.fileUrl ||
      item.artworkFile?.storageKey ||
      item.artworkUrl ||
      item.artworkStorageKey ||
      (typeof item.artworkFile === 'string' && item.artworkFile.trim().length > 0)
    );

    // 3. Check slot-based artwork
    const rawSlots: any[] = item.artworkConfig?.slots && Array.isArray(item.artworkConfig.slots)
      ? item.artworkConfig.slots
      : [];

    if (rawSlots.length > 0) {
      const requiredSlots = rawSlots.filter((s: any) => {
        if (s.isRequired !== undefined) return Boolean(s.isRequired);
        if (s.required !== undefined) return Boolean(s.required);
        return status === 'REQUIRED';
      });

      if (requiredSlots.length > 0) {
        const allRequiredPresent = requiredSlots.every((slot: any, idx: number) => {
          const candidateKeys = [
            slot.slotKey,
            slot.id,
            slot.key,
            slot.label,
            String(idx),
            String(idx + 1),
          ].filter(Boolean);

          for (const k of candidateKeys) {
            const f = filesMap[k];
            if (f) {
              const hasUrl = Boolean(
                f.fileUrl ||
                f.storageKey ||
                (typeof f === 'string' && f.trim().length > 0)
              );
              if (hasUrl) return true;
            }
          }
          return false;
        });

        if (!allRequiredPresent) {
          if (requiredSlots.length === 1 && hasLegacySingleFile) {
            return false;
          }
          return true;
        }
        return false;
      }

      // Slots exist but none are explicitly marked isRequired
      if (status === 'REQUIRED') {
        const hasAnySlotFile = Object.values(filesMap).some((f: any) =>
          Boolean(f?.fileUrl || f?.storageKey || (typeof f === 'string' && f.trim().length > 0))
        );
        return !hasAnySlotFile && !hasLegacySingleFile;
      }

      return false;
    }

    // 4. Single artwork requirement (no slots configured)
    if (status === 'REQUIRED' || item.artworkRequired) {
      const hasAnySlotFile = Object.values(filesMap).some((f: any) =>
        Boolean(f?.fileUrl || f?.storageKey || (typeof f === 'string' && f.trim().length > 0))
      );
      return !hasLegacySingleFile && !hasAnySlotFile;
    }

    return false;
  };

  const hasMissingArtwork = useMemo(() => {
    return cartItems.some(isItemMissingArtwork);
  }, [cartItems]);

  const handleProceedToCheckout = () => {
    if (cartItems.length === 0) return;

    if (hasMissingArtwork) {
      alert('One or more items in your cart require artwork upload. Please upload the required artwork files before proceeding to checkout.');
      return;
    }

    // Preserve the complete cart with all configured items and financial breakdown
    const checkoutSession = {
      ...cartItems[0], // Backward-compatibility for any legacy single-item reader
      items: cartItems, // Authoritative array of all configured products
      paymentMode: cartPaymentMode,
      discountApplied,
      promoCode,
      subtotal,
      shippingFee: totalShipping,
      discountAmount,
      taxableAmount,
      taxAmount: gstAmount,
      grandTotal: totalAmount,
      advanceAmount: advanceAmountDue,
      balanceAmount: balanceAmountDue,
    };

    sessionStorage.setItem('pb2_active_cart', JSON.stringify(checkoutSession));

    if (user && user.role === 'CUSTOMER') {
      router.push('/checkout');
    } else {
      setIsAuthModalOpen(true);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-24 md:pb-16 w-full max-w-full overflow-x-hidden">
      {/* 1. Header & Navigation */}
      <div className="bg-white border-b border-slate-200 py-5 sm:py-6 px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-7xl space-y-3">
          <nav className="flex items-center gap-1.5 text-xs font-medium text-slate-500">
            <Link href="/" className="hover:text-black transition-colors">
              Home
            </Link>
            <span className="text-slate-400">/</span>
            <span className="text-slate-900 font-semibold">Shopping Cart</span>
          </nav>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-[#FFED00] flex items-center justify-center border border-black/10 shadow-xs shrink-0">
                <ShoppingBag className="h-5 w-5 text-black" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-lg sm:text-2xl font-black text-slate-950 tracking-tight">
                    Shopping Cart
                  </h1>
                  <span className="text-xs font-bold font-mono px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                    {cartItems.length} {cartItems.length === 1 ? 'item' : 'items'}
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                  Review your items and proceed to secure checkout.
                </p>
              </div>
            </div>

            <Link href="/products" className="self-start sm:self-auto">
              <button
                type="button"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:text-black bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Continue Shopping</span>
              </button>
            </Link>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8">
        {isLoading ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-8 space-y-4">
              {[1, 2].map((n) => (
                <div key={n} className="bg-white rounded-xl border border-slate-200 p-5 space-y-3 animate-pulse">
                  <div className="h-5 bg-slate-100 rounded w-1/3" />
                  <div className="h-16 bg-slate-50 rounded-lg w-full" />
                  <div className="h-8 bg-slate-100 rounded w-1/4" />
                </div>
              ))}
            </div>
            <div className="lg:col-span-4 bg-white rounded-xl border border-slate-200 p-5 space-y-3 animate-pulse">
              <div className="h-6 bg-slate-100 rounded w-1/2" />
              <div className="h-24 bg-slate-50 rounded w-full" />
              <div className="h-10 bg-slate-100 rounded w-full" />
            </div>
          </div>
        ) : cartItems.length === 0 ? (
          /* Empty State */
          <div className="bg-white rounded-2xl border border-slate-200/90 p-8 sm:p-12 text-center max-w-xl mx-auto shadow-2xs my-6 sm:my-10 space-y-6">
            <div className="w-16 h-16 mx-auto rounded-full bg-amber-50 border border-amber-200/80 flex items-center justify-center text-amber-600 shadow-2xs">
              <ShoppingBag className="h-8 w-8 stroke-[1.8] text-amber-500" />
            </div>

            <div className="space-y-1.5">
              <h2 className="text-lg sm:text-xl font-black text-slate-950">
                Your cart is empty
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto leading-relaxed">
                You haven't added any items to your cart yet. Browse our catalogue to configure and order custom prints.
              </p>
            </div>

            <div>
              <Link
                href="/products"
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#FFED00] hover:bg-[#F2E100] text-black font-bold text-xs sm:text-sm rounded-xl border border-black/10 shadow-xs transition-transform active:scale-95 cursor-pointer"
              >
                <span>Explore Products</span>
                <ArrowRight className="h-4 w-4 ml-0.5" />
              </Link>
            </div>

            {/* Quick Category Discover Pills */}
            <div className="pt-4 border-t border-slate-100 space-y-2.5">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block font-mono">
                POPULAR CATEGORIES
              </span>
              <div className="flex flex-wrap items-center justify-center gap-2">
                {POPULAR_CATEGORIES.map((cat) => (
                  <Link
                    key={cat.href}
                    href={cat.href}
                    className="px-3 py-1.5 bg-slate-50 hover:bg-slate-100 text-slate-700 hover:text-black text-xs font-semibold rounded-lg border border-slate-200 transition-colors"
                  >
                    {cat.name}
                  </Link>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Column: Cart Items List */}
            <div className="lg:col-span-8 space-y-4">
              {cartItems.map((item, idx) => {
                const itemQty = Number(item.quantity) || 1;
                const itemTotalPrice = Number(item.totalPrice) || 0;
                const unitPrice = item.unitPrice ? Number(item.unitPrice) : itemQty > 0 ? itemTotalPrice / itemQty : 0;

                return (
                  <div
                    key={idx}
                    className="bg-white rounded-xl border border-slate-200/90 p-4 sm:p-5 shadow-2xs hover:border-slate-300 transition-all space-y-3.5"
                  >
                    {/* Item Top: Title, Unit Price & Remove */}
                    <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-sm sm:text-base font-bold text-slate-900">
                            {item.productName || item.name || 'Custom Print Item'}
                          </h3>
                          {item.sku && (
                            <span className="text-[10px] font-mono font-bold text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200">
                              {item.sku}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2 text-xs text-slate-500 flex-wrap">
                          <span>
                            <strong>{itemQty.toLocaleString()} units</strong>
                            {unitPrice > 0 && ` (@ ₹${unitPrice.toFixed(2)}/unit)`}
                          </span>
                          <span className="text-slate-300">•</span>
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                            <Truck className="h-3 w-3" />
                            <span>Arrival: {getEstimatedDeliveryText(item.productionDays || 2).deliveryRange}</span>
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <span className="text-base sm:text-lg font-black text-slate-900 font-mono">
                          {formatCurrency(itemTotalPrice)}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeItem(idx)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-colors cursor-pointer"
                          title="Remove item"
                          aria-label="Remove item"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {/* Specifications & Artwork Status */}
                    <div className="space-y-2 text-xs">
                      {/* Configured Options Pills */}
                      {item.fieldValues && Object.keys(item.fieldValues).length > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {Object.entries(item.fieldValues).map(([k, v]: [string, any]) => (
                            <span
                              key={k}
                              className="inline-flex items-center gap-1 bg-slate-50 text-slate-700 px-2 py-1 rounded-md border border-slate-200 text-[11px]"
                            >
                              <span className="text-slate-500 capitalize">{k.replace(/([A-Z])/g, ' $1')}:</span>
                              <strong className="text-slate-900">{String(v)}</strong>
                            </span>
                          ))}
                        </div>
                      )}

                      {/* Artwork Status Pill */}
                      <div className="flex items-center gap-2 flex-wrap">
                        {item.artworkFiles && Object.keys(item.artworkFiles).length > 0 ? (
                          <div className="flex items-center gap-1.5 text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200 text-[11px] font-semibold">
                            <FileCheck className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                            <span>Artwork uploaded ({Object.keys(item.artworkFiles).length} files)</span>
                          </div>
                        ) : item.artworkFile ? (
                          <div className="flex items-center gap-1.5 text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200 text-[11px] font-semibold">
                            <FileCheck className="h-3.5 w-3.5 text-emerald-600 shrink-0" />
                            <span className="truncate max-w-[200px]">
                              {item.artworkFile.originalFileName || 'Artwork Ready'}
                            </span>
                          </div>
                        ) : isItemMissingArtwork(item) ? (
                          <div className="flex items-center gap-1.5 text-amber-900 bg-amber-50 px-2.5 py-1 rounded-lg border border-amber-200 text-[11px] font-bold">
                            <AlertTriangle className="h-3.5 w-3.5 text-amber-600 shrink-0" />
                            <span>Artwork upload required</span>
                          </div>
                        ) : null}

                        {item.selectedDesignService && (
                          <div className="flex items-center gap-1 text-amber-900 bg-amber-50 px-2.5 py-1 rounded-lg border border-amber-200 text-[11px] font-bold">
                            <Sparkles className="h-3 w-3 text-amber-600" />
                            <span>Design Service Included</span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Multi-Variant Line Breakdown if configured */}
                    {item.variantLines && item.variantLines.length > 0 && (
                      <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-1.5">
                        <div className="flex items-center justify-between text-[11px] font-bold text-slate-700">
                          <span>Variant Breakdown</span>
                          <span className="text-slate-500 font-mono">{item.quantity} Total Pcs</span>
                        </div>
                        <div className="divide-y divide-slate-200/60 text-xs">
                          {item.variantLines.map((vl: any, vIdx: number) => {
                            const comboStr = Object.entries(vl.combination || {})
                              .map(([k, v]) => `${k}: ${v}`)
                              .join(' • ');
                            return (
                              <div key={vIdx} className="py-1 flex items-center justify-between text-slate-700">
                                <span className="font-medium text-slate-800">{comboStr}</span>
                                <span className="font-mono text-slate-900 font-bold">
                                  {vl.quantity} pcs {vl.unitPrice ? `(@ ₹${Number(vl.unitPrice).toFixed(2)})` : ''}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Quantity Stepper Controller */}
                    <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-medium text-slate-500">Qty:</span>
                        {item.variantLines && item.variantLines.length > 0 ? (
                          <span className="px-2.5 py-1 text-xs font-mono font-bold text-slate-900 bg-slate-100 rounded-md border border-slate-200">
                            {item.quantity} pcs
                          </span>
                        ) : (
                          <div className="flex items-center border border-slate-200 rounded-lg overflow-hidden bg-white shadow-2xs">
                            <button
                              type="button"
                              onClick={() => updateQuantity(idx, Math.max(1, itemQty - 50))}
                              className="px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer transition-colors"
                              aria-label="Decrease quantity"
                            >
                              -
                            </button>
                            <span className="px-3 py-1 text-xs font-mono font-bold text-slate-900 border-x border-slate-200">
                              {itemQty}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateQuantity(idx, itemQty + 50)}
                              className="px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer transition-colors"
                              aria-label="Increase quantity"
                            >
                              +
                            </button>
                          </div>
                        )}
                      </div>

                      <span className="text-xs font-mono text-slate-600">
                        Subtotal: <strong className="text-slate-900">{formatCurrency(itemTotalPrice)}</strong>
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Right Column: Order Summary & Checkout */}
            <div className="lg:col-span-4 space-y-4">
              <div className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-2xs space-y-4">
                <h3 className="text-sm font-bold text-slate-900 border-b border-slate-100 pb-3">
                  Order Summary
                </h3>

                {/* Payment Option Selector */}
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-slate-500 uppercase tracking-wider block font-mono">
                    Payment Terms
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setCartPaymentMode('FULL');
                        const updated = cartItems.map((it) => ({ ...it, paymentMode: 'FULL' }));
                        setCartItems(updated);
                        localStorage.setItem('pb2_cart', JSON.stringify(updated));
                      }}
                      className={`p-2.5 rounded-lg border text-left transition-all cursor-pointer ${
                        cartPaymentMode === 'FULL'
                          ? 'border-slate-900 bg-amber-50/40 shadow-xs'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <span className="text-xs font-bold text-slate-900 block">100% Full</span>
                      <span className="text-[10px] text-slate-500 font-mono">Single payment</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setCartPaymentMode('SPLIT_50');
                        const updated = cartItems.map((it) => ({ ...it, paymentMode: 'SPLIT_50' }));
                        setCartItems(updated);
                        localStorage.setItem('pb2_cart', JSON.stringify(updated));
                      }}
                      className={`p-2.5 rounded-lg border text-left transition-all cursor-pointer ${
                        cartPaymentMode === 'SPLIT_50'
                          ? 'border-slate-900 bg-amber-50/40 shadow-xs'
                          : 'border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <span className="text-xs font-bold text-slate-900 block">50% Split</span>
                      <span className="text-[10px] text-amber-700 font-mono font-bold">50% now / 50% dispatch</span>
                    </button>
                  </div>
                </div>

                {/* Promo Code Form */}
                <form onSubmit={handleApplyPromo} className="flex gap-2 pt-1">
                  <input
                    type="text"
                    value={promoCode}
                    onChange={(e) => setPromoCode(e.target.value)}
                    placeholder="Coupon (e.g. SAVE5)"
                    className="flex-1 h-9 px-3 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-slate-900 uppercase font-mono font-semibold"
                  />
                  <button
                    type="submit"
                    className="px-3.5 h-9 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-lg transition-colors cursor-pointer"
                  >
                    Apply
                  </button>
                </form>

                {discountApplied && (
                  <div className="p-2 bg-emerald-50 border border-emerald-200 rounded-lg text-[11px] font-bold text-emerald-800 flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <Tag className="w-3.5 h-3.5 text-emerald-600" />
                      <span>5% Promo Applied (SAVE5)</span>
                    </span>
                    <span>-{formatCurrency(discountAmount)}</span>
                  </div>
                )}

                {/* Price Breakdown */}
                <div className="space-y-2 text-xs pt-1">
                  <div className="flex justify-between text-slate-600">
                    <span>Subtotal ({cartItems.length} {cartItems.length === 1 ? 'item' : 'items'})</span>
                    <span className="font-mono font-bold text-slate-900">{formatCurrency(subtotal)}</span>
                  </div>

                  {discountApplied && (
                    <div className="flex justify-between text-emerald-700 font-medium">
                      <span>Discount</span>
                      <span className="font-mono font-bold">-{formatCurrency(discountAmount)}</span>
                    </div>
                  )}

                  <div className="flex justify-between text-slate-600">
                    <span>Courier & Delivery Charge</span>
                    {totalShipping > 0 ? (
                      <span className="font-mono font-bold text-slate-900">+{formatCurrency(totalShipping)}</span>
                    ) : cartItems.some((it) => it.shippingSnapshot?.isFreeShippingApplied || (it.shippingSnapshot?.status === 'CALCULATED' && Number(it.shippingSnapshot?.finalShippingAmount) === 0)) ? (
                      <span className="font-mono font-bold text-emerald-700">FREE</span>
                    ) : (
                      <span className="font-mono font-medium text-amber-700 text-[11px] bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                        Calculated at checkout
                      </span>
                    )}
                  </div>

                  <div className="flex justify-between text-slate-600">
                    <span>GST (18% on Goods & Courier)</span>
                    <span className="font-mono font-bold text-slate-900">+{formatCurrency(gstAmount)}</span>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex justify-between items-baseline">
                    <div>
                      <span className="text-xs font-bold text-slate-700 block">
                        Total Amount
                      </span>
                      <span className="text-[10px] text-slate-400">Inclusive of all taxes & courier</span>
                    </div>
                    <span className="text-lg sm:text-xl font-black text-slate-950 font-mono">
                      {formatCurrency(totalAmount)}
                    </span>
                  </div>

                  {/* Split Milestone Breakdown Block */}
                  {isSplit && (
                    <div className="p-3 bg-amber-50/70 rounded-xl border border-amber-200/80 space-y-2 text-xs mt-2">
                      <div className="flex items-center justify-between text-[11px] font-bold text-amber-900">
                        <span>Deposit Due Today (50%):</span>
                        <span className="font-mono font-black text-slate-950 text-sm">
                          {formatCurrency(advanceAmountDue)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-slate-600 pt-1 border-t border-amber-200/60">
                        <span>Balance on Dispatch:</span>
                        <span className="font-mono font-bold text-slate-800">
                          {formatCurrency(balanceAmountDue)}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Missing Artwork Alert Banner */}
                {hasMissingArtwork && (
                  <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-xs text-amber-950 font-medium flex items-start gap-2">
                    <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold block">Artwork Upload Required</span>
                      <span className="text-[11px] text-amber-800 leading-tight block mt-0.5">
                        Please upload required artwork files for items in your cart to proceed.
                      </span>
                    </div>
                  </div>
                )}

                {/* Checkout Button */}
                <button
                  type="button"
                  disabled={hasMissingArtwork}
                  onClick={handleProceedToCheckout}
                  className={`w-full h-12 font-bold text-xs sm:text-sm rounded-xl border border-black/10 shadow-xs flex items-center justify-center gap-2 transition-transform active:scale-[0.99] cursor-pointer ${
                    hasMissingArtwork
                      ? 'bg-slate-200 text-slate-400 cursor-not-allowed border-slate-300 opacity-60'
                      : 'bg-[#FFED00] hover:bg-[#F2E100] text-black'
                  }`}
                >
                  {hasMissingArtwork ? (
                    <span className="flex items-center gap-1.5 font-bold">
                      <Lock className="h-4 w-4" />
                      <span>Upload Artwork to Proceed</span>
                    </span>
                  ) : (
                    <span>
                      {isSplit
                        ? `Proceed to Checkout (${formatCurrency(advanceAmountDue)} Due Today)`
                        : `Proceed to Checkout (${formatCurrency(totalAmount)})`}
                    </span>
                  )}
                  {!hasMissingArtwork && <ArrowRight className="h-4 w-4" />}
                </button>

                {/* Trust Badges */}
                <div className="pt-3 border-t border-slate-100 space-y-2 text-[11px] text-slate-500 font-medium">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span>100% Quality & Print Guarantee</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Truck className="h-4 w-4 text-sky-600 shrink-0" />
                    <span>Pan-India Delivery with Live Milestone Tracking</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Lock className="h-4 w-4 text-slate-500 shrink-0" />
                    <span>Secure SSL 256-bit Encrypted Checkout</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Customer Checkout Authentication Gate Modal */}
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
