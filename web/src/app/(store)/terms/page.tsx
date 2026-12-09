'use client';

import React from 'react';
import { StoreInfoPageShell } from '@/components/store/StoreInfoPageShell';

export default function TermsPage() {
  return (
    <StoreInfoPageShell
      title="Terms & Conditions"
      subtitle="Commercial printing service terms governing artwork submission, proof sign-off, pricing, production lead times, and order fulfillment."
      categoryLabel="Legal Terms"
      lastUpdated="December 2026"
    >
      <section className="space-y-2.5">
        <h2 className="text-lg font-bold text-neutral-950">1. Acceptance of Terms</h2>
        <p className="text-sm text-neutral-700 leading-relaxed">
          By accessing the PRINT BAZZAR 2.0 storefront or submitting a commercial print order, you agree to these service terms, our Return Policy, Shipping Policy, and Privacy Policy.
        </p>
      </section>

      <section className="space-y-2.5">
        <h2 className="text-lg font-bold text-neutral-950">2. Artwork Ownership &amp; Proof Approval</h2>
        <p className="text-sm text-neutral-700 leading-relaxed">
          You represent that you own or hold valid rights to reproduce all logos, trademarks, typography, and imagery submitted for printing. When digital proofs are issued by our prepress team, production starts only after customer proof confirmation; once approved, final copy and layout responsibility rests with the customer.
        </p>
      </section>

      <section className="space-y-2.5">
        <h2 className="text-lg font-bold text-neutral-950">3. Commercial Tolerances &amp; Pricing</h2>
        <p className="text-sm text-neutral-700 leading-relaxed">
          All listed prices exclude applicable GST unless stated otherwise and are calculated dynamically based on selected specifications, substrate weight, quantity tier, and delivery zone. Standard offset and digital cutting/colour tolerances within ±1.5 mm trim apply to custom finishing runs.
        </p>
      </section>

      <section className="space-y-2.5">
        <h2 className="text-lg font-bold text-neutral-950">4. Prohibited Content</h2>
        <p className="text-sm text-neutral-700 leading-relaxed">
          PRINT BAZZAR 2.0 reserves the right to reject and refund any order involving counterfeit currency or government seals, unlawful impersonation, or material violating applicable Indian law.
        </p>
      </section>
    </StoreInfoPageShell>
  );
}
