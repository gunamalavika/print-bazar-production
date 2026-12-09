'use client';

import React from 'react';
import { StoreInfoPageShell } from '@/components/store/StoreInfoPageShell';

export default function ReturnPolicyPage() {
  return (
    <StoreInfoPageShell
      title="Return, Reprint & Refund Policy"
      subtitle="Clear quality assurance guarantees for custom commercial printing, packaging, and personalized print orders."
      categoryLabel="Order Assurance"
      lastUpdated="December 2026"
    >
      <section className="space-y-2.5">
        <h2 className="text-lg font-bold text-neutral-950">1. Custom Print &amp; Made-to-Order Policy</h2>
        <p className="text-sm text-neutral-700 leading-relaxed">
          All commercial printing, packaging, signage, and promotional items produced by PRINT BAZZAR 2.0 are manufactured specifically to each customer&apos;s uploaded artwork, dimensions, paper stock, and finishing configuration. Once an order enters active prepress or press production, it cannot be returned for general restocking or change of mind.
        </p>
      </section>

      <section className="space-y-2.5">
        <h2 className="text-lg font-bold text-neutral-950">2. Eligible Cases for Free Reprint or Refund</h2>
        <p className="text-sm text-neutral-700 leading-relaxed">
          We stand behind our production quality control. You are eligible for a priority reprint at no additional cost, store credit, or full refund if any of the following verified issues occur:
        </p>
        <ul className="list-disc pl-5 space-y-1.5 text-sm text-neutral-700">
          <li>Manufacturing or printing defects (misalignment beyond standard trim tolerance, severe ink smudging, or lamination peeling).</li>
          <li>Incorrect substrate GSM, paper finish, dimensions, or quantity compared against your confirmed order invoice.</li>
          <li>Physical transit damage documented at the time of courier delivery with outer packaging and product photographs.</li>
          <li>Wrong order dispatched by our fulfillment facility.</li>
        </ul>
      </section>

      <section className="space-y-2.5">
        <h2 className="text-lg font-bold text-neutral-950">3. Non-Eligible Claims</h2>
        <ul className="list-disc pl-5 space-y-1.5 text-sm text-neutral-700">
          <li>Spelling, typographical, layout, or QR/contact errors present in customer-approved artwork proofs.</li>
          <li>Low-resolution pixelation or blurry prints resulting from customer-supplied files below 300 DPI.</li>
          <li>Minor RGB-to-CMYK colour shifts or slight screen brightness variance when compared to uncalibrated RGB monitors.</li>
          <li>Orders delayed or damaged due to incorrect delivery address or repeated unavailability of the recipient.</li>
        </ul>
      </section>

      <section className="space-y-2.5">
        <h2 className="text-lg font-bold text-neutral-950">4. How to Raise a Quality Claim</h2>
        <p className="text-sm text-neutral-700 leading-relaxed">
          Claims must be reported within <strong>48 hours of delivery</strong> by contacting our Quality Control desk with your Order ID, clear photographs of the affected batch (minimum 3 sheets/units showing the defect), and the shipping label. Verified claims are resolved within 2 business days through either a complimentary express reprint or a refund to the original payment method.
        </p>
      </section>

      <section className="space-y-2.5">
        <h2 className="text-lg font-bold text-neutral-950">5. Order Cancellations &amp; Refund Timelines</h2>
        <p className="text-sm text-neutral-700 leading-relaxed">
          Orders cancelled before artwork approval and plate/press scheduling receive a full refund minus applicable payment gateway fees. Approved refunds are processed within 5 to 7 business days back to the original UPI, card, or bank account.
        </p>
      </section>
    </StoreInfoPageShell>
  );
}
