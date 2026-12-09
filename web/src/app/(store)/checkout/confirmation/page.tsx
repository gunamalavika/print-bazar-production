'use client';

import React, { Suspense, useState, useEffect } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  CheckCircle2,
  Truck,
  ArrowRight,
  Copy,
  Check,
  ShoppingBag,
  FileCheck2,
  Package,
} from 'lucide-react';
import { Button } from '@/components/ui';
import { formatCurrency } from '@/lib/utils';
import { api } from '@/lib/api';

function ConfirmationContent() {
  const searchParams = useSearchParams();
  const orderNumber = searchParams.get('orderNumber') || '';
  const paymentMode = searchParams.get('paymentMode') || 'FULL';
  const rawPaid = searchParams.get('paid');
  const rawBalance = searchParams.get('balance');

  const isSplit = paymentMode === 'SPLIT_50';
  const [copied, setCopied] = useState(false);
  const [liveOrder, setLiveOrder] = useState<any>(null);

  useEffect(() => {
    let isMounted = true;
    async function loadOrder() {
      try {
        const data = await api.getOrder(orderNumber);
        if (isMounted && data) {
          setLiveOrder(data);
        }
      } catch {
        // Keep query-param display if unauthenticated guest order lookup restricts access
      }
    }
    if (orderNumber) {
      loadOrder();
    }
    return () => {
      isMounted = false;
    };
  }, [orderNumber]);

  const handleCopy = () => {
    navigator.clipboard?.writeText(orderNumber);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const totalAmount = rawPaid
    ? Number(rawPaid) + (rawBalance ? Number(rawBalance) : 0)
    : liveOrder?.totalAmount
    ? Number(liveOrder.totalAmount)
    : null;

  return (
    <div className="min-h-[80vh] bg-[#F8F8F8] py-10 sm:py-16 px-4 sm:px-6 w-full max-w-full overflow-x-hidden font-sans flex items-center justify-center">
      <div className="w-full max-w-lg space-y-5 sm:space-y-6">
        
        {/* Main Confirmation Card */}
        <div className="bg-white rounded-2xl border border-slate-200/90 p-6 sm:p-8 text-center shadow-xs space-y-5">
          
          {/* Success Icon */}
          <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-600 mx-auto shadow-2xs">
            <CheckCircle2 className="w-8 h-8 sm:w-9 sm:h-9 stroke-[2.5]" />
          </div>

          {/* Heading */}
          <div className="space-y-1.5">
            <h1 className="text-xl sm:text-2xl font-bold text-neutral-900 tracking-tight">
              Order Placed Successfully!
            </h1>
            <p className="text-sm sm:text-base text-neutral-600 max-w-sm mx-auto leading-relaxed">
              Thank you for printing with PrintBazaar. A confirmation has been sent to your registered email.
            </p>
          </div>

          {/* Order Number Box */}
          <div className="inline-flex items-center gap-2.5 bg-slate-50 border border-slate-200 rounded-xl px-4 py-2 text-sm sm:text-base">
            <span className="text-slate-500 font-medium text-xs sm:text-sm">Order ID:</span>
            <span className="font-mono font-bold text-slate-900 text-sm sm:text-base">{orderNumber}</span>
            <button
              type="button"
              onClick={handleCopy}
              className="ml-1 text-slate-600 hover:text-black transition-colors cursor-pointer flex items-center gap-1 text-xs font-bold"
              title="Copy Order ID"
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4 text-emerald-600" />
                  <span className="text-emerald-700">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>

          {/* Order Details Grid */}
          <div className="bg-slate-50 rounded-xl border border-slate-200/80 p-4 text-xs sm:text-sm text-left divide-y divide-slate-200/60 space-y-2">
            <div className="flex items-center justify-between py-1 first:pt-0">
              <span className="text-slate-600">Payment Status</span>
              <span className="font-bold text-emerald-700 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                {isSplit ? '50% Advance Paid' : 'Paid in Full'}
              </span>
            </div>

            {totalAmount !== null && (
              <div className="flex items-center justify-between py-2">
                <span className="text-slate-600">Total Order Value</span>
                <span className="font-mono font-bold text-slate-950 text-sm sm:text-base">
                  {formatCurrency(totalAmount)}
                </span>
              </div>
            )}

            {isSplit && rawBalance && (
              <div className="flex items-center justify-between py-2 text-amber-950">
                <span className="font-medium">Due on Pickup / Delivery</span>
                <span className="font-mono font-bold text-sm">{formatCurrency(Number(rawBalance))}</span>
              </div>
            )}

            <div className="flex items-center justify-between py-2 last:pb-0">
              <span className="text-slate-600">Estimated Dispatch</span>
              <span className="font-bold text-slate-900">Within 24–48 hours</span>
            </div>
          </div>

          {/* Compact 3-Step Milestone */}
          <div className="pt-2 border-t border-slate-100">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-2.5 text-center">
              Next Steps
            </span>
            <div className="grid grid-cols-3 gap-2.5 text-center text-xs sm:text-sm">
              <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200/70 space-y-1">
                <FileCheck2 className="w-5 h-5 text-emerald-600 mx-auto" />
                <span className="font-bold text-slate-900 block leading-tight">1. Proof Check</span>
              </div>
              <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200/70 space-y-1">
                <Package className="w-5 h-5 text-amber-600 mx-auto" />
                <span className="font-bold text-slate-900 block leading-tight">2. Printing</span>
              </div>
              <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-200/70 space-y-1">
                <Truck className="w-5 h-5 text-sky-600 mx-auto" />
                <span className="font-bold text-slate-900 block leading-tight">3. Dispatch</span>
              </div>
            </div>
          </div>

          {/* Simple Action Buttons */}
          <div className="pt-2 flex flex-col sm:flex-row items-center gap-3">
            <Link href={`/tracking/${orderNumber}`} className="w-full sm:flex-1">
              <Button
                variant="primary"
                size="md"
                className="w-full h-11 bg-[#F4C41C] hover:bg-[#E0B212] text-black font-bold text-xs sm:text-sm rounded-[8px] border border-neutral-300 shadow-xs flex items-center justify-center gap-1.5"
              >
                <Truck className="w-4 h-4 mr-1" />
                <span>Track Order</span>
                <ArrowRight className="w-4 h-4 ml-1" />
              </Button>
            </Link>

            <Link href="/products" className="w-full sm:flex-1">
              <Button
                variant="outline"
                size="md"
                className="w-full h-11 bg-white hover:bg-slate-50 text-slate-800 font-bold text-xs sm:text-sm rounded-[8px] border border-slate-300 shadow-xs flex items-center justify-center gap-1.5"
              >
                <ShoppingBag className="w-4 h-4 mr-1 text-slate-600" />
                <span>Continue Shopping</span>
              </Button>
            </Link>
          </div>

        </div>

        {/* Short Help Note */}
        <p className="text-center text-xs sm:text-sm text-neutral-500">
          Need assistance? Email{' '}
          <a href="mailto:support@printbazaar.com" className="text-neutral-800 underline font-semibold hover:text-black">
            support@printbazaar.com
          </a>
        </p>

      </div>
    </div>
  );
}

export default function ConfirmationPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[70vh] bg-[#F8F8F8] flex items-center justify-center font-sans">
          <p className="text-sm font-semibold text-slate-600">Loading confirmation...</p>
        </div>
      }
    >
      <ConfirmationContent />
    </Suspense>
  );
}
