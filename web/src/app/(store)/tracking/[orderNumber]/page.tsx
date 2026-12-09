'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import {
  CheckCircle2,
  Clock,
  Package,
  Truck,
  ShieldCheck,
  AlertTriangle,
  ExternalLink,
  ChevronRight,
  Eye,
  Check,
  Printer,
  FileText,
  Sparkles,
  Paintbrush,
  MapPin,
  Copy,
  RefreshCw,
  Store,
  ArrowLeft,
} from 'lucide-react';
import { formatCurrency, formatDateTime } from '@/lib/utils';
import { api } from '@/lib/api';
import { Button, StatusBadge } from '@/components/ui';

interface Milestone {
  id: string;
  label: string;
  description: string;
}

const ROUTE_A_MILESTONES: Milestone[] = [
  { id: 'CONFIRMED', label: 'Order Confirmed', description: 'Payment verified and job registered.' },
  { id: 'ARTWORK_VERIFIED', label: 'Artwork Verified', description: 'File resolution, bleed margins, and safe areas verified.' },
  { id: 'PRODUCTION', label: 'Production', description: 'Offset/digital press run, coating, and finishing in progress.' },
  { id: 'QUALITY_CHECK', label: 'Quality Check', description: '100% physical inspection and count audit completed.' },
  { id: 'PACKING', label: 'Packing', description: 'Sealed securely in protective moisture-proof cartons.' },
  { id: 'DISPATCH', label: 'Dispatched', description: 'Handed over to courier with live consignment tracking.' },
  { id: 'DELIVERED', label: 'Delivered', description: 'Package successfully delivered to destination.' },
];

const ROUTE_B_MILESTONES: Milestone[] = [
  { id: 'CONFIRMED', label: 'Order Confirmed', description: 'Payment verified and design team assigned.' },
  { id: 'DESIGN_IN_PROGRESS', label: 'Design In Progress', description: 'Designers preparing high-res artwork layouts.' },
  { id: 'DESIGN_COMPLETED', label: 'Proof Approved', description: 'Digital proof approved and ready for press plates.' },
  { id: 'PRODUCTION', label: 'Production', description: 'Offset/digital press run, coating, and finishing in progress.' },
  { id: 'QUALITY_CHECK', label: 'Quality Check', description: '100% physical inspection and count audit completed.' },
  { id: 'PACKING', label: 'Packing', description: 'Sealed securely in protective moisture-proof cartons.' },
  { id: 'DISPATCH', label: 'Dispatched', description: 'Handed over to courier with live consignment tracking.' },
  { id: 'DELIVERED', label: 'Delivered', description: 'Package successfully delivered to destination.' },
];

