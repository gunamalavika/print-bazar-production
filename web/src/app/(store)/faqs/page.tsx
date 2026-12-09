'use client';

import React from 'react';
import { StoreInfoPageShell } from '@/components/store/StoreInfoPageShell';

const FAQS = [
  {
    q: 'What file formats and specifications are recommended for print artwork?',
    a: 'We recommend print-ready PDF (PDF/X-1a or high-resolution vector PDF), AI, CDR, PNG, or TIFF files at 300 DPI in CMYK colour mode with 3 mm bleed on all sides and all fonts converted to outlines.',
  },
  {
    q: 'Are uploaded artwork files kept private and secure?',
    a: 'Yes. All customer artwork uploads, design proofs, and order documents are stored in private AWS S3 storage accessible only to the owning customer account and authorized prepress/production staff via temporary signed links.',
  },
  {
    q: 'Can I request a digital proof before printing starts?',
    a: 'Yes. Our prepress team inspects uploaded files for trim margins, resolution, and bleed compatibility and issues a digital proof whenever adjustments or confirmation are needed prior to production.',
  },
  {
    q: 'Do you provide GST invoices for B2B orders?',
    a: 'Yes. Enter your company name and GSTIN at checkout to receive a GST-compliant tax invoice alongside your order confirmation.',
  },
  {
    q: 'How long does production and pan-India shipping take?',
    a: 'Standard digital products dispatch within 2–3 business days after artwork approval; specialty finishes and custom rigid packaging typically ship within 4–7 business days. Courier transit adds 1–5 business days depending on destination.',
  },
];

export default function FaqsPage() {
  return (
    <StoreInfoPageShell
      title="Frequently Asked Questions"
      subtitle="Answers to common questions about artwork preparation, file security, pricing, GST billing, and delivery SLAs."
      categoryLabel="Help Center"
    >
      <div className="divide-y divide-neutral-200">
        {FAQS.map((item, idx) => (
          <div key={idx} className="py-5 first:pt-0 last:pb-0 space-y-2">
            <h2 className="text-base font-bold text-neutral-950">{item.q}</h2>
            <p className="text-sm text-neutral-700 leading-relaxed">{item.a}</p>
          </div>
        ))}
      </div>
    </StoreInfoPageShell>
  );
}
