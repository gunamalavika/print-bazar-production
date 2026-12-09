'use client';

import React from 'react';
import Link from 'next/link';
import { ChevronRight, Phone, Mail, MapPin, Clock, ArrowRight } from 'lucide-react';
import { useSiteSettings } from '@/lib/site-settings';

interface StoreInfoPageShellProps {
  title: string;
  subtitle: string;
  categoryLabel?: string;
  lastUpdated?: string;
  children: React.ReactNode;
}

export function StoreInfoPageShell({
  title,
  subtitle,
  categoryLabel = 'Customer Policy & Information',
  lastUpdated,
  children,
}: StoreInfoPageShellProps) {
  const { settings } = useSiteSettings();
  const brandName = settings.siteName || 'PRINT BAZZAR 2.0';
  const phone = settings.contactPhone || settings.headerSupportPhone || '+91 98765 43210';
  const email = settings.contactEmail || 'support@printbazzar.com';
  const address = settings.contactAddress || 'Mumbai, Maharashtra, India';
  const hours = settings.contactHours || 'Mon–Sat, 9:00 AM – 7:00 PM IST';

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-neutral-900 pb-16">
      {/* Header Banner */}
      <section className="bg-white border-b border-neutral-200/80">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 py-8 sm:py-12">
          <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-neutral-500 mb-4">
            <Link href="/" className="hover:text-neutral-900 transition-colors font-medium">
              Home
            </Link>
            <ChevronRight className="w-3.5 h-3.5 text-neutral-400" />
            <span className="text-neutral-900 font-semibold">{title}</span>
          </nav>

          <div className="max-w-3xl">
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wider bg-[#FFED00]/70 text-neutral-900 border border-[#F4C41C]/50 mb-3">
              {categoryLabel}
            </span>
            <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-neutral-950 font-sans">
              {title}
            </h1>
            <p className="mt-2.5 text-sm sm:text-base text-neutral-600 leading-relaxed">
              {subtitle}
            </p>
            {lastUpdated && (
              <p className="mt-3 text-xs text-neutral-500 font-medium">
                Last updated: {lastUpdated} • Applicable to {brandName}
              </p>
            )}
          </div>
        </div>
      </section>

      {/* Body + Support Sidebar */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8 pt-8 sm:pt-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-8 bg-white rounded-2xl border border-neutral-200/90 shadow-2xs p-5 sm:p-8 space-y-7">
            {children}
          </div>

          <aside className="lg:col-span-4 space-y-5 lg:sticky lg:top-24">
            <div className="bg-white rounded-2xl border border-neutral-200/90 shadow-2xs p-5 space-y-4">
              <h2 className="text-sm font-extrabold text-neutral-950 uppercase tracking-wider">
                Customer Support Desk
              </h2>
              <p className="text-xs text-neutral-600 leading-relaxed">
                Need clarification on specifications, order revisions, or billing documentation? Reach our production coordination team directly.
              </p>

              <ul className="space-y-3 text-xs text-neutral-700 pt-1">
                <li className="flex items-start gap-2.5">
                  <Phone className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="block font-semibold text-neutral-900">Phone Support</span>
                    <a href={`tel:${phone.replace(/[^+\d]/g, '')}`} className="hover:underline">
                      {phone}
                    </a>
                  </div>
                </li>
                <li className="flex items-start gap-2.5">
                  <Mail className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="block font-semibold text-neutral-900">Email</span>
                    <a href={`mailto:${email}`} className="hover:underline break-all">
                      {email}
                    </a>
                  </div>
                </li>
                <li className="flex items-start gap-2.5">
                  <Clock className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="block font-semibold text-neutral-900">Business Hours</span>
                    <span>{hours}</span>
                  </div>
                </li>
                <li className="flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                  <div>
                    <span className="block font-semibold text-neutral-900">Production Facility</span>
                    <span>{address}</span>
                  </div>
                </li>
              </ul>

              <div className="pt-2 border-t border-neutral-100 flex flex-col gap-2">
                <Link
                  href="/tracking"
                  className="inline-flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-neutral-900 text-white text-xs font-bold hover:bg-neutral-800 transition-colors"
                >
                  <span>Track Your Orders</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
                <Link
                  href="/products"
                  className="inline-flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-[#FFED00] text-neutral-950 text-xs font-bold hover:bg-[#F4C41C] transition-colors"
                >
                  <span>Browse Print Catalogue</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-neutral-200/90 shadow-2xs p-5">
              <h3 className="text-xs font-extrabold text-neutral-950 uppercase tracking-wider mb-3">
                Related Policies
              </h3>
              <ul className="space-y-2 text-xs font-medium text-neutral-700">
                <li>
                  <Link href="/return-policy" className="hover:text-neutral-950 hover:underline">
                    Return, Reprint &amp; Refund Policy
                  </Link>
                </li>
                <li>
                  <Link href="/shipping-policy" className="hover:text-neutral-950 hover:underline">
                    Shipping &amp; Dispatch Policy
                  </Link>
                </li>
                <li>
                  <Link href="/privacy-policy" className="hover:text-neutral-950 hover:underline">
                    Privacy &amp; Artwork Confidentiality Policy
                  </Link>
                </li>
                <li>
                  <Link href="/terms" className="hover:text-neutral-950 hover:underline">
                    Terms &amp; Conditions
                  </Link>
                </li>
              </ul>
            </div>
          </aside>
        </div>
      </section>
    </div>
  );
}