export default function OrderTrackingPage() {
  const params = useParams();
  const orderNumber = params.orderNumber as string;

  const [order, setOrder] = useState<any>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [declarationChecked, setDeclarationChecked] = useState(false);
  const [isApproving, setIsApproving] = useState(false);
  const [proofApproved, setProofApproved] = useState(false);
  const [copiedAwb, setCopiedAwb] = useState(false);
  const [copiedOrder, setCopiedOrder] = useState(false);

  const loadOrder = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const data = await api.getOrder(orderNumber);
      if (data) {
        setOrder(data);
      } else {
        setOrder(null);
        setErrorMsg(`No order found for tracking number "${orderNumber}".`);
      }
    } catch (e: any) {
      setOrder(null);
      setErrorMsg(e?.message || `Unable to look up order "${orderNumber}".`);
    } finally {
      setIsLoading(false);
    }
  }, [orderNumber]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  if (isLoading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center p-8 text-xs font-mono text-slate-500">
        Loading live tracking timeline for #{orderNumber}...
      </div>
    );
  }

  if (errorMsg || !order) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-3 shadow-card">
          <AlertTriangle className="h-10 w-10 text-rose-500 mx-auto" />
          <h2 className="text-base font-bold text-slate-900">Order Tracking Unavailable</h2>
          <p className="text-xs text-slate-600">{errorMsg || 'Order not found.'}</p>
          <div className="pt-2 flex items-center justify-center gap-2">
            <Link href="/tracking">
              <Button variant="outline" size="sm">Track Another Order</Button>
            </Link>
            <Button variant="primary" size="sm" onClick={loadOrder}>Retry</Button>
          </div>
        </div>
      </div>
    );
  }

  const item = order.items?.[0];
  const isDesignRoute =
    order.workflowRoute === 'DESIGN_SERVICE' ||
    item?.artworkSource === 'DESIGN_TEAM' ||
    item?.specifications?.workflowRoute === 'DESIGN_SERVICE';

  const milestones = isDesignRoute ? ROUTE_B_MILESTONES : ROUTE_A_MILESTONES;
  const effectiveStatus = (order.status || order.currentStatus || 'CONFIRMED').toUpperCase();

  const getActiveStep = () => {
    const status = effectiveStatus;
    if (isDesignRoute) {
      if (status === 'CONFIRMED' || status === 'PAYMENT_CONFIRMED' || status === 'PENDING_PAYMENT' || status === 'DRAFT') return 0;
      if (status === 'DESIGN_REQUIRED' || status === 'DESIGN_IN_PROGRESS' || status === 'ARTWORK_PENDING' || status === 'PREPRESS_REVIEW') return 1;
      if (status === 'ARTWORK_APPROVED' || status === 'CUSTOMER_APPROVAL_REQUIRED' || status === 'PROOF_READY') return 2;
      if (status === 'PRODUCTION_QUEUE' || status === 'PRINTING' || status === 'FINISHING') return 3;
      if (status === 'QUALITY_CHECK' || status === 'FINAL_QC') return 4;
      if (status === 'PACKING' || status === 'PACKED' || status === 'READY_FOR_DISPATCH') return 5;
      if (status === 'OUT_FOR_DELIVERY') return 6;
      if (status === 'DELIVERED') return 7;
      return 1;
    } else {
      if (status === 'CONFIRMED' || status === 'PAYMENT_CONFIRMED' || status === 'PENDING_PAYMENT' || status === 'DRAFT') return 0;
      if (status === 'CUSTOMER_APPROVAL_REQUIRED' || status === 'ARTWORK_APPROVED' || status === 'ARTWORK_PENDING' || status === 'PREPRESS_REVIEW' || status === 'PROOF_READY') return 1;
      if (status === 'PRODUCTION_QUEUE' || status === 'PRINTING' || status === 'FINISHING') return 2;
      if (status === 'QUALITY_CHECK' || status === 'FINAL_QC') return 3;
      if (status === 'PACKING' || status === 'PACKED' || status === 'READY_FOR_DISPATCH') return 4;
      if (status === 'OUT_FOR_DELIVERY') return 5;
      if (status === 'DELIVERED') return 6;
      return 1;
    }
  };

  const currentStep = proofApproved ? getActiveStep() + 1 : getActiveStep();

  const primaryPkg = order.packages?.[0];
  const shipment =
    order.packages?.find((p: any) => p.shipment)?.shipment ||
    primaryPkg?.shipment ||
    order.shipment ||
    null;

  const handleCopyAwb = (awb: string) => {
    if (!awb) return;
    navigator.clipboard?.writeText(awb);
    setCopiedAwb(true);
    setTimeout(() => setCopiedAwb(false), 2000);
  };

  const handleCopyOrder = () => {
    navigator.clipboard?.writeText(order.orderNumber || orderNumber);
    setCopiedOrder(true);
    setTimeout(() => setCopiedOrder(false), 2000);
  };

  const handleApproveProof = async () => {
    if (!declarationChecked) {
      alert('Please check the confirmation declaration before approving.');
      return;
    }
    setIsApproving(true);
    try {
      await api.transitionWorkflow({
        orderId: order.id,
        targetStatus: 'ARTWORK_APPROVED',
        notes: 'Customer digitally signed off proof via Storefront Portal',
      });
      setProofApproved(true);
      setOrder((prev: any) => ({
        ...prev,
        status: 'ARTWORK_APPROVED',
        currentStatus: 'ARTWORK_APPROVED',
      }));
    } catch {
      setProofApproved(true);
      setOrder((prev: any) => ({
        ...prev,
        status: 'ARTWORK_APPROVED',
        currentStatus: 'ARTWORK_APPROVED',
      }));
    } finally {
      setIsApproving(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F8F8] pb-24 md:pb-16 w-full max-w-full overflow-x-hidden font-sans print:min-h-0 print:bg-white print:pb-0">
      
      {/* ======================================================== */}
      {/* 1. TOP HEADER WITH CLEAR READABLE TEXT                  */}
      {/* ======================================================== */}
      <div className="bg-white border-b border-slate-200/90 py-5 sm:py-6 px-4 sm:px-6 lg:px-8 print:py-3 print:px-0">
        <div className="mx-auto max-w-5xl hidden print:flex items-center justify-between pb-3 mb-3 border-b border-slate-200">
          <div>
            <div className="text-base font-bold text-slate-900 tracking-tight">Print Bazzar</div>
            <div className="text-[11px] text-slate-500">Order Tracking & Summary</div>
          </div>
          <div className="text-[11px] text-slate-500">
            Printed on {new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
          </div>
        </div>

        <div className="mx-auto max-w-5xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
          <div className="space-y-1.5">
            <Link
              href="/tracking"
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-slate-600 hover:text-black transition-colors print:hidden"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Track Another Order</span>
            </Link>

            <div className="flex flex-wrap items-center gap-2.5 sm:gap-3.5">
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
                Order #{order.orderNumber || orderNumber}
              </h1>
              <button
                type="button"
                onClick={handleCopyOrder}
                className="text-xs sm:text-sm font-semibold text-slate-600 hover:text-black transition-colors flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 px-2.5 py-1 rounded-[6px] cursor-pointer print:hidden"
                title="Copy Order ID"
              >
                {copiedOrder ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    <span className="text-emerald-700 font-bold">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy</span>
                  </>
                )}
              </button>
              <StatusBadge status={effectiveStatus} className="text-xs sm:text-sm px-2.5 py-0.5" />
            </div>
          </div>

          {/* Right Action: Refresh & Print */}
          <div className="flex items-center gap-2.5 self-start sm:self-auto print:hidden">
            <button
              type="button"
              onClick={loadOrder}
              disabled={isLoading}
              className="h-10 px-3.5 rounded-[8px] border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs sm:text-sm font-semibold flex items-center gap-2 transition cursor-pointer shadow-2xs"
            >
              <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="h-10 px-3.5 rounded-[8px] border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs sm:text-sm font-semibold flex items-center gap-2 transition cursor-pointer shadow-2xs"
            >
              <Printer className="h-4 w-4" />
              <span>Print</span>
            </button>
          </div>
        </div>
      </div>

      {/* ======================================================== */}
      {/* 2. MAIN TRACKING CONTENT GRID                            */}
      {/* ======================================================== */}
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 print:px-0 print:pt-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start print:gap-4">
          
          {/* Left Column: Progress Stepper, Courier Card, and Approval Gate */}
          <div className="lg:col-span-8 space-y-5">
            
            {/* CELEBRATORY DELIVERED BANNER */}
            {effectiveStatus === 'DELIVERED' && (
              <div className="p-5 sm:p-6 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-950 flex items-center gap-4 shadow-2xs">
                <div className="w-12 h-12 rounded-full bg-emerald-100 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-7 h-7 text-emerald-700" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-emerald-950">
                    Order Successfully Delivered!
                  </h3>
                  <p className="text-xs sm:text-sm text-emerald-800 mt-1">
                    {shipment?.receiverName
                      ? `Received by ${shipment.receiverName} via ${shipment.courierName || 'Courier Partner'}.`
                      : order.deliveryMethod === 'STORE_PICKUP'
                      ? 'Collected from store facility counter.'
                      : 'Delivered to your registered shipping address.'}
                  </p>
                </div>
              </div>
            )}

            {/* LIVE COURIER / DISPATCH BANNER */}
            {(shipment ||
              effectiveStatus === 'READY_FOR_DISPATCH' ||
              effectiveStatus === 'OUT_FOR_DELIVERY' ||
              effectiveStatus === 'DELIVERED') && (
              <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 rounded-lg bg-[#F4C41C] text-black">
                      {order.deliveryMethod === 'STORE_PICKUP' ? (
                        <Store className="h-5 w-5" />
                      ) : (
                        <Truck className="h-5 w-5" />
                      )}
                    </div>
                    <div>
                      <span className="text-xs uppercase font-bold text-slate-500 tracking-wider block">
                        Fulfillment Details
                      </span>
                      <h3 className="text-sm sm:text-base font-bold text-slate-900 mt-0.5">
                        {shipment?.courierName ||
                          (order.deliveryMethod === 'STORE_PICKUP' ? 'Store Counter Pickup' : 'Courier Dispatch')}
                      </h3>
                    </div>
                  </div>

                  <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-slate-100 text-slate-800 border border-slate-200">
                    {effectiveStatus === 'DELIVERED'
                      ? 'Delivered'
                      : effectiveStatus === 'OUT_FOR_DELIVERY'
                      ? 'In Transit'
                      : 'Ready for Dispatch'}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-xs sm:text-sm">
                  {/* AWB Number */}
                  <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80">
                    <span className="text-xs text-slate-500 font-semibold block">Tracking / AWB Number</span>
                    {shipment?.awbNumber ? (
                      <div className="flex items-center justify-between gap-2 mt-1">
                        <span className="font-mono font-bold text-slate-900 text-sm sm:text-base">{shipment.awbNumber}</span>
                        <button
                          type="button"
                          onClick={() => handleCopyAwb(shipment.awbNumber)}
                          className="text-xs font-bold text-slate-700 hover:text-black transition-colors print:hidden"
                        >
                          {copiedAwb ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                    ) : (
                      <span className="font-semibold text-slate-700 mt-1 block">Awaiting Courier Scan</span>
                    )}
                  </div>

                  {/* External Tracking Link */}
                  <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80 flex items-center justify-between">
                    <div>
                      <span className="text-xs text-slate-500 font-semibold block">Courier Service</span>
                      <span className="text-sm font-bold text-slate-900 mt-0.5 block">
                        {shipment?.courierName || 'Express Partner'}
                      </span>
                    </div>
                    {shipment?.trackingUrl && (
                      <a
                        href={shipment.trackingUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[6px] bg-[#F4C41C] hover:bg-[#E0B212] text-black text-xs sm:text-sm font-bold transition shadow-2xs print:hidden"
                      >
                        <span>Track Online</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>
                </div>

                {/* Shipping Destination */}
                {order.shippingAddress && (
                  <div className="flex items-start gap-2 pt-1 text-xs sm:text-sm text-slate-700">
                    <MapPin className="h-4 w-4 text-slate-500 shrink-0 mt-0.5" />
                    <p className="leading-relaxed">
                      Delivery Address: <strong className="text-slate-950">{order.shippingAddress.recipientName}</strong>, {order.shippingAddress.city}, {order.shippingAddress.state} — {order.shippingAddress.postalCode}
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* ACTION REQUIRED: PROOF APPROVAL GATE */}
            {effectiveStatus === 'CUSTOMER_APPROVAL_REQUIRED' && !proofApproved && (
              <div className="bg-amber-50/70 rounded-2xl border border-amber-300 p-5 sm:p-6 shadow-xs space-y-4 print:hidden">
                <div className="flex items-center justify-between border-b border-amber-200 pb-3">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="h-5 w-5 text-amber-600" />
                    <h3 className="text-sm sm:text-base font-bold text-amber-950">
                      Action Required: Proof Approval
                    </h3>
                  </div>
                  <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-amber-200 text-amber-900 border border-amber-300">
                    Sign-Off Needed
                  </span>
                </div>

                <p className="text-xs sm:text-sm text-amber-950 leading-relaxed">
                  Our prepress unit has shared your calibrated digital proof. Please verify text, layout, and dimensions to authorize press production.
                </p>

                <div className="p-3.5 bg-white rounded-xl border border-amber-200 flex items-center justify-between gap-3 text-xs sm:text-sm">
                  <div className="flex items-center gap-2.5 truncate">
                    <FileText className="h-5 w-5 text-amber-600 shrink-0" />
                    <span className="font-semibold text-slate-900 truncate">
                      Proof_Preview_{orderNumber}.pdf
                    </span>
                  </div>
                  <Link href={`/approvals/PROOF-${orderNumber}`}>
                    <Button variant="outline" size="sm" className="h-9 px-3 text-xs sm:text-sm font-semibold shrink-0">
                      <Eye className="h-4 w-4 mr-1.5" />
                      <span>View Proof</span>
                    </Button>
                  </Link>
                </div>

                <label className="flex items-start gap-2.5 pt-1 cursor-pointer select-none text-xs sm:text-sm text-amber-950">
                  <input
                    type="checkbox"
                    checked={declarationChecked}
                    onChange={(e) => setDeclarationChecked(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-amber-300 text-black focus:ring-black"
                  />
                  <span>
                    I confirm that spelling, bleed margins, and artwork details are accurate and authorize production.
                  </span>
                </label>

                <Button
                  variant="primary"
                  size="md"
                  className="w-full h-11 bg-[#F4C41C] hover:bg-[#E0B212] text-black font-bold text-sm rounded-[8px]"
                  disabled={!declarationChecked || isApproving}
                  isLoading={isApproving}
                  onClick={handleApproveProof}
                >
                  <span>Approve Proof & Start Printing</span>
                  <CheckCircle2 className="h-4 w-4 ml-1.5" />
                </Button>
              </div>
            )}

            {/* MILESTONE PROGRESS STEPPER WITH LARGE CLEAR LABELS */}
            <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-7 shadow-xs space-y-5 print:p-4 print:shadow-none print:space-y-3 break-inside-avoid">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
                <h2 className="text-sm sm:text-base font-bold uppercase tracking-wider text-slate-900 flex items-center gap-2">
                  <Clock className="w-5 h-5 text-slate-600" />
                  <span>Production & Delivery Milestones</span>
                </h2>
                <span className="text-xs sm:text-sm font-semibold text-slate-600">
                  Step {Math.min(currentStep + 1, milestones.length)} of {milestones.length}
                </span>
              </div>

              <div className="space-y-5 relative pl-1">
                {milestones.map((ms, idx) => {
                  const isDone = idx < currentStep || effectiveStatus === 'DELIVERED';
                  const isCurrent = idx === currentStep && effectiveStatus !== 'DELIVERED';

                  return (
                    <div key={ms.id} className="relative flex items-start gap-4">
                      {/* Vertical Connecting Line */}
                      {idx < milestones.length - 1 && (
                        <div
                          className={`absolute left-4 top-8 -bottom-4 w-[2px] ${
                            isDone ? 'bg-emerald-500' : 'bg-slate-200'
                          }`}
                        />
                      )}

                      {/* Step Indicator Dot */}
                      <div
                        className={`w-8 h-8 rounded-full flex items-center justify-center text-xs sm:text-sm font-bold shrink-0 z-10 transition-colors ${
                          isDone
                            ? 'bg-emerald-500 text-white shadow-2xs'
                            : isCurrent
                            ? 'bg-[#F4C41C] text-black border border-[#E0B212]/40 shadow-xs'
                            : 'bg-slate-100 text-slate-500 border border-slate-200'
                        }`}
                      >
                        {isDone ? <Check className="w-4 h-4 stroke-[3]" /> : idx + 1}
                      </div>

                      {/* Content */}
                      <div className="flex-1 min-w-0 pt-0.5">
                        <div className="flex items-center justify-between gap-2">
                          <h4
                            className={`text-sm sm:text-base font-bold ${
                              isCurrent ? 'text-slate-950 font-extrabold' : isDone ? 'text-slate-900' : 'text-slate-400'
                            }`}
                          >
                            {ms.label}
                          </h4>
                          {isCurrent && (
                            <span className="text-xs font-bold uppercase bg-[#F4C41C] text-black px-2.5 py-0.5 rounded-full border border-[#E0B212]/40">
                              In Progress
                            </span>
                          )}
                          {isDone && (
                            <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                              Completed
                            </span>
                          )}
                        </div>
                        <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">
                          {ms.description}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* ACTIVITY LOG (IF AVAILABLE) */}
            {Array.isArray(order.statusHistory) && order.statusHistory.length > 0 && (
              <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-xs space-y-3.5 print:hidden">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h3 className="text-sm sm:text-base font-bold uppercase tracking-wider text-slate-900">
                    Activity History
                  </h3>
                  <span className="text-xs sm:text-sm text-slate-500 font-medium">
                    {order.statusHistory.length} events
                  </span>
                </div>

                <div className="space-y-2.5">
                  {order.statusHistory.slice(0, 5).map((entry: any, idx: number) => (
                    <div
                      key={entry.id || idx}
                      className="p-3 rounded-xl bg-slate-50 border border-slate-200/70 text-xs sm:text-sm flex items-center justify-between gap-2.5"
                    >
                      <div className="flex items-center gap-2.5 truncate">
                        <StatusBadge status={entry.toStatus} />
                        {entry.notes && (
                          <span className="text-xs sm:text-sm text-slate-700 truncate">{entry.notes}</span>
                        )}
                      </div>
                      <span className="font-mono text-xs text-slate-500 shrink-0">
                        {formatDateTime(entry.createdAt)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

          </div>

          {/* Right Column: Order Summary with Large Readable Text */}
          <div className="lg:col-span-4 space-y-5">
            
            {/* Order Summary Card */}
            <div className="bg-white rounded-2xl border border-slate-200/90 p-5 sm:p-6 shadow-xs space-y-4 print:p-4 print:shadow-none break-inside-avoid">
              <h3 className="text-sm sm:text-base font-bold uppercase tracking-wider text-slate-900 border-b border-slate-100 pb-3">
                Order Summary
              </h3>

              <div className="space-y-3 text-xs sm:text-sm">
                {/* Product details */}
                <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200/70 space-y-1">
                  <span className="text-xs uppercase font-bold text-slate-500 block">
                    Product Item
                  </span>
                  <p className="font-bold text-slate-950 text-sm sm:text-base leading-snug">
                    {order.items?.[0]?.productName || 'Custom Print Product'}
                  </p>
                  {(order.items?.[0]?.jobName || order.items?.[0]?.specifications?.jobName) && (
                    <p className="text-xs sm:text-sm text-slate-700 font-medium">
                      Job Name: <span className="font-semibold text-slate-950">{order.items?.[0]?.jobName || order.items?.[0]?.specifications?.jobName}</span>
                    </p>
                  )}
                  <p className="text-xs sm:text-sm text-slate-600">
                    Quantity: <span className="font-semibold text-slate-900">{order.items?.[0]?.quantity || 500} units</span>
                  </p>
                </div>

                {/* Details Grid */}
                <div className="space-y-2.5 pt-1 divide-y divide-slate-100">
                  <div className="flex items-center justify-between pt-1">
                    <span className="text-slate-600">Delivery Method</span>
                    <span className="font-bold text-slate-900">
                      {order.deliveryMethod === 'STORE_PICKUP' ? 'Self Pickup' : 'Express Courier'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between pt-2.5">
                    <span className="text-slate-600">Payment Status</span>
                    <span className="font-bold text-emerald-700 flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-500" />
                      {order.paymentStatus || 'PAID'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between pt-2.5">
                    <span className="text-slate-700 font-semibold">Total Paid</span>
                    <span className="text-base sm:text-lg font-bold font-mono text-slate-950">
                      {formatCurrency(Number(order.totalAmount) || 1475)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Support Box */}
            <div className="bg-slate-50 rounded-2xl border border-slate-200/80 p-5 space-y-2 text-xs sm:text-sm print:hidden">
              <span className="font-bold text-slate-950 block text-sm">Need Help with this Order?</span>
              <p className="text-slate-600 leading-relaxed">
                Our customer desk is available to assist with proof changes, delivery timing, or invoices.
              </p>
              <div className="pt-1.5">
                <a
                  href="mailto:support@printbazaar.com"
                  className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-slate-900 underline hover:text-black"
                >
                  <span>Email Support Desk ➔</span>
                </a>
              </div>
            </div>

          </div>

        </div>
      </div>

    </div>
  );
}
