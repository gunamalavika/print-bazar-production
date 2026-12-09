'use client';

import React from 'react';
import Link from 'next/link';
import { Phone, Mail, MapPin, Clock, MessageSquare } from 'lucide-react';
import { StoreInfoPageShell } from '@/components/store/StoreInfoPageShell';
import { useSiteSettings } from '@/lib/site-settings';

export default function ContactPage() {
  const { settings } = useSiteSettings();
  const phone = settings.contactPhone || settings.headerSupportPhone || '+91 98765 43210';
  const email = settings.contactEmail || 'support@printbazzar.com';
  const whatsapp = settings.contactWhatsapp || phone;
  const address = settings.contactAddress || 'Mumbai, Maharashtra, India';
  const hours = settings.contactHours || 'Mon–Sat, 9:00 AM – 7:00 PM IST';

  return (
    <StoreInfoPageShell
      title="Contact Us"
      subtitle="Connect with our commercial print estimators, prepress specialists, and order support team."
      categoryLabel="Support & Enquiries"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="p-4 rounded-xl border border-neutral-200 bg-neutral-50/70 space-y-1.5">
          <Phone className="w-5 h-5 text-amber-600" />
          <h2 className="text-sm font-bold text-neutral-900">Sales &amp; Order Desk</h2>
          <a href={`tel:${phone.replace(/[^+\d]/g, '')}`} className="text-sm font-semibold text-neutral-800 hover:underline block">
            {phone}
          </a>
          <p className="text-xs text-neutral-500">{hours}</p>
        </div>

        <div className="p-4 rounded-xl border border-neutral-200 bg-neutral-50/70 space-y-1.5">
          <Mail className="w-5 h-5 text-amber-600" />
          <h2 className="text-sm font-bold text-neutral-900">Email &amp; Artwork Queries</h2>
          <a href={`mailto:${email}`} className="text-sm font-semibold text-neutral-800 hover:underline block break-all">
            {email}
          </a>
          <p className="text-xs text-neutral-500">Include your Order ID or Product SKU for faster assistance.</p>
        </div>

        <div className="p-4 rounded-xl border border-neutral-200 bg-neutral-50/70 space-y-1.5">
          <MessageSquare className="w-5 h-5 text-amber-600" />
          <h2 className="text-sm font-bold text-neutral-900">WhatsApp Desk</h2>
          <p className="text-sm font-semibold text-neutral-800">{whatsapp}</p>
          <p className="text-xs text-neutral-500">Bulk quotes, sample kit coordination &amp; dispatch updates.</p>
        </div>

        <div className="p-4 rounded-xl border border-neutral-200 bg-neutral-50/70 space-y-1.5">
          <MapPin className="w-5 h-5 text-amber-600" />
          <h2 className="text-sm font-bold text-neutral-900">Production Facility</h2>
          <p className="text-sm font-semibold text-neutral-800">{address}</p>
          <p className="text-xs text-neutral-500 flex items-center gap-1">
            <Clock className="w-3.5 h-3.5" />
            <span>{hours}</span>
          </p>
        </div>
      </div>

      <section className="space-y-2.5 pt-2">
        <h2 className="text-base font-bold text-neutral-950">Bulk &amp; Enterprise Quotes</h2>
        <p className="text-sm text-neutral-700 leading-relaxed">
          For recurring corporate stationery programs, custom packaging die-lines, or wholesale quantities, sign in and start configuring any product in our catalogue or contact our commercial estimation team directly with dimensions, substrate, and target quantity.
        </p>
        <div className="pt-2 flex flex-wrap gap-3">
          <Link
            href="/products"
            className="inline-flex items-center px-4 py-2.5 rounded-xl bg-[#FFED00] hover:bg-[#F4C41C] text-neutral-950 text-xs font-bold transition-colors"
          >
            Configure a Product
          </Link>
          <Link
            href="/faqs"
            className="inline-flex items-center px-4 py-2.5 rounded-xl border border-neutral-300 bg-white hover:bg-neutral-50 text-neutral-800 text-xs font-bold transition-colors"
          >
            View Frequently Asked Questions
          </Link>
        </div>
      </section>
    </StoreInfoPageShell>
  );
}
