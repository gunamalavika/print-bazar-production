'use client';

import React from 'react';
import Link from 'next/link';
import { BookOpen } from 'lucide-react';
import { StoreInfoPageShell } from '@/components/store/StoreInfoPageShell';

export default function BlogPage() {
  return (
    <StoreInfoPageShell
      title="Print Insights & Resources"
      subtitle="Artwork guidelines, paper stock guides, and packaging updates from the PRINT BAZZAR 2.0 prepress team."
      categoryLabel="Editorial"
    >
      <div className="py-10 px-4 text-center flex flex-col items-center justify-center space-y-3 border border-dashed border-neutral-200 rounded-2xl bg-neutral-50/50">
        <div className="w-12 h-12 rounded-xl bg-white border border-neutral-200 flex items-center justify-center shadow-2xs">
          <BookOpen className="w-6 h-6 text-neutral-400" />
        </div>
        <h2 className="text-base font-bold text-neutral-900">No articles published yet</h2>
        <p className="text-xs sm:text-sm text-neutral-600 max-w-md">
          Editorial print guides and packaging resources will appear here once published. Meanwhile, you can explore product specifications and artwork guidelines directly on each product page.
        </p>
        <div className="pt-2 flex flex-wrap justify-center gap-3">
          <Link
            href="/products"
            className="inline-flex items-center px-4 py-2 rounded-xl bg-[#FFED00] hover:bg-[#F4C41C] text-neutral-950 text-xs font-bold transition-colors"
          >
            Browse Products
          </Link>
          <Link
            href="/faqs"
            className="inline-flex items-center px-4 py-2 rounded-xl border border-neutral-300 bg-white hover:bg-neutral-50 text-neutral-800 text-xs font-bold transition-colors"
          >
            Read FAQs
          </Link>
        </div>
      </div>
    </StoreInfoPageShell>
  );
}
