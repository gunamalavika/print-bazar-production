'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Truck, Search, ArrowRight, ShieldCheck, Clock } from 'lucide-react';
import { Button } from '@/components/ui';

export default function TrackingLandingPage() {
  const [orderNumber, setOrderNumber] = useState('');
  const [recentOrder, setRecentOrder] = useState<string | null>(null);
  const router = useRouter();

  // Pick up recent order number if stored
  useEffect(() => {
    try {
      const activeCart = sessionStorage.getItem('pb2_active_cart');
      if (activeCart) {
        const parsed = JSON.parse(activeCart);
        if (parsed?.orderNumber) {
          setRecentOrder(parsed.orderNumber);
        }
      }
    } catch {
      // ignore
    }
  }, []);

  const handleTrack = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = orderNumber.trim();
    if (trimmed) {
      router.push(`/tracking/${encodeURIComponent(trimmed)}`);
    }
  };

  return (
    <div className="min-h-[75vh] bg-[#F8F8F8] flex items-center justify-center py-12 sm:py-16 px-4 sm:px-6 w-full max-w-full overflow-x-hidden font-sans">
      <div className="max-w-md w-full space-y-5 sm:space-y-6">
        
        {/* Main Tracking Card */}
        <div className="bg-white p-6 sm:p-8 rounded-2xl border border-slate-200/90 shadow-xs text-center space-y-5">
          {/* Circular Icon */}
          <div className="mx-auto w-16 h-16 rounded-full bg-[#F4C41C] flex items-center justify-center shadow-2xs border border-[#E0B212]/40">
            <Truck className="w-8 h-8 text-black stroke-[2.2]" />
          </div>
          
          <div className="space-y-1.5">
            <h1 className="text-2xl sm:text-3xl font-bold text-neutral-900 tracking-tight">
              Track Your Order
            </h1>
            <p className="text-sm sm:text-base text-neutral-600 max-w-sm mx-auto leading-relaxed">
              Enter your order number or tracking ID to view live production, packaging, and courier dispatch updates.
            </p>
          </div>

          <form onSubmit={handleTrack} className="space-y-3.5 pt-1">
            <div className="relative">
              <input
                type="text"
                value={orderNumber}
                onChange={(e) => setOrderNumber(e.target.value)}
                placeholder="e.g. PB-2026-0001"
                required
                className="w-full h-12 px-4 pl-11 text-sm sm:text-base bg-slate-50 border border-slate-300 rounded-[8px] focus:outline-none focus:border-black focus:bg-white text-slate-900 placeholder:text-slate-400 font-mono font-medium transition-colors"
              />
              <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              className="w-full h-12 bg-[#F4C41C] hover:bg-[#E0B212] text-black font-bold text-sm sm:text-base rounded-[8px] border border-neutral-300 shadow-xs flex items-center justify-center gap-2"
            >
              <span>Track Order Status</span>
              <ArrowRight className="w-4 h-4 sm:w-5 sm:h-5" />
            </Button>
          </form>

          {/* Shortcut to recent order if present */}
          {recentOrder && (
            <div className="pt-1">
              <button
                type="button"
                onClick={() => router.push(`/tracking/${encodeURIComponent(recentOrder)}`)}
                className="text-xs sm:text-sm text-amber-900 hover:text-black font-semibold underline cursor-pointer inline-flex items-center gap-1"
              >
                <span>View Recent Order (#{recentOrder})</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Quick Info Grid */}
          <div className="pt-4 border-t border-slate-100 grid grid-cols-2 gap-3 text-left text-xs sm:text-sm text-slate-600">
            <div className="flex items-start gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200/70">
              <Clock className="w-4 h-4 text-slate-700 shrink-0 mt-0.5" />
              <span className="leading-tight">Live milestones from proof to delivery</span>
            </div>
            <div className="flex items-start gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200/70">
              <ShieldCheck className="w-4 h-4 text-slate-700 shrink-0 mt-0.5" />
              <span className="leading-tight">Real-time courier sync & delivery updates</span>
            </div>
          </div>
        </div>

        {/* Back Link */}
        <div className="text-center text-xs sm:text-sm text-slate-500">
          <Link href="/products" className="hover:text-black transition-colors font-medium">
            ← Back to All Products
          </Link>
        </div>

      </div>
    </div>
  );
}
