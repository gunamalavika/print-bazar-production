'use client';

import React, { useMemo, useState } from 'react';
import {
  SiteClientLogo,
  SiteSettings,
  resolveSiteAssetUrl,
  useSiteSettings,
} from '@/lib/site-settings';

interface OurClientsSectionProps {
  initialSettings?: SiteSettings;
}

function buildSeamlessTrack(logos: SiteClientLogo[]): SiteClientLogo[] {
  if (logos.length === 0) return [];
  const minHalfLength = 10;
  const repeats = Math.max(1, Math.ceil(minHalfLength / logos.length));
  const half: SiteClientLogo[] = [];
  for (let i = 0; i < repeats; i++) {
    half.push(...logos);
  }
  return [...half, ...half];
}

function ClientLogoCard({ logo }: { logo: SiteClientLogo }) {
  const src = resolveSiteAssetUrl(logo.imageUrl);
  return (
    <div
      className="flex-shrink-0 w-[calc(100vw/2.5-12px)] sm:w-[calc(100vw/4.5-14px)] lg:w-[calc(100vw/8.5-16px)] h-[64px] sm:h-[74px] lg:h-[82px] mr-[12px] sm:mr-[14px] lg:mr-[16px] bg-white rounded-xl border border-neutral-200/80 shadow-[0_2px_10px_rgba(0,0,0,0.03)] hover:shadow-[0_4px_16px_rgba(0,0,0,0.06)] hover:border-neutral-300/90 transition-all duration-200 flex items-center justify-center p-2.5 sm:p-3 lg:p-3.5 select-none"
      title={logo.name}
    >
      <img
        src={src}
        alt={logo.name || 'Client Logo'}
        loading="lazy"
        decoding="async"
        draggable={false}
        className="w-full h-full object-contain pointer-events-none"
      />
    </div>
  );
}

export function OurClientsSection({ initialSettings }: OurClientsSectionProps) {
  const { settings } = useSiteSettings(initialSettings);
  const [isPaused, setIsPaused] = useState(false);

  const isEnabled = settings.ourClientsEnabled !== false;

  const { row1Track, row2Track, hasLogos } = useMemo(() => {
    const all = Array.isArray(settings.clientLogos) ? settings.clientLogos : [];
    const active = all.filter((l) => l && l.isActive !== false && l.imageUrl?.trim());
    if (active.length === 0) {
      return { row1Track: [], row2Track: [], hasLogos: false };
    }

    const r1 = active
      .filter((l) => Number(l.row) !== 2)
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
    const r2 = active
      .filter((l) => Number(l.row) === 2)
      .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

    const effectiveR1 = r1.length > 0 ? r1 : r2;
    const effectiveR2 = r2.length > 0 ? r2 : r1;

    return {
      row1Track: buildSeamlessTrack(effectiveR1),
      row2Track: buildSeamlessTrack(effectiveR2),
      hasLogos: true,
    };
  }, [settings.clientLogos]);

  if (!isEnabled || !hasLogos) {
    return null;
  }

  return (
    <section
      aria-label="Our Clients"
      className="bg-white py-8 sm:py-10 lg:py-12 border-b border-neutral-200/70 w-full max-w-full overflow-hidden"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 text-center mb-6 sm:mb-8">
        <div className="inline-flex items-center justify-center gap-3 mb-1.5">
          <span className="h-[1px] w-6 sm:w-8 bg-neutral-300" />
          <span className="text-[10px] sm:text-[11px] font-semibold tracking-[0.22em] uppercase text-neutral-400">
            TRUSTED BY
          </span>
          <span className="h-[1px] w-6 sm:w-8 bg-neutral-300" />
        </div>
        <h2 className="text-2xl sm:text-3xl lg:text-[32px] font-bold text-neutral-900 tracking-tight">
          Our Clients
        </h2>
      </div>

      <div
        className="w-full space-y-3 sm:space-y-4 overflow-hidden no-scrollbar"
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
      >
        <div className="w-full overflow-hidden no-scrollbar clients-marquee-row py-0.5">
          <div
            className="flex w-max animate-clients-right"
            style={{ animationPlayState: isPaused ? 'paused' : 'running' }}
          >
            {row1Track.map((logo, idx) => (
              <ClientLogoCard key={`r1-${logo.id}-${idx}`} logo={logo} />
            ))}
          </div>
        </div>

        <div className="w-full overflow-hidden no-scrollbar clients-marquee-row py-0.5">
          <div
            className="flex w-max animate-clients-left"
            style={{ animationPlayState: isPaused ? 'paused' : 'running' }}
          >
            {row2Track.map((logo, idx) => (
              <ClientLogoCard key={`r2-${logo.id}-${idx}`} logo={logo} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
