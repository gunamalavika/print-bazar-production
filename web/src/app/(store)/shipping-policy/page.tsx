'use client';

import React from 'react';
import { StoreInfoPageShell } from '@/components/store/StoreInfoPageShell';

export default function ShippingPolicyPage() {
  return (
    <StoreInfoPageShell
      title="Shipping & Dispatch Policy"
      subtitle="Production turnaround schedules, protective packaging standards, pan-India courier dispatch, and pickup options."
      categoryLabel="Logistics & Fulfillment"
      lastUpdated="December 2026"
    >
      <section className="space-y-2.5">
        <h2 className="text-lg font-bold text-neutral-950">1. Production Turnaround &amp; Dispatch SLAs</h2>
        <p className="text-sm text-neutral-700 leading-relaxed">
          Turnaround timelines begin once payment is verified and final print-ready artwork (or prepress proof) is approved. Standard digital print jobs ship within 2–3 business days, while multi-step offset runs, foil stamping, die-cutting, and rigid packaging typically require 4–7 business days before dispatch.
        </p>
      </section>

      <section className="space-y-2.5">
        <h2 className="text-lg font-bold text-neutral-950">2. Packaging &amp; Transit Protection</h2>
        <p className="text-sm text-neutral-700 leading-relaxed">
          All finished print orders pass Quality Control inspection before being moisture-sealed, corner-protected, and packed in heavy-duty corrugated cartons or protective tubes to prevent corner crush or transit scuffing.
        </p>
      </section>

      <section className="space-y-2.5">
        <h2 className="text-lg font-bold text-neutral-950">3. Tracking &amp; Delivery Coverage</h2>
        <p className="text-sm text-neutral-700 leading-relaxed">
          As soon as your consignment leaves our press floor, courier tracking details and airway bill numbers are updated in your Orders dashboard. Delivery transit typically takes 1–3 business days for metro cities and 3–6 business days for regional pin codes across India.
        </p>
      </section>

      <section className="space-y-2.5">
        <h2 className="text-lg font-bold text-neutral-950">4. Facility Pickup</h2>
        <p className="text-sm text-neutral-700 leading-relaxed">
          Local and walk-in clients may choose counter pickup once the order status reaches Ready for Dispatch, subject to order verification at the reception desk.
        </p>
      </section>
    </StoreInfoPageShell>
  );
}
