'use client';

import React from 'react';
import { StoreInfoPageShell } from '@/components/store/StoreInfoPageShell';

export default function PrivacyPolicyPage() {
  return (
    <StoreInfoPageShell
      title="Privacy Policy"
      subtitle="How PRINT BAZZAR 2.0 collects, protects, and manages your account credentials, GST billing records, and proprietary print artwork files."
      categoryLabel="Data Protection & Security"
      lastUpdated="December 2026"
    >
      <section className="space-y-2.5">
        <h2 className="text-lg font-bold text-neutral-950">1. Information We Collect</h2>
        <p className="text-sm text-neutral-700 leading-relaxed">
          When you register, configure print products, or place commercial orders with PRINT BAZZAR 2.0, we collect only the information needed to fulfill and bill your order:
        </p>
        <ul className="list-disc pl-5 space-y-1.5 text-sm text-neutral-700">
          <li>Account and contact details: full name, business name, email address, phone number, and delivery addresses.</li>
          <li>Tax and invoicing details: optional GSTIN and billing entity details for GST-compliant invoices.</li>
          <li>Print artwork &amp; design assets: PDF, AI, CDR, PNG, JPEG, or packaging die-line files uploaded for prepress and production.</li>
          <li>Transaction metadata: payment confirmation status and reference IDs handled through PCI-compliant payment gateways (we never store full card numbers or CVV codes).</li>
        </ul>
      </section>

      <section className="space-y-2.5">
        <h2 className="text-lg font-bold text-neutral-950">2. Artwork Confidentiality &amp; Private Storage</h2>
        <p className="text-sm text-neutral-700 leading-relaxed">
          Customer artwork files, corporate brand assets, designer proofs, and payment proofs are stored in a <strong>private AWS S3 bucket</strong> with public access blocked at the bucket level. Files are accessible strictly to authenticated owners and authorized prepress, quality control, and production staff via short-lived cryptographic signed URLs. Your print designs are never shared with third parties or showcased publicly without explicit written consent.
        </p>
      </section>

      <section className="space-y-2.5">
        <h2 className="text-lg font-bold text-neutral-950">3. How We Use Your Data</h2>
        <ul className="list-disc pl-5 space-y-1.5 text-sm text-neutral-700">
          <li>Prepress verification, colour proofing, job card scheduling, and commercial production execution.</li>
          <li>Order status notifications, courier dispatch tracking, and GST invoice issuance.</li>
          <li>Fraud prevention, role-based access enforcement, and legal tax record compliance.</li>
        </ul>
      </section>

      <section className="space-y-2.5">
        <h2 className="text-lg font-bold text-neutral-950">4. Data Retention &amp; Deletion Requests</h2>
        <p className="text-sm text-neutral-700 leading-relaxed">
          Tax invoices and statutory transaction records are retained as mandated under Indian tax regulations. You may request export, correction, or deletion of stored artwork files and personal profile information at any time by emailing our support desk from your registered email address.
        </p>
      </section>

      <section className="space-y-2.5">
        <h2 className="text-lg font-bold text-neutral-950">5. Cookies &amp; Session Security</h2>
        <p className="text-sm text-neutral-700 leading-relaxed">
          We use essential authentication tokens and local browser preferences to keep your session secure, preserve your cart state, and load storefront configuration reliably.
        </p>
      </section>
    </StoreInfoPageShell>
  );
}
