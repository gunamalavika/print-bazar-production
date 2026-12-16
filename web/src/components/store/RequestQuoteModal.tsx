'use client';

import React, { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { resolveApiBaseUrl } from '@/lib/env';

interface RequestQuoteModalProps {
  isOpen: boolean;
  onClose: () => void;
  heading?: string;
  submitButtonText?: string;
  successMessage?: string;
}

export function RequestQuoteModal({
  isOpen,
  onClose,
  heading = 'Request a Quote',
  submitButtonText = 'Request Quotation',
  successMessage = 'Thank you! Your quotation request has been received. Our team will contact you shortly.',
}: RequestQuoteModalProps) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [productName, setProductName] = useState('');
  const [size, setSize] = useState('');
  const [material, setMaterial] = useState('');
  const [quantity, setQuantity] = useState('');
  const [instructions, setInstructions] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    const qty = Number(quantity);
    if (!name.trim()) return setError('Please enter your name.');
    if (!phone.trim() || phone.trim().length < 7) return setError('Please enter a valid mobile number.');
    if (!email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return setError('Please enter a valid email address.');
    }
    if (!productName.trim()) return setError('Please enter a product name.');
    if (!Number.isInteger(qty) || qty <= 0) {
      return setError('Quantity must be a positive whole number.');
    }

    setSubmitting(true);
    try {
      const res = await fetch(`${resolveApiBaseUrl()}/products/request-quote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          phone: phone.trim(),
          email: email.trim(),
          productName: productName.trim(),
          size: size.trim() || undefined,
          material: material.trim() || undefined,
          quantity: qty,
          instructions: instructions.trim() || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.message || 'Failed to submit quotation request.');
      }
      if (typeof window !== 'undefined') {
        sessionStorage.setItem('pb2_quote_popup_shown', '1');
      }
      setSuccess(successMessage);
      setName('');
      setPhone('');
      setEmail('');
      setProductName('');
      setSize('');
      setMaterial('');
      setQuantity('');
      setInstructions('');
    } catch (err: any) {
      setError(err?.message || 'Unable to submit quotation request. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/50"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="request-quote-heading"
    >
      <div
        className="w-full max-w-[620px] max-h-[90vh] overflow-y-auto bg-white border border-neutral-200 rounded-[12px] p-6 sm:p-7 shadow-lg relative font-sans"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-5">
          <h2 id="request-quote-heading" className="text-xl sm:text-2xl font-bold text-black tracking-tight">
            {heading}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-lg text-neutral-500 hover:text-black hover:bg-neutral-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="p-3 rounded-[8px] bg-rose-50 border border-rose-200 text-rose-700 text-xs">
              {error}
            </div>
          )}
          {success && (
            <div className="p-3 rounded-[8px] bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium">
              {success}
            </div>
          )}

          {/* Row 1 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                Your Name *
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter Name"
                className="w-full h-[44px] px-3.5 rounded-[8px] border border-neutral-300 text-sm text-black placeholder:text-neutral-400 focus:outline-none focus:border-[#F4C41C]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                Mobile Number *
              </label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Enter Mobile Number"
                className="w-full h-[44px] px-3.5 rounded-[8px] border border-neutral-300 text-sm text-black placeholder:text-neutral-400 focus:outline-none focus:border-[#F4C41C]"
              />
            </div>
          </div>

          {/* Row 2 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                Your Email *
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Enter Email"
                className="w-full h-[44px] px-3.5 rounded-[8px] border border-neutral-300 text-sm text-black placeholder:text-neutral-400 focus:outline-none focus:border-[#F4C41C]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                Product Name *
              </label>
              <input
                type="text"
                required
                value={productName}
                onChange={(e) => setProductName(e.target.value)}
                placeholder="Eg. Business Card"
                className="w-full h-[44px] px-3.5 rounded-[8px] border border-neutral-300 text-sm text-black placeholder:text-neutral-400 focus:outline-none focus:border-[#F4C41C]"
              />
            </div>
          </div>

          {/* Row 3 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                Size / Dimension
              </label>
              <input
                type="text"
                value={size}
                onChange={(e) => setSize(e.target.value)}
                placeholder="Eg. 3.5 × 2 inches"
                className="w-full h-[44px] px-3.5 rounded-[8px] border border-neutral-300 text-sm text-black placeholder:text-neutral-400 focus:outline-none focus:border-[#F4C41C]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
                Material Type
              </label>
              <input
                type="text"
                value={material}
                onChange={(e) => setMaterial(e.target.value)}
                placeholder="Eg. 300gsm Board"
                className="w-full h-[44px] px-3.5 rounded-[8px] border border-neutral-300 text-sm text-black placeholder:text-neutral-400 focus:outline-none focus:border-[#F4C41C]"
              />
            </div>
          </div>

          {/* Row 4 */}
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
              Quantity Needed *
            </label>
            <input
              type="number"
              min={1}
              step={1}
              required
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              placeholder="Enter Quantity"
              className="w-full h-[44px] px-3.5 rounded-[8px] border border-neutral-300 text-sm text-black placeholder:text-neutral-400 focus:outline-none focus:border-[#F4C41C]"
            />
          </div>

          {/* Row 5 */}
          <div>
            <label className="block text-xs font-semibold text-neutral-700 mb-1.5">
              Specific Finish / Instructions (Optional)
            </label>
            <textarea
              rows={2}
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="Describe lamination, corners or other requirements"
              className="w-full p-3 rounded-[8px] border border-neutral-300 text-sm text-black placeholder:text-neutral-400 focus:outline-none focus:border-[#F4C41C]"
            />
          </div>

          {/* Row 6 */}
          <button
            type="submit"
            disabled={submitting}
            className="w-full h-[46px] rounded-[8px] bg-[#F4C41C] hover:bg-[#E0B212] disabled:opacity-50 text-black font-bold text-sm transition-colors cursor-pointer"
          >
            {submitting ? 'Submitting...' : submitButtonText}
          </button>
        </form>
      </div>
    </div>
  );
}
