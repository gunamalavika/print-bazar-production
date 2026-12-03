'use client';

import React from 'react';
import Link from 'next/link';
import { Phone, Mail, MapPin, Clock, MessageCircle } from 'lucide-react';
import { useSiteSettings, resolveSiteAssetUrl } from '@/lib/site-settings';

export function Footer() {
  const { settings } = useSiteSettings();
  const columns = Array.isArray(settings.footerColumns) ? settings.footerColumns : [];
  const social = settings.socialLinks || {};

  const socialItems = [
    {
      key: 'facebook',
      href: social.facebook?.trim(),
      label: 'Facebook',
      icon: (
        <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
        </svg>
      ),
    },
    {
      key: 'instagram',
      href: social.instagram?.trim(),
      label: 'Instagram',
      icon: (
        <svg className="w-4 h-4 fill-none stroke-current stroke-2" viewBox="0 0 24 24" aria-hidden="true">
          <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
          <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
          <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
        </svg>
      ),
    },
    {
      key: 'youtube',
      href: social.youtube?.trim(),
      label: 'YouTube',
      icon: (
        <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
        </svg>
      ),
    },
    {
      key: 'linkedin',
      href: social.linkedin?.trim(),
      label: 'LinkedIn',
      icon: (
        <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
        </svg>
      ),
    },
    {
      key: 'twitter',
      href: social.twitter?.trim(),
      label: 'X (Twitter)',
      icon: (
        <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
        </svg>
      ),
    },
    {
      key: 'pinterest',
      href: social.pinterest?.trim(),
      label: 'Pinterest',
      icon: (
        <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 0C5.373 0 0 5.372 0 12c0 5.084 3.163 9.426 7.627 11.174-.105-.949-.2-2.405.042-3.441.218-.937 1.407-5.965 1.407-5.965s-.359-.719-.359-1.782c0-1.668.967-2.914 2.171-2.914 1.023 0 1.518.769 1.518 1.69 0 1.029-.655 2.568-.994 3.995-.283 1.194.599 2.169 1.777 2.169 2.133 0 3.772-2.249 3.772-5.495 0-2.873-2.064-4.882-5.012-4.882-3.414 0-5.418 2.561-5.418 5.207 0 1.031.397 2.138.893 2.738.098.119.112.224.083.345-.09.375-.291 1.199-.334 1.357-.053.225-.172.271-.401.165-1.495-.69-2.433-2.878-2.433-4.646 0-3.776 2.748-7.252 7.92-7.252 4.158 0 7.392 2.967 7.392 6.923 0 4.135-2.607 7.462-6.233 7.462-1.214 0-2.354-.629-2.758-1.379l-.749 2.848c-.269 1.045-1.004 2.352-1.498 3.146 1.123.345 2.306.535 3.55.535 6.627 0 12-5.373 12-12 0-6.628-5.373-12-12-12z" />
        </svg>
      ),
    },
  ].filter((item) => Boolean(item.href));

  // Centered yellow badge uses dark-on-light site logo so it stays crisp on #FFED00
  const badgeLogoSrc = resolveSiteAssetUrl(
    settings.siteLogoUrl || '/brand-logo.png'
  );
  const whatsappClean = (settings.contactWhatsapp || '').replace(/[^0-9]/g, '');

  return (
    <footer className="w-full max-w-full overflow-x-clip font-sans pt-7 bg-transparent">
      {/* Main Footer Body (#181A19) */}
      <div className="relative w-full bg-[#181A19] text-white border-t-2 border-[#FFED00] pt-10 sm:pt-12 pb-8 sm:pb-10">
        {/* Centered Floating Brand Logo Badge overlapping top border */}
        <div className="absolute -top-6 left-1/2 -translate-x-1/2 z-10">
          <Link
            href="/"
            className="inline-flex items-center justify-center bg-[#FFED00] px-5 py-2.5 rounded-lg shadow-md border border-black/10 group"
            aria-label={`${settings.siteName || 'Print Bazzar'} Home`}
          >
            <img
              src={badgeLogoSrc}
              alt={settings.siteName || 'Print Bazzar'}
              className="h-[24px] sm:h-[28px] w-auto max-w-[150px] object-contain transition-transform duration-200 group-hover:scale-105"
            />
          </Link>
        </div>

        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-10">
          {/* Equal 5-Column Grid: 4 Link Columns + Contact Us */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-x-6 gap-y-8 pt-2">
            {columns.map((col) => (
              <div key={col.id} className="min-w-0">
                <h4 className="text-sm font-bold text-[#FFED00] tracking-tight mb-4 flex items-center gap-2.5">
                  <span className="whitespace-nowrap">{col.title}</span>
                  <span className="h-[1px] w-6 bg-neutral-700 inline-block shrink-0" />
                </h4>
                <ul className="space-y-2.5 text-xs sm:text-[13px] text-neutral-300">
                  {col.links.map((link) => (
                    <li key={link.id}>
                      <Link
                        href={link.href || '/'}
                        className="hover:text-white transition-colors inline-block leading-snug"
                      >
                        {link.label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}

            {/* Contact Us & Follow Us Column */}
            <div className="col-span-2 sm:col-span-3 lg:col-span-1 space-y-4 min-w-0">
              <h4 className="text-sm font-bold text-[#FFED00] tracking-tight flex items-center gap-2.5">
                <span className="whitespace-nowrap">Contact Us</span>
                <span className="h-[1px] w-6 bg-neutral-700 inline-block shrink-0" />
              </h4>

              <div className="space-y-2.5 text-xs sm:text-[13px] text-neutral-300">
                {settings.contactPhone && (
                  <a
                    href={`tel:${settings.contactPhone.replace(/\s+/g, '')}`}
                    className="flex items-center gap-2.5 hover:text-white transition-colors"
                  >
                    <span className="w-7 h-7 rounded-md bg-neutral-800/90 border border-neutral-700 flex items-center justify-center text-[#FFED00] shrink-0">
                      <Phone className="w-3.5 h-3.5" />
                    </span>
                    <span className="truncate">{settings.contactPhone}</span>
                  </a>
                )}

                {settings.contactEmail && (
                  <a
                    href={`mailto:${settings.contactEmail}`}
                    className="flex items-center gap-2.5 hover:text-white transition-colors"
                  >
                    <span className="w-7 h-7 rounded-md bg-neutral-800/90 border border-neutral-700 flex items-center justify-center text-[#FFED00] shrink-0">
                      <Mail className="w-3.5 h-3.5" />
                    </span>
                    <span className="truncate">{settings.contactEmail}</span>
                  </a>
                )}

                {settings.contactAddress && (
                  <div className="flex items-start gap-2.5">
                    <span className="w-7 h-7 rounded-md bg-neutral-800/90 border border-neutral-700 flex items-center justify-center text-[#FFED00] shrink-0 mt-0.5">
                      <MapPin className="w-3.5 h-3.5" />
                    </span>
                    <span className="leading-relaxed">{settings.contactAddress}</span>
                  </div>
                )}

                {settings.contactHours && (
                  <div className="flex items-center gap-2.5 text-neutral-400">
                    <span className="w-7 h-7 rounded-md bg-neutral-800/90 border border-neutral-700 flex items-center justify-center text-neutral-400 shrink-0">
                      <Clock className="w-3.5 h-3.5" />
                    </span>
                    <span>{settings.contactHours}</span>
                  </div>
                )}
              </div>

              {socialItems.length > 0 && (
                <div className="pt-1">
                  <span className="text-xs font-bold text-[#FFED00] block mb-2.5">
                    Follow us
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    {socialItems.map((item) => (
                      <a
                        key={item.key}
                        href={item.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={item.label}
                        className="w-8 h-8 rounded-md bg-neutral-800/90 border border-neutral-700 text-neutral-200 hover:text-black hover:bg-[#FFED00] hover:border-[#FFED00] flex items-center justify-center transition-colors"
                      >
                        {item.icon}
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Trust & Payments Bar */}
          <div className="pt-6 border-t border-neutral-800 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-1">
              {settings.footerTrustTitle && (
                <h5 className="text-sm font-bold text-[#FFED00]">
                  {settings.footerTrustTitle}
                </h5>
              )}
              {settings.footerTrustDescription && (
                <p className="text-xs text-neutral-400 max-w-xl leading-relaxed">
                  {settings.footerTrustDescription}
                </p>
              )}
              {settings.footerTagline && (
                <p className="text-[11px] text-neutral-500">
                  {settings.footerTagline}
                </p>
              )}
            </div>

            {settings.showFooterPayments !== false && (
              <div className="flex flex-col md:items-end gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#FFED00]">
                  100% Secure Payments
                </span>
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                  {[
                    { src: '/images/payments/upi.svg', alt: 'UPI' },
                    { src: '/images/payments/visa.svg', alt: 'Visa' },
                    { src: '/images/payments/mastercard.svg', alt: 'Mastercard' },
                    { src: '/images/payments/razorpay.svg', alt: 'Razorpay' },
                    { src: '/images/payments/paypal.svg', alt: 'PayPal' },
                  ].map((pm) => (
                    <div
                      key={pm.alt}
                      title={pm.alt}
                      className="bg-white rounded-[5px] h-7 px-2 flex items-center justify-center border border-white/20"
                    >
                      <img
                        src={pm.src}
                        alt={pm.alt}
                        className="h-3.5 w-auto object-contain"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Copyright Bar (#1A1C1B) */}
      <div className="w-full bg-[#1A1C1B] border-t border-neutral-800/80 py-4 text-neutral-400 text-xs pb-24 sm:pb-20 md:pb-4">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-center sm:text-left">
            <p className="text-neutral-400">
              {settings.footerCopyright || '© 2026 Print Bazzar. All rights reserved.'}
            </p>
            <div className="flex items-center gap-3">
              <Link href="/privacy-policy" prefetch={false} className="hover:text-white transition-colors">
                Privacy Policy
              </Link>
              <span className="text-neutral-600">|</span>
              <Link href="/terms" prefetch={false} className="hover:text-white transition-colors">
                Terms &amp; Conditions
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Floating WhatsApp Button when configured in Site Settings */}
      {whatsappClean && (
        <a
          href={`https://wa.me/${whatsappClean}`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Chat on WhatsApp"
          className="fixed bottom-20 md:bottom-6 right-5 z-40 w-12 h-12 rounded-full bg-emerald-500 hover:bg-emerald-600 text-white shadow-lg flex items-center justify-center transition-transform hover:scale-105 print:hidden"
        >
          <MessageCircle className="w-6 h-6" />
        </a>
      )}
    </footer>
  );
}
