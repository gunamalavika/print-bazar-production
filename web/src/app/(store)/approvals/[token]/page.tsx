'use client';

import React, { use, useState, useEffect } from 'react';
import Link from 'next/link';
import {
  CheckCircle2,
  AlertCircle,
  Printer,
  MessageSquare,
  FileText,
  ExternalLink,
} from 'lucide-react';
import { Button } from '@/components/ui';
import { api, resolveImageUrl } from '@/lib/api';

export default function ProofApprovalWorkspacePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const resolvedParams = use(params);
  const token = decodeURIComponent(resolvedParams.token || '');

  const [order, setOrder] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [approved, setApproved] = useState(false);
  const [revisionRequested, setRevisionRequested] = useState(false);
  const [revisionReason, setRevisionReason] = useState('');
  const [declarationChecked, setDeclarationChecked] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    let active = true;
    async function loadProofOrder() {
      if (!token) {
        setErrorMsg('Missing proof reference token.');
        setIsLoading(false);
        return;
      }
      setIsLoading(true);
      setErrorMsg(null);
      try {
        const data = await api.getOrder(token);
        if (!active) return;
        if (data) {
          setOrder(data);
        } else {
          setErrorMsg(`No order or digital proof found for "${token}".`);
        }
      } catch (err: any) {
        if (!active) return;
        setErrorMsg(err?.message || `Unable to load digital proof "${token}".`);
      } finally {
        if (active) setIsLoading(false);
      }
    }
    loadProofOrder();
    return () => {
      active = false;
    };
  }, [token]);

  const primaryItem = order?.items?.[0];
  const latestArtwork =
    primaryItem?.artworkVersions?.[0] ||
    primaryItem?.specifications?.artworkFile ||
    null;
  const proofUrl = resolveImageUrl(
    latestArtwork?.proofUrl ||
      latestArtwork?.fileUrl ||
      latestArtwork?.storageKey ||
      primaryItem?.specifications?.artworkUrl ||
      '',
  );

  const handleApprove = async () => {
    if (!declarationChecked) {
      alert('Please check the confirmation declaration before approving.');
      return;
    }
    if (!order || !primaryItem) return;
    setIsSubmitting(true);
    try {
      if (latestArtwork?.id) {
        await api.approveProof({
          orderItemId: primaryItem.id,
          artworkVersionId: latestArtwork.id,
        });
      } else {
        await api.transitionWorkflow({
          orderId: order.id,
          targetStatus: 'ARTWORK_APPROVED',
          notes: 'Customer digitally approved proof via Storefront Portal',
        });
      }
      setApproved(true);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to record proof approval.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRevisionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!revisionReason.trim()) {
      alert('Please specify the defects or revisions needed.');
      return;
    }
    if (!order || !primaryItem) return;
    setIsSubmitting(true);
    try {
      await api.requestRevision({
        orderItemId: primaryItem.id,
        artworkVersionId: latestArtwork?.id,
        revisionFeedback: revisionReason.trim(),
      });
      setRevisionRequested(true);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to submit revision request.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-8 text-xs font-mono text-slate-500">
        Loading digital soft proof...
      </div>
    );
  }

  if (errorMsg || !order) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-rose-200 rounded-2xl p-8 text-center space-y-3 shadow-card">
          <AlertCircle className="h-10 w-10 text-rose-500 mx-auto" />
          <h2 className="text-base font-bold text-slate-900">Digital Proof Unavailable</h2>
          <p className="text-xs text-slate-600">{errorMsg || 'Proof not found.'}</p>
          <Link href="/approvals" className="inline-block pt-2">
            <Button variant="outline" size="sm">Back to Proof Approvals</Button>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-24">
      <div className="bg-white text-slate-900 py-6 px-4 sm:px-8 border-b border-slate-200 blueprint-grid">
        <div className="mx-auto max-w-7xl flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-xl bg-[#FFED00] text-slate-950 flex items-center justify-center font-black border border-[#E3A008]/40 shadow-xs">
              <Printer className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-black text-slate-900 font-display">Digital Proof Approval Workspace</h1>
                <span className="text-[10px] font-mono bg-slate-100 text-slate-800 px-2 py-0.5 rounded border border-slate-200">
                  ORDER: #{order.orderNumber}
                </span>
              </div>
              <p className="text-xs text-slate-500">
                {primaryItem?.productName || 'Print Job'} • Qty: {primaryItem?.quantity || 0} units
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs font-mono text-slate-500">
              CUSTOMER: <strong>{order.customer?.fullName || 'Customer'}</strong>
            </span>
            <span className="text-xs font-mono bg-amber-50 text-amber-900 px-2.5 py-1 rounded border border-amber-300 font-bold">
              {order.status}
            </span>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-8 space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200/90 p-8 shadow-card flex flex-col items-center justify-center min-h-[420px]">
              {proofUrl ? (
                <div className="w-full space-y-4 text-center">
                  {/\.(png|jpe?g|webp|gif|svg)(\?.*)?$/i.test(proofUrl) ? (
                    <img
                      src={proofUrl}
                      alt={latestArtwork?.originalFileName || 'Proof artwork'}
                      className="max-h-[480px] mx-auto rounded-lg border border-slate-200 object-contain"
                    />
                  ) : (
                    <div className="p-8 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
                      <FileText className="h-12 w-12 text-slate-400 mx-auto" />
                      <p className="text-sm font-semibold text-slate-800">
                        {latestArtwork?.originalFileName || 'Production Proof Document'}
                      </p>
                      <a
                        href={proofUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-900 underline"
                      >
                        <span>Open / Download Soft Proof File</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  )}
                </div>
              ) : (
                <div className="text-center space-y-2 text-slate-500">
                  <FileText className="h-10 w-10 mx-auto text-slate-300" />
                  <p className="text-sm font-semibold text-slate-700">No soft proof file uploaded yet</p>
                  <p className="text-xs text-slate-400">
                    Prepress has not attached a proof file to this order item yet.
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="lg:col-span-4 space-y-4">
            <div className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-elevated space-y-4">
              <h3 className="text-sm font-black uppercase tracking-wider text-slate-900 font-display border-b border-slate-100 pb-3">
                Proof Sign-Off Authorization
              </h3>

              {!approved && !revisionRequested ? (
                <div className="space-y-4">
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Review spelling, phone numbers, email addresses, and safety margin trim before approving.
                  </p>

                  <label className="flex items-start gap-2 text-xs text-slate-700 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={declarationChecked}
                      onChange={(e) => setDeclarationChecked(e.target.checked)}
                      className="mt-0.5 h-4 w-4 rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                    />
                    <span>
                      I have verified the soft proof. I approve physical plate-making and press production.
                    </span>
                  </label>

                  <Button
                    variant="primary"
                    size="lg"
                    className="w-full shadow-brand"
                    disabled={!declarationChecked || isSubmitting}
                    isLoading={isSubmitting}
                    onClick={handleApprove}
                  >
                    <span>Approve & Authorize Production</span>
                    <CheckCircle2 className="h-4 w-4 ml-1.5" />
                  </Button>

                  <div className="pt-2 border-t border-slate-100">
                    <h4 className="text-xs font-bold text-slate-800 mb-2">Need Corrections?</h4>
                    <textarea
                      value={revisionReason}
                      onChange={(e) => setRevisionReason(e.target.value)}
                      placeholder="Specify required corrections (typo, color shift, alignment)..."
                      rows={3}
                      className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-900"
                    />
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full mt-2"
                      disabled={isSubmitting}
                      onClick={handleRevisionSubmit}
                    >
                      <MessageSquare className="h-3.5 w-3.5 mr-1.5" />
                      <span>Request Prepress Revision</span>
                    </Button>
                  </div>
                </div>
              ) : approved ? (
                <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-center space-y-2">
                  <CheckCircle2 className="h-8 w-8 text-emerald-600 mx-auto" />
                  <h4 className="text-sm font-black text-emerald-950 font-display">Proof Sign-Off Recorded!</h4>
                  <p className="text-xs text-emerald-800">
                    Your authorization has been recorded for Order #{order.orderNumber}.
                  </p>
                  <Link href={`/tracking/${encodeURIComponent(order.orderNumber)}`} className="inline-block pt-2">
                    <Button variant="primary" size="sm">
                      <span>View Live Order Progress</span>
                    </Button>
                  </Link>
                </div>
              ) : (
                <div className="p-4 bg-amber-50 border border-amber-300 rounded-xl text-center space-y-2">
                  <AlertCircle className="h-8 w-8 text-amber-600 mx-auto" />
                  <h4 className="text-sm font-black text-amber-950 font-display">Revision Submitted</h4>
                  <p className="text-xs text-amber-900">
                    Our prepress team has received your revision request for Order #{order.orderNumber}.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
