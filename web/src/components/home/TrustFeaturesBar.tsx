'use client';

import React from 'react';
import { Zap, ShieldCheck, Truck, Headphones } from 'lucide-react';

const SERVICE_HIGHLIGHTS = [
  {
    id: 'quick-order',
    line1: 'Quick Order',
    line2: 'in 30 Sec',
    icon: Zap,
    isYellowIcon: true,
  },
  {
    id: 'premium-quality',
    line1: 'Premium',
    line2: 'Quality',
    icon: ShieldCheck,
    isYellowIcon: false,
  },
  {
    id: 'fast-delivery',
    line1: 'Fast Delivery',
    line2: 'TN Wide',
    icon: Truck,
    isYellowIcon: false,
  },
  {
    id: 'dedicated-support',
    line1: 'Dedicated',
    line2: 'Support',
    icon: Headphones,
    isYellowIcon: false,
  },
];

export function TrustFeaturesBar() {
  return (
    <section aria-label="Service Highlights" className="w-full max-w-full">
      {/* Desktop & Tablet View: Single White Rounded Container with Vertical Separators */}
      <div className="hidden md:block bg-white rounded-2xl border border-neutral-200/80 shadow-[0_2px_10px_rgba(0,0,0,0.03)] px-3 lg:px-6 py-3">
        <div className="grid grid-cols-4 divide-x divide-neutral-200/80">
          {SERVICE_HIGHLIGHTS.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.id}
                className="flex items-center justify-center gap-3 px-3 lg:px-5 py-0.5"
              >
                <div className="w-9 h-9 flex items-center justify-center shrink-0">
                  <Icon
                    className={`w-6 h-6 stroke-[2] ${
                      item.isYellowIcon
                        ? 'text-neutral-900 fill-[#FFED00]'
                        : 'text-neutral-900'
                    }`}
                  />
                </div>
                <div className="min-w-0 leading-tight font-sans">
                  <span className="block text-[13px] lg:text-sm font-bold text-neutral-900 tracking-tight">
                    {item.line1}
                  </span>
                  <span className="block text-[12px] lg:text-[13px] font-medium text-neutral-600">
                    {item.line2}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Mobile View: Compact Horizontal Scrolling Cards with Circular Yellow Icon Badges */}
      <div
        className="md:hidden flex items-stretch gap-2.5 overflow-x-auto scrollbar-none scroll-smooth py-0.5 touch-pan-x"
        style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
      >
        {SERVICE_HIGHLIGHTS.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.id}
              className="flex-none w-[calc((100%-2*10px)/3.15)] min-w-[104px] bg-white rounded-xl border border-neutral-200/80 shadow-[0_1px_6px_rgba(0,0,0,0.03)] px-2 py-2.5 flex flex-col items-center text-center gap-1.5"
            >
              <div className="w-8 h-8 rounded-full bg-[#FFED00] flex items-center justify-center shrink-0 border border-black/10">
                <Icon className="w-4 h-4 text-neutral-950 stroke-[2.1]" />
              </div>
              <div className="leading-tight font-sans">
                <span className="block text-[11px] font-bold text-neutral-900 tracking-tight">
                  {item.line1}
                </span>
                <span className="block text-[10.5px] font-medium text-neutral-600">
                  {item.line2}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
