'use client';

import React from 'react';
import { FileText, Truck, RefreshCw, CheckCircle2 } from 'lucide-react';

const BENEFITS = [
  {
    id: 'gst-invoices',
    title: 'GST invoices',
    subtitle: 'on every order',
    icon: FileText,
  },
  {
    id: 'all-india-delivery',
    title: 'All-India',
    subtitle: 'tracked delivery',
    icon: Truck,
  },
  {
    id: 'easy-reorders',
    title: 'Easy reorders',
    subtitle: 'repeat in 1 tap',
    icon: RefreshCw,
  },
  {
    id: 'approve-first',
    title: 'Approve first',
    subtitle: 'before print',
    icon: CheckCircle2,
  },
];

export function TrustFeaturesBar() {
  return (
    <section
      aria-label="Key Benefits"
      className="w-full max-w-full bg-white py-2 sm:py-3"
    >
      {/* Responsive Benefits Grid: 2x2 on Mobile/Tablet, 4-in-a-row on Laptop/Desktop */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5 lg:gap-4">
        {BENEFITS.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.id}
              className="h-full bg-white rounded-xl border border-neutral-200/90 shadow-[0_1px_4px_rgba(0,0,0,0.03)] px-2.5 py-2.5 sm:px-4 sm:py-3.5 flex items-center gap-2 sm:gap-3.5 min-w-0"
            >
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-[#F4C41C]/20 border border-[#F4C41C]/50 flex items-center justify-center shrink-0">
                <Icon
                  className="w-4 h-4 sm:w-[18px] sm:h-[18px] text-neutral-950 stroke-[1.9]"
                  aria-hidden="true"
                />
              </div>

              <div className="min-w-0 flex-1 leading-tight font-sans">
                <div className="text-[12px] sm:text-sm font-bold text-neutral-950 tracking-tight truncate">
                  {item.title}
                </div>
                <div className="text-[10.5px] sm:text-xs font-medium text-neutral-500 mt-0.5 truncate">
                  {item.subtitle}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
