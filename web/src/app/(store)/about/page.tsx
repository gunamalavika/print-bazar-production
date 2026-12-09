'use client';

import React from 'react';
import Link from 'next/link';
import { Printer, Layers, ShieldCheck, Truck } from 'lucide-react';
import { StoreInfoPageShell } from '@/components/store/StoreInfoPageShell';

export default function AboutPage() {
  return (
    <StoreInfoPageShell
      title="About Us"
      subtitle="Modern commercial printing, packaging manufacturing, and end-to-end prepress workflow precision for growing brands and enterprises."
      categoryLabel="Company Overview"
    >
      <section className="space-y-2.5">
        <h2 className="text-lg font-bold text-neutral-950">Commercial Print Engineering at Scale</h2>
        <p className="text-sm text-neutral-700 leading-relaxed">
          PRINT BAZZAR 2.0 combines industrial offset and high-definition digital printing infrastructure with streamlined online ordering, live specification pricing, and dedicated prepress oversight. From short-run business stationery to custom rigid packaging and retail displays, every job moves through tracked job cards and formal quality control before dispatch.
        </p>
      </section>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="p-4 rounded-xl border border-neutral-200 bg-neutral-50/70 space-y-1.5">
          <Printer className="w-5 h-5 text-amber-600" />
          <h3 className="text-sm font-bold text-neutral-900">Offset &amp; Digital Press Capability</h3>
          <p className="text-xs text-neutral-600 leading-relaxed">
            Calibrated CMYK colour workflows covering cards, flyers, catalogues, stickers, and wide-format branding.
          </p>
        </div>
        <div className="p-4 rounded-xl border border-neutral-200 bg-neutral-50/70 space-y-1.5">
          <Layers className="w-5 h-5 text-amber-600" />
          <h3 className="text-sm font-bold text-neutral-900">Bespoke Packaging &amp; Finishing</h3>
          <p className="text-xs text-neutral-600 leading-relaxed">
            Spot UV, metallic foil stamping, embossing, die-cutting, matte velvet lamination, and rigid box construction.
          </p>
        </div>
        <div className="p-4 rounded-xl border border-neutral-200 bg-neutral-50/70 space-y-1.5">
          <ShieldCheck className="w-5 h-5 text-amber-600" />
          <h3 className="text-sm font-bold text-neutral-900">Prepress &amp; QC Verification</h3>
          <p className="text-xs text-neutral-600 leading-relaxed">
            Every uploaded artwork undergoes bleed, trim margin, and resolution checks before plate or press release.
          </p>
        </div>
        <div className="p-4 rounded-xl border border-neutral-200 bg-neutral-50/70 space-y-1.5">
          <Truck className="w-5 h-5 text-amber-600" />
          <h3 className="text-sm font-bold text-neutral-900">Pan-India Fulfillment</h3>
          <p className="text-xs text-neutral-600 leading-relaxed">
            Moisture-sealed export-grade carton packing with tracked courier dispatch and GST billing support.
          </p>
        </div>
      </div>

      <div className="pt-2">
        <Link
          href="/products"
          className="inline-flex items-center px-5 py-2.5 rounded-xl bg-[#FFED00] hover:bg-[#F4C41C] text-neutral-950 text-xs font-bold transition-colors"
        >
          Explore All Print Products
        </Link>
      </div>
    </StoreInfoPageShell>
  );
}
