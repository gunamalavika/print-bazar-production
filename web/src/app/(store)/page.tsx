import { HeroSection } from '@/components/home/HeroSection';
import { TrustFeaturesBar } from '@/components/home/TrustFeaturesBar';
import { HomeSearchFilterBar } from '@/components/home/HomeSearchFilterBar';
import { CategoryShowcase } from '@/components/home/CategoryShowcase';
import { CategoryProductSections } from '@/components/home/CategoryProductSections';
import { CustomerReviews } from '@/components/home/CustomerReviews';
import { OurClientsSection } from '@/components/home/OurClientsSection';
import { WatchAndBuySection } from '@/components/home/WatchAndBuySection';
import { FAQSection } from '@/components/home/FAQSection';
import { api } from '@/lib/api';
import { DEFAULT_SITE_SETTINGS, SiteSettings } from '@/lib/site-settings';

async function getInitialSettings(): Promise<SiteSettings> {
  try {
    const remote = await api.getSiteSettings();
    if (remote && typeof remote === 'object') {
      return {
        ...DEFAULT_SITE_SETTINGS,
        ...remote,
        heroImages:
          Array.isArray(remote.heroImages) && remote.heroImages.length > 0
            ? remote.heroImages
            : DEFAULT_SITE_SETTINGS.heroImages,
        marqueeItems:
          Array.isArray(remote.marqueeItems)
            ? remote.marqueeItems
            : DEFAULT_SITE_SETTINGS.marqueeItems,
        ourClientsEnabled:
          typeof remote.ourClientsEnabled === 'boolean'
            ? remote.ourClientsEnabled
            : DEFAULT_SITE_SETTINGS.ourClientsEnabled,
        clientLogos:
          Array.isArray(remote.clientLogos)
            ? remote.clientLogos
            : DEFAULT_SITE_SETTINGS.clientLogos,
      };
    }
  } catch {
    // Keep defaults if backend call fails
  }
  return DEFAULT_SITE_SETTINGS;
}

export default async function HomePage() {
  const initialSettings = await getInitialSettings();

  return (
    <div className="flex flex-col bg-white w-full max-w-full overflow-x-clip pb-10 sm:pb-14 lg:pb-16">
      {/* 1. Hero Section (Preloaded with server-side settings to prevent layout shift) */}
      <HeroSection initialSettings={initialSettings} />

      {/* 2. Service Highlights Bar, Search & Filter Bar, and Shop by Category */}
      <div>
        <div className="mx-auto max-w-7xl px-3 sm:px-6 lg:px-8 pt-5 sm:pt-8 pb-2 flex flex-col gap-4 sm:gap-6">
          <TrustFeaturesBar />
          <HomeSearchFilterBar />
        </div>

        {/* 3. Shop by Category (8 cards in 1 row on desktop, 1 row horizontal scroll on mobile) */}
        <CategoryShowcase />
      </div>

      {/* 4. Products by Main Backend Categories (5.5 cards in frame, horizontally scrollable) */}
      <CategoryProductSections />

      {/* 4b. Watch & Buy / Loved by 75,000+ Indian brands (Vertical Video Showcase Carousel) */}
      <WatchAndBuySection initialSettings={initialSettings} />

      {/* 5. Customer Reviews (Google Reviews Carousel - Auto-scroll 5s) */}
      <CustomerReviews />

      {/* 5b. Our Clients (Dual-Row Continuous Logo Marquee) */}
      <OurClientsSection initialSettings={initialSettings} />

      {/* 6. Frequently Asked Questions (FAQ Section) */}
      <FAQSection />
    </div>
  );
}
