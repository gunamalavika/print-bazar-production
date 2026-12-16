'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  RiShoppingCart2Line,
  RiUploadCloud2Line,
  RiCustomerService2Line,
  RiCheckLine,
  RiCheckboxCircleLine,
  RiInformationLine,
  RiShieldCheckLine,
  RiTruckLine,
  RiAwardLine,
  RiTimeLine,
  RiBox3Line,
  RiArrowLeftSLine,
  RiArrowRightSLine,
  RiCloseLine,
  RiArrowRightLine,
  RiShoppingBag3Line,
  RiGiftLine,
  RiSparklingFill,
  RiPaletteLine,
  RiMagicLine,
  RiFileList3Line,
  RiGroupLine,
  RiFileList2Line,
  RiCalendarEventLine,
  RiErrorWarningLine,
  RiAddLine,
  RiSubtractLine,
  RiLockLine,
  RiArrowUpCircleLine,
  RiLoader4Line,
  RiArrowDownSLine,
  RiCheckboxCircleFill,
  RiCheckboxBlankCircleLine,
  RiHeartLine,
  RiHeartFill,
} from 'react-icons/ri';
import {
  api,
  resolveImageUrl,
  DynamicProduct,
  ProductOptionGroup,
  ProductAdditionalPricingTier,
  PersonalizationTemplate,
  PersonalizationPayload,
  PersonalizationItemEntry,
} from '@/lib/api';
import { formatCurrency } from '@/lib/utils';
import { CartDrawer, CartDrawerItem } from '@/components/cart/CartDrawer';
import { CustomerAuthModal } from '@/components/auth/CustomerAuthModal';
import { useAuth } from '@/lib/auth-context';
import { useSiteSettings } from '@/lib/site-settings';
import { useWishlist } from '@/lib/wishlist';
import { resolveArtworkConditions } from '@/lib/artwork-rule-resolver';
import { evaluateProductConfiguration, ConfigurationEvaluationResult } from '@/lib/product-rules-engine';
import { ProductDetailsAndRelated } from './ProductDetailsAndRelated';
import { QuantityTierDropdown, QuantityTierDropdownOption } from './QuantityTierDropdown';
import { HireDesignerModal } from '@/components/design/HireDesignerModal';

interface PresetDimension {
  id: string;
  name: string;
  length: number;
  width: number;
  height: number;
}

const DEFAULT_PRESET_DIMENSIONS: PresetDimension[] = [
  { id: 'jewellery', name: 'Jewellery', length: 100, width: 100, height: 40 },
  { id: 'a5', name: 'A5 Presentation', length: 220, width: 160, height: 60 },
  { id: 'apparel', name: 'Apparel', length: 300, width: 220, height: 80 },
  { id: 'perfume', name: 'Perfume', length: 120, width: 120, height: 140 },
  { id: 'custom', name: 'Custom Size', length: 220, width: 160, height: 60 },
];

/**
 * Resolves the active additional pricing tier charge for a given option group, option value, and order quantity.
 */
function getOptionAdditionalTierCharge(
  additionalPricings: ProductAdditionalPricingTier[] | undefined,
  groupCode: string,
  optionValue: string,
  quantity: number
): { unitPrice: number; chargeBasis: string; isExcluded: boolean } | null {
  if (!quantity || quantity < 1) return null;
  if (!additionalPricings || additionalPricings.length === 0) return null;
  const norm = (v: string | undefined | null) => String(v || '').toLowerCase().trim().replace(/[\s-]+/g, '_');
  const target = norm(optionValue);

  const groupRows = additionalPricings.filter(
    (ap) =>
      ap.groupCode === groupCode &&
      (ap.optionValue === optionValue ||
       norm(ap.optionValue) === target ||
       String(ap.optionValue).toLowerCase().trim() === String(optionValue).toLowerCase().trim())
  );
  if (groupRows.length === 0) return null;

  // Exact tier match where minQty <= quantity <= maxQty
  let match = groupRows.find((ap) => {
    const minQ = Number(ap.minQty) || 0;
    const maxQ = ap.maxQty !== undefined && ap.maxQty !== null && Number(ap.maxQty) >= minQ ? Number(ap.maxQty) : minQ;
    return quantity >= minQ && (maxQ > minQ ? quantity <= maxQ : (ap.maxQty ? quantity <= ap.maxQty : true));
  });

  if (!match) {
    const sorted = [...groupRows].sort((a, b) => Number(a.minQty) - Number(b.minQty));
    const highest = sorted[sorted.length - 1];
    const lowest = sorted[0];
    if (quantity >= Number(highest.minQty)) {
      match = highest;
    } else if (quantity <= Number(lowest.minQty)) {
      match = lowest;
    }
  }

  if (match) {
    return {
      unitPrice: Number(match.unitPrice) || 0,
      chargeBasis: match.chargeBasis || 'PER_UNIT',
      isExcluded: Boolean(match.isExcluded),
    };
  }
  return null;
}

function cleanOptionLabel(text?: string | null): string {
  if (!text) return '';
  return text
    .replace(/\s*\(\+?₹[0-9.,]+\)/gi, '')
    .replace(/\s*\(\+[0-9.,]+%?\)/gi, '')
    .replace(/\s*\+₹[0-9.,]+/gi, '')
    .trim();
}

// Fallback options for common option groups when DB options are not yet seeded
const FALLBACK_GROUP_OPTIONS: Record<string, Array<{ id: string; title: string; subtitle?: string; isExcluded?: boolean }>> = {
  box_style: [
    { id: 'lid_base', title: 'Lid & Base', subtitle: '(2-Piece)' },
    { id: 'neck_shoulder', title: 'Neck & Shoulder', subtitle: '(3-Piece)' },
    { id: 'book_style', title: 'Book-Style', subtitle: '(Magnetic Flap)' },
    { id: 'drawer', title: 'Slide-Out Drawer', subtitle: '(Matchbox)' },
  ],
  board_thickness: [
    { id: '1000gsm', title: '1000 GSM', subtitle: '(1.5 mm)' },
    { id: '1200gsm', title: '1200 GSM', subtitle: '(2.0 mm)' },
    { id: '1500gsm', title: '1500 GSM', subtitle: '(2.5 mm)' },
    { id: '1800gsm', title: '1800 GSM', subtitle: '(3.0 mm)' },
  ],
  outer_wrap: [
    { id: 'coated_art', title: 'Coated Art Paper', subtitle: '(157 GSM)' },
    { id: 'wibalin_linen', title: 'Wibalin Linen', subtitle: '(Textured)' },
    { id: 'kraft_paper', title: 'Kraft Paper', subtitle: '(Natural)' },
    { id: 'pearl_metallic', title: 'Pearl Metallic', subtitle: '(Shimmer)' },
    { id: 'soft_touch', title: 'Soft Touch', subtitle: '(Luxury Matte)' },
  ],
  standee_size: [
    { id: '2.5x6', title: '2.5 × 6 Feet', subtitle: '(Standard Exhibition)' },
    { id: '2x5', title: '2.0 × 5 Feet', subtitle: '(Compact Retail)' },
    { id: '3x6', title: '3.0 × 6 Feet', subtitle: '(Wide Backdrop)' },
  ],
  media_type: [
    { id: 'star_flex', title: 'Star Flex (Matte)', subtitle: '(Anti-Glare Fabric)' },
    { id: 'grey_back', title: 'Grey Back Poly', subtitle: '(100% Non-Curl Opaque)' },
    { id: 'backlit_satin', title: 'Satin High-Gloss', subtitle: '(Vibrant Photo Media)' },
  ],
  paper_type: [
    { id: '350_matte', title: '350 GSM Matte', subtitle: '(Smooth Calendered)' },
    { id: '350_gloss', title: '350 GSM Gloss', subtitle: '(High Sheen Finish)' },
    { id: '400_velvet', title: '400 GSM Velvet Card', subtitle: '(Ultra-Thick Luxury)' },
  ],
  finishing: [
    { id: 'none', title: 'None' },
    { id: 'hot_foil', title: 'Hot Foil Stamping', subtitle: '(Gold / Silver)' },
    { id: 'embossing', title: 'Embossing', subtitle: '(3D Raised)' },
    { id: 'spot_uv', title: 'Spot Gloss UV', subtitle: '(High-Luster Accent)' },
    { id: 'matte_lam', title: 'Matte Lamination', subtitle: '(Velvet Touch)' },
    { id: 'gloss_lam', title: 'Gloss Lamination', subtitle: '(Crystal Clear)' },
  ],
  cutting_style: [
    { id: 'square_cut', title: 'Standard Square Cut', subtitle: '(90° Crisp Corners)' },
    { id: 'round_corners', title: 'Die-Cut Rounded', subtitle: '(6mm Radius Corners)' },
  ],
  insert: [
    { id: 'none', title: 'None' },
    { id: 'foam', title: 'Foam Insert', subtitle: '(High Density)' },
    { id: 'velvet_foam', title: 'Velvet Foam', subtitle: '(Luxury Flocked)' },
    { id: 'cardboard_divider', title: 'Cardboard Divider', subtitle: '(Die-Cut Partitions)' },
  ],
};

interface DynamicProductViewProps {
  product: DynamicProduct;
}

export function DynamicProductView({ product }: DynamicProductViewProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const editCartItemParam = searchParams.get('editCartItem');
  const editCartIdxParam = searchParams.get('editCartIdx');
  const isEditCartMode = Boolean(editCartItemParam || editCartIdxParam !== null);
  const editingCartItemRef = useRef<{
    cartItemId?: string;
    index?: number;
    jobName?: string | null;
    artworkFiles?: Record<string, any>;
    artworkUrl?: string | null;
    artworkStorageKey?: string | null;
    designNotes?: string;
  } | null>(null);
  const hasHydratedEditRef = useRef(false);
  const [singleQtyInput, setSingleQtyInput] = useState<string | null>(null);
  const { user } = useAuth();
  const { settings } = useSiteSettings();
  const { isWishlisted, toggleWishlist } = useWishlist();
  const wishlisted = isWishlisted(product.id, product.slug);

  // Check if product specifically has dimensional input fields configured in DB or is custom rigid box
  const hasDimensionalInputs = useMemo(() => {
    const rawCodes = (product.optionGroups || []).map((g) => (g.code || '').toLowerCase());
    return (
      rawCodes.includes('box_length_mm') ||
      rawCodes.includes('length_mm') ||
      rawCodes.includes('dimensions_mm') ||
      product.slug === 'custom-rigid-box'
    );
  }, [product.optionGroups, product.slug]);

  const productBanner = product.banner;
  const hasEnabledBanner = Boolean(
    productBanner?.isEnabled &&
      (productBanner.desktopImageUrl || productBanner.mobileImageUrl)
  );

  // Curated Images: only use pink rigid box showcase for custom-rigid-box
  const galleryImages = useMemo(() => {
    if (product.images && product.images.length > 0) {
      return product.images.map((img) => ({
        url: resolveImageUrl(img.url),
        alt: img.altText || product.name,
      }));
    }

    if (product.slug === 'custom-rigid-box') {
      return [
        {
          url: 'https://images.unsplash.com/photo-1549465220-1a8b9238cd48?auto=format&fit=crop&w=1000&q=85',
          alt: 'Custom Luxury Rigid Box - Angled View with Gold Interior',
        },
        {
          url: 'https://images.unsplash.com/photo-1584824486509-112e4181ff6b?auto=format&fit=crop&w=1000&q=85',
          alt: 'Custom Rigid Box - Open Lid View with Gold Foil Monogram',
        },
        {
          url: 'https://images.unsplash.com/photo-1513519245088-0e12902e5a38?auto=format&fit=crop&w=1000&q=85',
          alt: 'Custom Rigid Box - Closed Box with Luxury Ribbon Accent',
        },
        {
          url: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=1000&q=85',
          alt: 'Custom Rigid Box - Matchbox Slide Out Drawer Style',
        },
        {
          url: 'https://images.unsplash.com/photo-1589829085413-56de8ae18c73?auto=format&fit=crop&w=1000&q=85',
          alt: 'Custom Rigid Box - Hot Foil Stamped Logo Close-Up',
        },
      ];
    }

    return [
      {
        url: product.category?.image || 'https://images.unsplash.com/photo-1541701494587-cb58502866ab?auto=format&fit=crop&w=1000&q=85',
        alt: product.name,
      },
    ];
  }, [product.images, product.name, product.slug, product.category]);

  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [isPreviewModalOpen, setIsPreviewModalOpen] = useState(false);
  const [isDesignerModalOpen, setIsDesignerModalOpen] = useState(false);
  const mainImageTouchXRef = useRef<number | null>(null);
  const thumbStripRef = useRef<HTMLDivElement>(null);

  // Keep the active thumbnail visible in the horizontally scrollable strip
  useEffect(() => {
    const strip = thumbStripRef.current;
    if (!strip) return;
    const activeThumb = strip.querySelector<HTMLElement>(`[data-thumb-idx="${activeImageIdx}"]`);
    activeThumb?.scrollIntoView({ behavior: 'smooth', inline: 'nearest', block: 'nearest' });
  }, [activeImageIdx]);

  // -------------------------------------------------------------
  // 1. OPTION GROUPS RESOLUTION (Strictly Connected Groups Only)
  // -------------------------------------------------------------
  const effectiveOptionGroups = useMemo(() => {
    const raw = product.optionGroups && product.optionGroups.length > 0 ? product.optionGroups : [];

    // Filter out internal dimension fields if handled by dimensional calculator
    const filtered = raw.filter(
      (g) => !['box_length_mm', 'box_width_mm', 'box_height_mm', 'length_mm', 'width_mm', 'height_mm'].includes(g.code)
    );

    // If product has option groups configured in DB, sort and return ONLY those!
    if (filtered.length > 0) {
      return [...filtered].sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
    }

    // ONLY for custom-rigid-box showcase product if DB groups are empty
    if (product.slug === 'custom-rigid-box') {
      return [
        {
          id: 'box_style',
          name: 'Box Style',
          code: 'box_style',
          inputType: 'SELECT',
          description: 'Select structural architecture',
          isRequired: true,
          isCustomerVisible: true,
          sortOrder: 1,
          isActive: true,
          options: FALLBACK_GROUP_OPTIONS.box_style.map((o) => ({
            id: o.id,
            groupId: 'box_style',
            label: o.title,
            value: o.id,
            priceModifierType: 'FIXED',
            priceModifier: 0,
            sortOrder: 1,
            isDefault: o.id === 'lid_base',
            isActive: true,
          })),
        },
        {
          id: 'board_thickness',
          name: 'Board Thickness',
          code: 'board_thickness',
          inputType: 'SELECT',
          description: 'Rigid greyboard core density',
          isRequired: true,
          isCustomerVisible: true,
          sortOrder: 2,
          isActive: true,
          options: FALLBACK_GROUP_OPTIONS.board_thickness.map((o) => ({
            id: o.id,
            groupId: 'board_thickness',
            label: o.title,
            value: o.id,
            priceModifierType: 'FIXED',
            priceModifier: 0,
            sortOrder: 1,
            isDefault: o.id === '1000gsm',
            isActive: true,
          })),
        },
        {
          id: 'outer_wrap',
          name: 'Outer Wrap Material',
          code: 'outer_wrap',
          inputType: 'SELECT',
          description: 'Exterior specialty paper wrap',
          isRequired: true,
          isCustomerVisible: true,
          sortOrder: 3,
          isActive: true,
          options: FALLBACK_GROUP_OPTIONS.outer_wrap.map((o) => ({
            id: o.id,
            groupId: 'outer_wrap',
            label: o.title,
            value: o.id,
            priceModifierType: 'FIXED',
            priceModifier: 0,
            sortOrder: 1,
            isDefault: o.id === 'coated_art',
            isActive: true,
          })),
        },
        {
          id: 'finishing',
          name: 'Finishing Options',
          code: 'finishing',
          inputType: 'SELECT',
          description: 'Foil stamping, lamination & embossing',
          isRequired: false,
          isCustomerVisible: true,
          sortOrder: 4,
          isActive: true,
          options: FALLBACK_GROUP_OPTIONS.finishing.map((o) => ({
            id: o.id,
            groupId: 'finishing',
            label: o.title,
            value: o.id,
            priceModifierType: 'FIXED',
            priceModifier: 0,
            sortOrder: 1,
            isDefault: o.id === 'none',
            isActive: true,
          })),
        },
      ] as ProductOptionGroup[];
    }

    // STRICT: No unwanted options! Only return connected option groups.
    return [];
  }, [product.optionGroups, product.slug]);

  // Selections state (single values or multi-select arrays)
  const [selectedOptions, setSelectedOptions] = useState<Record<string, any>>(() => {
    const initial: Record<string, any> = {};
    for (const group of effectiveOptionGroups) {
      if (group.inputType === 'MULTI_SELECT' || group.selectionBehavior === 'MULTIPLE') {
        const defaults = (group.options || []).filter((o) => o.isDefault).map((o) => o.value);
        initial[group.code] = defaults;
      } else if (group.options && group.options.length > 0) {
        const def = group.options.find((o) => o.isDefault) || group.options[0];
        initial[group.code] = def.value;
      } else {
        const fallbacks = FALLBACK_GROUP_OPTIONS[group.code];
        if (fallbacks && fallbacks.length > 0) {
          initial[group.code] = fallbacks[0].id;
        }
      }
    }
    return initial;
  });

  // -------------------------------------------------------------
  // 2. PERSONALIZATION TEMPLATE ENGINE (/admin/personalization-templates)
  // -------------------------------------------------------------
  const [personalizationTemplate, setPersonalizationTemplate] = useState<PersonalizationTemplate | null>(
    product.personalizationTemplate || null
  );
  const [isLoadingPersonalization, setIsLoadingPersonalization] = useState(false);

  useEffect(() => {
    if (product.personalizationTemplate) {
      setPersonalizationTemplate(product.personalizationTemplate);
      return;
    }
    if (product.personalizationTemplateId && !personalizationTemplate) {
      setIsLoadingPersonalization(true);
      api
        .getPublicPersonalizationTemplate(product.personalizationTemplateId)
        .then((tmpl) => setPersonalizationTemplate(tmpl))
        .catch(() => {})
        .finally(() => setIsLoadingPersonalization(false));
    }
  }, [product.personalizationTemplate, product.personalizationTemplateId, personalizationTemplate]);

  // Personalization Shared & Itemized Values
  const [personalizationSharedValues, setPersonalizationSharedValues] = useState<Record<string, any>>({});
  const [personalizationItemValues, setPersonalizationItemValues] = useState<Array<Record<string, any>>>([]);
  const [isBulkPasteModalOpen, setIsBulkPasteModalOpen] = useState(false);
  const [bulkPasteText, setBulkPasteText] = useState('');
  const [showAllPersonalizationItems, setShowAllPersonalizationItems] = useState(false);
  const [personalizationErrors, setPersonalizationErrors] = useState<Record<string, string>>({});

  // Dimensional State
  const [length, setLength] = useState(220);
  const [width, setWidth] = useState(160);
  const [height, setHeight] = useState(60);
  const [selectedPreset, setSelectedPreset] = useState('a5');

  const volume = useMemo(() => {
    return Math.max(0, length * width * height);
  }, [length, width, height]);

  // Quantity & Pricing Tiers
  const minQty = Math.max(1, Number(product.minQuantity) || 1);
  const maxQty = Math.max(minQty, Number(product.maxQuantity) || 100000);
  const baseRate = Math.max(1, Number(product.basePrice) || 500);

  // Option A: Single Fixed Quantity -> Quantity Range Brackets (1–10, 11–20, 21–50, 51–100 pcs)
  // Option B: Bulk Quantity Range -> Discrete Fixed Quantity Tiers (100, 1,000, 25,000 pcs)
  const isRangeBracketMode = product.pricingModel === 'SINGLE_FIXED_QUANTITY';
  const isIncrementalMode =
    isRangeBracketMode ||
    (product.quantityStep !== undefined && product.quantityStep !== null
      ? Number(product.quantityStep) > 0
      : false);
  const quantityStep = isIncrementalMode ? Math.max(1, Number(product.quantityStep) || (isRangeBracketMode ? 1 : 100)) : 0;

  const quantityTiers = useMemo(() => {
    // 1. Strict priority: Check base rate tiers configured in Stage 5 (Product Base Price by Quantity)
    const baseMatrices = (product.pricingMatrices || []).filter((m) => {
      const c = (m.attributeCombination as any) || {};
      const isBase =
        c.isBasePrice === true ||
        c.type === 'BASE' ||
        Object.keys(c).filter(
          (k) =>
            !['label', 'rangeLabel', 'discountPercent', 'isBasePrice', 'type', 'isExcluded', 'status', 'totalPrice', 'price'].includes(k)
        ).length === 0;
      if (!isBase || c.isExcluded || c.status === 'EXCLUDED') return false;

      const q = Number(m.minQty);
      const maxQ = m.maxQty && Number(m.maxQty) >= q ? Number(m.maxQty) : q;
      const isRange = maxQ > q;

      // Single Fixed Quantity mode: only include range brackets (1-10, 11-20, etc.)
      // Bulk Quantity Range mode: only include discrete single quantities (100, 1000, etc.)
      if (isRangeBracketMode ? !isRange : isRange) return false;

      return Number(m.unitPrice) > 0 || Number(c.totalPrice) > 0 || Number(c.price) > 0;
    });

    if (baseMatrices.length > 0) {
      const sorted = [...baseMatrices].sort((a, b) => Number(a.minQty) - Number(b.minQty));
      const tierList: Array<{
        quantity: number;
        minQty: number;
        maxQty: number;
        isRange: boolean;
        label: string;
        unitPrice: number;
        totalPrice: number;
        maxTotalPrice: number;
        isConfiguredFromMatrix: boolean;
      }> = [];

      for (const m of sorted) {
        const q = Number(m.minQty);
        const maxQ = m.maxQty && Number(m.maxQty) >= q ? Number(m.maxQty) : q;
        const isRange = maxQ > q;
        const c = (m.attributeCombination as any) || {};
        const exactTotal = c.totalPrice ?? c.price;
        const uPrice = Number(m.unitPrice) || (exactTotal && q > 0 ? Number(exactTotal) / q : 0);
        const tPrice =
          exactTotal !== undefined && exactTotal !== null && Number(exactTotal) > 0
            ? Number(exactTotal)
            : Math.round(uPrice * q);
        const maxTPrice = isRange ? Math.round(uPrice * maxQ) : tPrice;
        const label = c.label || m.label || (isRange ? `${q}–${maxQ} units` : `${q} units`);

        if (q > 0 && !tierList.some((t) => t.minQty === q && t.maxQty === maxQ)) {
          tierList.push({
            quantity: q,
            minQty: q,
            maxQty: maxQ,
            isRange,
            label,
            unitPrice: uPrice,
            totalPrice: tPrice,
            maxTotalPrice: maxTPrice,
            isConfiguredFromMatrix: true,
          });
        }
      }

      return tierList;
    }

    // 2. Secondary priority: Check any active pricing matrices from Stage 5 (Combination Matrix)
    if (product.pricingMatrices && product.pricingMatrices.length > 0) {
      const activeMatrices = product.pricingMatrices.filter((m) => {
        const c = (m.attributeCombination as any) || {};
        if (c.isExcluded || c.status === 'EXCLUDED' || Number(m.unitPrice) <= 0) return false;
        const q = Number(m.minQty);
        const maxQ = m.maxQty && Number(m.maxQty) >= q ? Number(m.maxQty) : q;
        const isRange = maxQ > q;
        if (isRangeBracketMode ? !isRange : isRange) return false;
        return true;
      });

      if (activeMatrices.length > 0) {
        const qtyMap = new Map<number, { minQty: number; maxQty: number; isRange: boolean; price: number; label?: string }>();
        for (const pm of activeMatrices) {
          const q = Number(pm.minQty);
          const maxQ = pm.maxQty && Number(pm.maxQty) >= q ? Number(pm.maxQty) : q;
          const isRange = maxQ > q;
          const price = Number(pm.unitPrice);
          if (q > 0 && (!qtyMap.has(q) || price < (qtyMap.get(q)?.price ?? Infinity))) {
            const c = (pm.attributeCombination as any) || {};
            qtyMap.set(q, { minQty: q, maxQty: maxQ, isRange, price, label: c.label || pm.label });
          }
        }

        const sortedQuantities = Array.from(qtyMap.keys()).sort((a, b) => a - b);
        return sortedQuantities.map((q) => {
          const item = qtyMap.get(q)!;
          const unitPrice = item.price || 1;
          return {
            quantity: q,
            minQty: item.minQty,
            maxQty: item.maxQty,
            isRange: item.isRange,
            label: item.label || (item.isRange ? `${item.minQty}–${item.maxQty} units` : `${q} units`),
            unitPrice,
            totalPrice: Math.round(unitPrice * q),
            maxTotalPrice: Math.round(unitPrice * item.maxQty),
            isConfiguredFromMatrix: true,
          };
        });
      }
    }

    // 3. Tertiary priority: Check configured tiers in additionalPricings from Stage 5
    if (product.additionalPricings && product.additionalPricings.length > 0) {
      const activeAddonTiers = product.additionalPricings.filter((t) => {
        const q = Number(t.minQty);
        const maxQ = t.maxQty && Number(t.maxQty) >= q ? Number(t.maxQty) : q;
        const isRange = maxQ > q;
        if (isRangeBracketMode ? !isRange : isRange) return false;
        return q > 0;
      });

      if (activeAddonTiers.length > 0) {
        const seen = new Set<string>();
        const list: Array<any> = [];
        const sorted = [...activeAddonTiers].sort((a, b) => Number(a.minQty) - Number(b.minQty));
        for (const t of sorted) {
          const q = Number(t.minQty);
          const maxQ = t.maxQty && Number(t.maxQty) >= q ? Number(t.maxQty) : q;
          const key = `${q}-${maxQ}`;
          if (!seen.has(key)) {
            seen.add(key);
            const isRange = maxQ > q;
            const refP = Number(product.basePrice) > 0 ? Number(product.basePrice) / (minQty || 1) : 1;
            list.push({
              quantity: q,
              minQty: q,
              maxQty: maxQ,
              isRange,
              label: isRange ? `${q}–${maxQ} units` : `${q} units`,
              unitPrice: refP,
              totalPrice: Math.round(refP * q),
              maxTotalPrice: Math.round(refP * maxQ),
              isConfiguredFromMatrix: true,
            });
          }
        }
        return list;
      }
    }

    // 4. Fallback ONLY when product has ZERO configured tiers anywhere in Stage 5:
    // Only display minQty — do NOT generate arbitrary unnecessary quantities (like minQty*2, minQty*3)!
    const officialBaseRate = Number(product.basePrice) || 500;
    const refUnitPrice = minQty > 0 ? officialBaseRate / minQty : officialBaseRate;
    const unitP = Math.round(refUnitPrice * 100) / 100;
    return [{
      quantity: minQty,
      minQty,
      maxQty: minQty,
      isRange: false,
      label: `${minQty} units`,
      unitPrice: unitP,
      totalPrice: Math.round(unitP * minQty),
      maxTotalPrice: Math.round(unitP * minQty),
      isConfiguredFromMatrix: false,
    }];
  }, [product.pricingMatrices, product.additionalPricings, product.pricingModel, product.basePrice, minQty]);

  const [selectedQuantity, setSelectedQuantity] = useState<number>(() => {
    return quantityTiers[0]?.quantity || minQty;
  });

  const isSingleQuantityMode =
    isRangeBracketMode || product.pricingModel === 'SINGLE';
  const isExceedingSingleMax = isSingleQuantityMode && selectedQuantity > maxQty;
  const quantityValidationError = useMemo(() => {
    if (selectedQuantity < minQty) {
      return `Minimum order quantity is ${minQty}.`;
    }
    if (!isSingleQuantityMode) {
      if (isIncrementalMode && quantityStep > 0 && (selectedQuantity - minQty) % quantityStep !== 0) {
        return `Quantity must be in increments of ${quantityStep} starting from ${minQty}.`;
      }
      if (
        !isIncrementalMode &&
        quantityTiers.length > 0 &&
        !quantityTiers.some((t) =>
          t.isRange
            ? selectedQuantity >= t.minQty && selectedQuantity <= t.maxQty
            : selectedQuantity === t.quantity,
        )
      ) {
        return 'Please select a valid quantity tier.';
      }
    }
    return null;
  }, [selectedQuantity, minQty, isSingleQuantityMode, isIncrementalMode, quantityStep, quantityTiers]);

  const handleContactSalesWhatsapp = () => {
    const whatsappClean = (settings.contactWhatsapp || '').replace(/[^0-9]/g, '');
    if (!whatsappClean) return;

    const specs: string[] = [];
    if (hasDimensionalInputs) {
      specs.push(`Dimensions: ${length} x ${width} x ${height} mm`);
    }
    for (const grp of effectiveOptionGroups) {
      if (rulesEvaluation.groupStatus?.[grp.code]?.isHiddenByRule) continue;
      const val = selectedOptions[grp.code];
      if (val === undefined || val === null || val === '') continue;
      if (Array.isArray(val)) {
        const labels = val
          .map((v) => grp.options.find((o) => o.value === v)?.label || v)
          .join(', ');
        if (labels) specs.push(`${grp.name}: ${labels}`);
      } else {
        const label = grp.options.find((o) => o.value === val)?.label || String(val);
        specs.push(`${grp.name}: ${label}`);
      }
    }

    const productUrl = typeof window !== 'undefined' ? window.location.href : '';
    const message = [
      'Hello Print Bazar Team,',
      '',
      'I would like to request a quotation for the following product.',
      '',
      `Product: ${product.name}`,
      `Required Quantity: ${selectedQuantity}`,
      `Selected Specifications: ${specs.length > 0 ? specs.join(' | ') : 'Standard'}`,
      '',
      'Please provide a quotation for this requirement.',
      '',
      `Product Link: ${productUrl}`,
      '',
      'Thank you.',
    ].join('\n');

    window.open(
      `https://wa.me/${whatsappClean}?text=${encodeURIComponent(message)}`,
      '_blank',
      'noopener,noreferrer',
    );
  };

  // -------------------------------------------------------------
  // RULES ENGINE INTEGRATION (ProductConfigurationRule)
  // -------------------------------------------------------------
  const rulesEvaluation: ConfigurationEvaluationResult = useMemo(() => {
    if (!product.configurationRules || product.configurationRules.length === 0) {
      return {
        isValid: true,
        errors: [],
        visibleGroupCodes: effectiveOptionGroups.map((g) => g.code),
        groupStatus: {},
        optionStatus: {},
        invalidCombinations: [],
        sanitizedSelections: selectedOptions,
        changedSelections: [],
        activeCharges: [],
      };
    }
    return evaluateProductConfiguration(
      effectiveOptionGroups as any,
      product.configurationRules as any,
      selectedOptions
    );
  }, [product.configurationRules, selectedOptions, effectiveOptionGroups]);

  // -------------------------------------------------------------
  // VARIANT-WISE QUANTITY STATE & COMBINED MATRIX (selectionBehavior === 'VARIANT_WISE')
  // -------------------------------------------------------------
  const [variantQuantities, setVariantQuantities] = useState<Record<string, number>>({});

  const variantWiseGroups = useMemo(() => {
    return effectiveOptionGroups.filter((g) => g.selectionBehavior === 'VARIANT_WISE');
  }, [effectiveOptionGroups]);

  const hasVariantWiseGroups = variantWiseGroups.length > 0;

  // Multi-dimensional variant matrix (e.g. Colors x Size)
  const isCombinedVariantMatrix = useMemo(() => {
    if (
      product.allowMultipleVariants &&
      Array.isArray(product.variantDimensions) &&
      product.variantDimensions.length >= 2
    ) {
      const dim1Code = product.variantDimensions[0].toLowerCase();
      const dim2Code = product.variantDimensions[1].toLowerCase();
      const hasDim1 = variantWiseGroups.some((g) => g.code.toLowerCase() === dim1Code);
      const hasDim2 = variantWiseGroups.some((g) => g.code.toLowerCase() === dim2Code);
      return hasDim1 && hasDim2;
    }
    return false;
  }, [variantWiseGroups, product.allowMultipleVariants, product.variantDimensions]);

  // Identify Dimension 1 (e.g. Colors as Rows) and Dimension 2 (e.g. Size as Columns)
  const combinedDimensions = useMemo(() => {
    if (!isCombinedVariantMatrix || !Array.isArray(product.variantDimensions) || product.variantDimensions.length < 2) {
      return null;
    }
    const dim1Code = product.variantDimensions[0].toLowerCase();
    const dim2Code = product.variantDimensions[1].toLowerCase();
    const dim1 = variantWiseGroups.find((g) => g.code.toLowerCase() === dim1Code);
    const dim2 = variantWiseGroups.find((g) => g.code.toLowerCase() === dim2Code);
    if (dim1 && dim2) return { dim1, dim2 };
    return null;
  }, [isCombinedVariantMatrix, variantWiseGroups, product.variantDimensions]);

  // Total allocated across the entire variant matrix
  const totalVariantAllocated = useMemo(() => {
    if (!hasVariantWiseGroups) return selectedQuantity;
    if (isCombinedVariantMatrix) {
      return Object.values(variantQuantities).reduce((acc, q) => acc + (Number(q) || 0), 0);
    }
    const grp = variantWiseGroups[0];
    return (grp.options || []).reduce((acc, opt) => acc + (Number(variantQuantities[opt.value]) || 0), 0);
  }, [hasVariantWiseGroups, isCombinedVariantMatrix, variantWiseGroups, variantQuantities, selectedQuantity]);

  const remainingVariantQty = selectedQuantity - totalVariantAllocated;

  // Single rule: Total Allocated across the combined matrix MUST equal Selected Order Quantity
  const isVariantAllocationValid = useMemo(() => {
    if (!hasVariantWiseGroups) return true;
    return totalVariantAllocated === selectedQuantity;
  }, [hasVariantWiseGroups, totalVariantAllocated, selectedQuantity]);

  // Serialized variantLines payload for backend quote calculation & OrderItemVariant creation
  const variantLinesPayload = useMemo(() => {
    if (!hasVariantWiseGroups) return undefined;
    const lines: Array<{
      code: string;
      optionCode: string;
      qty: number;
      quantity: number;
      combination: Record<string, string>;
    }> = [];

    if (isCombinedVariantMatrix) {
      for (const [key, q] of Object.entries(variantQuantities)) {
        const qty = Number(q) || 0;
        if (qty > 0) {
          const combination: Record<string, string> = {};
          for (const part of key.split('|')) {
            const [grpCode, valCode] = part.split(':');
            if (grpCode && valCode) combination[grpCode] = valCode;
          }
          lines.push({
            code: Object.values(combination).join('-'),
            optionCode: Object.values(combination).join('-'),
            qty,
            quantity: qty,
            combination,
          });
        }
      }
    } else {
      const grp = variantWiseGroups[0];
      for (const opt of grp.options || []) {
        const q = Number(variantQuantities[opt.value]) || 0;
        if (q > 0) {
          lines.push({
            code: opt.value,
            optionCode: opt.value,
            qty: q,
            quantity: q,
            combination: { [grp.code]: opt.value },
          });
        }
      }
    }
    return lines.length > 0 ? lines : undefined;
  }, [hasVariantWiseGroups, isCombinedVariantMatrix, variantWiseGroups, variantQuantities]);

  // Dynamic Key Points / Highlights with fallback
  const displayedKeyPoints = useMemo(() => {
    if (Array.isArray(product.keyPoints) && product.keyPoints.length > 0) {
      const valid = product.keyPoints.filter((kp) => kp && kp.trim() !== '');
      if (valid.length > 0) return valid;
    }
    return [
      'High quality materials & vibrant inks',
      'Multiple sizes, styles & customization formats',
      'Custom finishes: matte, gloss, UV, foil stamping',
      'Precision die-cut trims & reinforced hardware',
      'Low MOQ & progressive bulk discounts',
      'Free pre-flight artwork proofing by experts',
    ];
  }, [product.keyPoints]);

  // Identify active matched tier (handles range brackets like 51–100)
  const activeMatchedTier = useMemo(() => {
    return (
      quantityTiers.find((t) =>
        t.isRange
          ? selectedQuantity >= t.minQty && selectedQuantity <= t.maxQty
          : t.quantity === selectedQuantity
      ) ||
      quantityTiers.find((t) => t.quantity === selectedQuantity) ||
      quantityTiers[0]
    );
  }, [quantityTiers, selectedQuantity]);

  const quantityTierDropdownOptions = useMemo<QuantityTierDropdownOption[]>(() => {
    if (!quantityTiers || quantityTiers.length === 0) return [];

    const rawTiers = quantityTiers.map((t) => {
      const q = Math.max(1, t.quantity);
      let optionsUnitModifier = 0;
      let bulkAddonTotal = 0;

      for (const group of effectiveOptionGroups) {
        const selectedVal = selectedOptions[group.code];
        if (!selectedVal) continue;
        const valList = Array.isArray(selectedVal) ? selectedVal : [selectedVal];
        for (const v of valList) {
          const addonCharge = getOptionAdditionalTierCharge(
            product.additionalPricings,
            group.code,
            String(v),
            q,
          );
          if (addonCharge && !addonCharge.isExcluded) {
            if (addonCharge.chargeBasis === 'PERCENTAGE') {
              optionsUnitModifier += (t.unitPrice || 0) * (addonCharge.unitPrice / 100);
            } else {
              bulkAddonTotal += addonCharge.unitPrice;
            }
          } else {
            const opt = group.options?.find((o) => o.value === v);
            if (opt && opt.priceModifier) {
              const modNum = Number(opt.priceModifier) || 0;
              if (opt.priceModifierType === 'PERCENTAGE') {
                optionsUnitModifier += (t.unitPrice || 0) * (modNum / 100);
              } else {
                optionsUnitModifier += modNum;
              }
            }
          }
        }
      }

      const effectiveBaseUnit = Math.max(0, (t.unitPrice || 0) + optionsUnitModifier);
      const tierTotalPrice =
        !t.isRange && optionsUnitModifier === 0 && bulkAddonTotal === 0
          ? t.totalPrice
          : Math.round((effectiveBaseUnit * q + bulkAddonTotal) * 100) / 100;
      const unroundedUnitPrice = q > 0 ? tierTotalPrice / q : effectiveBaseUnit;

      return {
        quantity: t.quantity,
        minQty: t.minQty,
        maxQty: t.maxQty,
        isRange: t.isRange,
        label: t.label,
        totalPrice: tierTotalPrice,
        unroundedUnitPrice,
      };
    });

    const baseUnitPrice = rawTiers[0]?.unroundedUnitPrice || 0;

    return rawTiers.map((tier, idx) => {
      const isBase = idx === 0;
      let savingsPercent = 0;
      if (!isBase && baseUnitPrice > 0 && tier.unroundedUnitPrice < baseUnitPrice) {
        const rawSavings = ((baseUnitPrice - tier.unroundedUnitPrice) / baseUnitPrice) * 100;
        const rounded = Math.round(rawSavings);
        if (rounded > 0) savingsPercent = rounded;
      }
      return {
        ...tier,
        isBase,
        savingsPercent,
      };
    });
  }, [quantityTiers, effectiveOptionGroups, selectedOptions, product.additionalPricings]);

  // Resolved weight for matched bulk range bracket
  const configuredBracketWeightGrams = useMemo(() => {
    if (!isRangeBracketMode) return null;
    const bulkWeights = Array.isArray((product as any).bulkTierWeights) ? (product as any).bulkTierWeights : [];
    if (bulkWeights.length === 0) return null;
    const match = bulkWeights.find((b: any) => {
      const minQ = Number(b.minQty || 0);
      const maxQ = b.maxQty ? Number(b.maxQty) : Infinity;
      return selectedQuantity >= minQ && selectedQuantity <= maxQ;
    });
    return match && Number(match.unitWeightGrams) > 0 ? Number(match.unitWeightGrams) : null;
  }, [isRangeBracketMode, product, selectedQuantity]);

  // Delivery & PIN Code State
  const [deliveryPincode, setDeliveryPincode] = useState<string>('');
  const [shippingQuote, setShippingQuote] = useState<any | null>(null);
  const [isCheckingPincode, setIsCheckingPincode] = useState(false);
  const [pincodeMessage, setPincodeMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Mobile sticky bottom bar visibility (gallery keeps a fixed 3:2 aspect)
  const [showMobileStickyBar, setShowMobileStickyBar] = useState(false);
  const priceSectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleScroll = () => {
      if (priceSectionRef.current) {
        const rect = priceSectionRef.current.getBoundingClientRect();
        const isReached = rect.top <= window.innerHeight - 50;
        setShowMobileStickyBar((prev) => (prev === isReached ? prev : isReached));
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();

    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Authoritative Weight Resolution for Storefront (Model A vs Model B)
  const storefrontWeightInfo = useMemo(() => {
    let productWeight = 0;
    const tareWeight = Number((product as any).packagingProfile?.weightGrams ?? 200);

    if (product.pricingModel === 'BULK_RANGE') {
      // MODEL B: BULK_QUANTITY_RANGE
      // Retrieve total weight associated with that discrete tier directly (never multiplied by qty)
      const bulkWeights = Array.isArray((product as any).bulkTierWeights) ? (product as any).bulkTierWeights : [];
      const exact = bulkWeights.find((b: any) => Number(b.minQty) === selectedQuantity);
      if (exact && (Number(exact.totalProductWeightGrams) > 0 || Number(exact.unitWeightGrams) > 0)) {
        productWeight = Number(exact.totalProductWeightGrams ?? exact.unitWeightGrams);
      } else {
        const sorted = [...bulkWeights].sort((a: any, b: any) => Number(a.minQty || 0) - Number(b.minQty || 0));
        const bracket = sorted.find((b: any) => {
          const minQ = Number(b.minQty || 0);
          const maxQ = b.maxQty ? Number(b.maxQty) : Infinity;
          return selectedQuantity >= minQ && selectedQuantity <= maxQ;
        }) || (sorted.length > 0 ? sorted[sorted.length - 1] : null);

        if (bracket && (Number(bracket.totalProductWeightGrams) > 0 || Number(bracket.unitWeightGrams) > 0)) {
          const baseW = Number(bracket.totalProductWeightGrams ?? bracket.unitWeightGrams);
          const baseQ = Math.max(1, Number(bracket.minQty || 1));
          productWeight = Math.round(selectedQuantity * (baseW / baseQ) * 100) / 100;
        } else {
          productWeight = Math.round(selectedQuantity * (Number(product.unitWeightGrams) || 2.0) * 100) / 100;
        }
      }
    } else {
      // MODEL A: SINGLE_FIXED_QUANTITY
      // Total Product Weight = Actual Order Quantity × Weight Per Piece
      const perPiece = Number(product.unitWeightGrams) > 0 ? Number(product.unitWeightGrams) : 2.0;
      productWeight = Math.round(selectedQuantity * perPiece * 100) / 100;
    }

    const netProductWeight = shippingQuote?.productWeightGrams ?? productWeight;
    const actualPackagingWeight = shippingQuote?.packaging?.weightGrams ?? tareWeight;
    const totalShipmentWeight = shippingQuote?.actualWeightGrams ?? Math.round((netProductWeight + actualPackagingWeight) * 100) / 100;
    const billableWeight = shippingQuote?.billableWeightGrams ?? totalShipmentWeight;

    return {
      productWeightGrams: netProductWeight,
      packagingWeightGrams: actualPackagingWeight,
      actualWeightGrams: totalShipmentWeight,
      billableWeightGrams: billableWeight,
    };
  }, [product, selectedQuantity, shippingQuote]);

  // Strict enforcement: If incremental mode is OFF, ensure selectedQuantity snaps to a valid fixed tier or range
  useEffect(() => {
    if (!isIncrementalMode && quantityTiers.length > 0) {
      const isMatchingTier = quantityTiers.some((t) =>
        t.isRange ? selectedQuantity >= t.minQty && selectedQuantity <= t.maxQty : t.quantity === selectedQuantity
      );
      if (!isMatchingTier) {
        setSelectedQuantity(quantityTiers[0].quantity);
      }
    }
  }, [isIncrementalMode, quantityTiers, selectedQuantity]);

  const handleDecrementQty = () => {
    if (!isIncrementalMode) return;
    setSelectedQuantity((prev) => Math.max(minQty, prev - quantityStep));
  };

  const handleIncrementQty = () => {
    if (!isIncrementalMode) return;
    setSelectedQuantity((prev) => Math.min(maxQty, prev + quantityStep));
  };

  const handleDirectQuantityChange = (val: number) => {
    if (!isIncrementalMode) return;
    const clamped = Math.max(minQty, Math.min(maxQty, val));
    setSelectedQuantity(clamped);
  };

  // Ensure personalizationItemValues matches selectedQuantity
  useEffect(() => {
    setPersonalizationItemValues((prev) => {
      const next = [...prev];
      while (next.length < selectedQuantity) {
        next.push({});
      }
      return next.slice(0, selectedQuantity);
    });
  }, [selectedQuantity]);

  // Artwork Upload State (Synced with Cart Drawer)
  const [uploadedArtwork, setUploadedArtwork] = useState<{
    fileUrl: string;
    originalFileName: string;
    fileSize: number;
    mimeType?: string;
    storageKey?: string;
  } | null>(null);

  // Authoritative Pricing State (Strict Stage 5 Initial Values)
  const [serverUnitPrice, setServerUnitPrice] = useState<number>(() => {
    const s = quantityTiers[0]?.totalPrice || baseRate;
    return quantityTiers[0]?.unitPrice || (minQty > 0 ? s / minQty : baseRate);
  });
  const [serverSubtotal, setServerSubtotal] = useState<number>(() => {
    return quantityTiers[0]?.totalPrice || baseRate;
  });
  const [serverTax, setServerTax] = useState<number>(() => {
    const s = quantityTiers[0]?.totalPrice || baseRate;
    return Math.round(s * 0.18 * 100) / 100;
  });
  const [serverGrandTotal, setServerGrandTotal] = useState<number>(() => {
    const s = quantityTiers[0]?.totalPrice || baseRate;
    const t = Math.round(s * 0.18 * 100) / 100;
    return Math.round((s + t) * 100) / 100;
  });
  const [isCalculatingPrice, setIsCalculatingPrice] = useState(false);

  // Cart Drawer & Auth Modals
  const [isCartDrawerOpen, setIsCartDrawerOpen] = useState(false);
  const [activeCartItem, setActiveCartItem] = useState<CartDrawerItem | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

  // Resolve Artwork Matrix configuration dynamically from Product Setup Studio
  const resolvedArtwork = useMemo(() => {
    return resolveArtworkConditions(
      product.configurationRules || [],
      selectedOptions,
      {
        artworkRequirement: product.artworkRequirement || undefined,
        artworkFileFormats: product.artworkFileFormats,
        maxArtworkFileSizeMb: product.maxArtworkFileSizeMb,
        minimumArtworkMegapixels: product.minimumArtworkMegapixels ?? undefined,
        designServiceRequirement: product.designServiceRequirement,
        designServiceFee: (product as any).designServiceFee ?? (product as any).designServicePrice,
      },
      product.optionGroups || []
    );
  }, [product, selectedOptions]);

// Helper to detect if user selections, configuration rules, or product settings mandate design service
function detectIsDesignServiceSelected(
  selectedOptions: Record<string, any>,
  optionGroups: ProductOptionGroup[],
  resolvedArtwork: { designFee?: number; designServiceRequirement?: string; artworkStatus?: string },
  productDesignReq?: string
): boolean {
  // Check user selections
  for (const [key, val] of Object.entries(selectedOptions || {})) {
    if (val === undefined || val === null) continue;
    const normKey = String(key).toLowerCase().replace(/[^a-z0-9]/g, '');
    if (normKey.includes('design') || normKey.includes('artworkservice') || normKey.includes('hireservice')) {
      const strVal = String(val).toLowerCase().trim();
      if (strVal === 'no' || strVal === 'false' || strVal === 'none' || strVal.includes('upload') || strVal.includes('own_file')) {
        return false;
      }
      if (strVal === 'yes' || strVal === 'true' || strVal === 'required' || strVal.includes('hire') || strVal.includes('assist') || strVal.includes('need') || strVal.includes('yes_please')) {
        return true;
      }
    }
  }

  // Check group names/codes
  for (const grp of optionGroups || []) {
    const normName = String(grp.name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const normCode = String(grp.code || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    if (
      normName.includes('design') ||
      normCode.includes('design') ||
      normName.includes('artwork') ||
      normCode.includes('artwork') ||
      normName.includes('designer')
    ) {
      const val = selectedOptions[grp.code] ?? selectedOptions[grp.id];
      if (val !== undefined && val !== null) {
        const opt = grp.options?.find((o) => o.value === val || (o as any).id === val);
        const rawVal = opt?.label || opt?.value || val;
        const strVal = String(rawVal).toLowerCase().trim();
        if (
          strVal === 'no' ||
          strVal === 'false' ||
          strVal === 'none' ||
          strVal.includes('upload') ||
          strVal.includes('own_file') ||
          strVal.includes('self') ||
          strVal.includes('provide_own') ||
          strVal.includes('skip')
        ) {
          return false;
        }
        if (
          strVal === 'yes' ||
          strVal === 'true' ||
          strVal === 'required' ||
          strVal.includes('hire') ||
          strVal.includes('assist') ||
          strVal.includes('need') ||
          strVal.includes('yes_please')
        ) {
          return true;
        }
      }
    }
  }

  // Check rule outcome or product requirement
  if (resolvedArtwork.designServiceRequirement === 'REQUIRED' || productDesignReq === 'REQUIRED') {
    return true;
  }
  if (resolvedArtwork.designFee !== undefined && Number(resolvedArtwork.designFee) > 0 && resolvedArtwork.artworkStatus === 'DISABLED') {
    return true;
  }

  return false;
}

  // Real-time authoritative computation of active design fee and production totals
  const isDesignServiceSelected = useMemo(() => {
    return detectIsDesignServiceSelected(
      selectedOptions,
      effectiveOptionGroups,
      resolvedArtwork,
      product.designServiceRequirement
    );
  }, [selectedOptions, effectiveOptionGroups, resolvedArtwork, product.designServiceRequirement]);

  const activeDesignFee = useMemo(() => {
    if (!isDesignServiceSelected) return 0;
    return (
      resolvedArtwork.designFee !== undefined && Number(resolvedArtwork.designFee) > 0
        ? Number(resolvedArtwork.designFee)
        : Number((product as any).designServiceFee ?? (product as any).designServicePrice) > 0
        ? Number((product as any).designServiceFee ?? (product as any).designServicePrice)
        : 150
    );
  }, [isDesignServiceSelected, resolvedArtwork.designFee, product]);

  const rawArtworkPrice = Number(product.artworkPrice) || 0;

  // Base print subtotal (print items only, excluding design and artwork fees)
  const basePrintSubtotal = serverSubtotal;
  const productCourier = Number((product as any).courierCharge) || 0;
  const effectiveShippingFee =
    shippingQuote?.finalShippingAmount !== undefined && shippingQuote?.finalShippingAmount !== null
      ? Number(shippingQuote.finalShippingAmount)
      : shippingQuote?.isFreeShippingApplied
      ? 0
      : productCourier;

  const totalDesignCharge = Math.round((activeDesignFee + rawArtworkPrice) * 100) / 100;
  // Effective production subtotal including design service fee and artwork fee
  const effectiveSubtotal = Math.round((basePrintSubtotal + totalDesignCharge) * 100) / 100;
  // Taxable Base combines: Total Product Price + Design Charge + Delivery Charge
  const effectiveTaxableAmount = Math.round((effectiveSubtotal + effectiveShippingFee) * 100) / 100;
  // GST (18%) on combined Total Product Price + Design Charge + Delivery Charge
  const effectiveTax = Math.round(effectiveTaxableAmount * 0.18 * 100) / 100;
  // Total Payable includes the 18% GST
  const effectiveGrandTotal = Math.round((effectiveTaxableAmount + effectiveTax) * 100) / 100;

  // Server Quote Recalculation
  useEffect(() => {
    let isCancelled = false;

    // Immediately synchronize with the exact matched Stage 5 tier and client-side option modifiers (zero stale lag!)
    const matched =
      quantityTiers.find((t) =>
        t.isRange
          ? selectedQuantity >= t.minQty && selectedQuantity <= t.maxQty
          : t.quantity === selectedQuantity
      ) || quantityTiers[0];

    // Calculate option price modifiers across all selected options (including Additional Pricing Tiers)
    let optionsUnitModifier = 0;
    let bulkAddonTotal = 0;
    for (const group of effectiveOptionGroups) {
      const selectedVal = selectedOptions[group.code];
      if (!selectedVal) continue;
      const valList = Array.isArray(selectedVal) ? selectedVal : [selectedVal];
      for (const v of valList) {
        const addonCharge = getOptionAdditionalTierCharge(
          product.additionalPricings,
          group.code,
          String(v),
          selectedQuantity
        );

        if (addonCharge && !addonCharge.isExcluded) {
          if (addonCharge.chargeBasis === 'PERCENTAGE') {
            const baseU = matched?.unitPrice || 0;
            optionsUnitModifier += (baseU * (addonCharge.unitPrice / 100));
          } else {
            // Model 3: Additional Cost = Configured Flat Add-on Amount for the Matched Quantity Tier (Flat per order)
            bulkAddonTotal += addonCharge.unitPrice;
          }
        } else {
          const opt = group.options?.find((o) => o.value === v);
          if (opt && opt.priceModifier) {
            const modNum = Number(opt.priceModifier) || 0;
            if (opt.priceModifierType === 'PERCENTAGE') {
              const baseU = matched?.unitPrice || 0;
              optionsUnitModifier += (baseU * (modNum / 100));
            } else {
              optionsUnitModifier += modNum;
            }
          }
        }
      }
    }

    const effectiveBaseUnit = Math.max(0, (matched?.unitPrice || 0) + optionsUnitModifier);
    const syncSubtotal =
      matched && !matched.isRange && selectedQuantity === matched.quantity && optionsUnitModifier === 0 && bulkAddonTotal === 0
        ? matched.totalPrice
        : Math.round(((effectiveBaseUnit * selectedQuantity) + bulkAddonTotal) * 100) / 100;
    const syncUnitPrice =
      selectedQuantity > 0 ? Math.round((syncSubtotal / selectedQuantity) * 10000) / 10000 : effectiveBaseUnit;
    const syncCourier = Number((product as any).courierCharge) || 0;
    const syncTaxable = Math.round((syncSubtotal + activeDesignFee + rawArtworkPrice + syncCourier) * 100) / 100;
    const syncTax = Math.round(syncTaxable * 0.18 * 100) / 100;
    const syncGrandTotal = Math.round((syncTaxable + syncTax) * 100) / 100;

    setServerUnitPrice(syncUnitPrice);
    setServerSubtotal(syncSubtotal);
    setServerTax(syncTax);
    setServerGrandTotal(syncGrandTotal);

    async function fetchServerQuote() {
      setIsCalculatingPrice(true);
      try {
        const payloadFields: Record<string, any> = { ...selectedOptions };
        if (hasDimensionalInputs) {
          payloadFields.length_mm = length;
          payloadFields.width_mm = width;
          payloadFields.height_mm = height;
        }

        const isDesignWanted = detectIsDesignServiceSelected(
          selectedOptions,
          effectiveOptionGroups,
          resolvedArtwork,
          product.designServiceRequirement
        );

        const optPayload = Object.entries(selectedOptions)
          .filter(([k, v]) => {
            if (v === undefined || v === null || v === '') return false;
            if (rulesEvaluation.groupStatus?.[k]?.isHiddenByRule === true) return false;
            return true;
          })
          .map(([k, v]) => ({
            optionCode: k,
            valueCode: Array.isArray(v) ? v.join(',') : String(v),
          }));

        if (isExceedingSingleMax || selectedQuantity < minQty) {
          return;
        }

        const quote = await api.calculateQuote({
          productId: product.id,
          quantity: selectedQuantity,
          options: optPayload,
          fieldValues: payloadFields,
          variantLines: variantLinesPayload,
          hasDesignService: isDesignWanted,
          shippingPincode: deliveryPincode && deliveryPincode.trim().length === 6 ? deliveryPincode.trim() : undefined,
        });

        if (!isCancelled && quote) {
          const uPrice = quote.unitPrice ?? syncUnitPrice;
          // Production subtotal reflects authoritative unit price including option & additional pricing
          const sTotal = Math.round(uPrice * selectedQuantity * 100) / 100;
          const designAmt = isDesignWanted ? (Number((product as any).designServiceFee ?? (product as any).designServicePrice) || 150) : 0;
          const artAmt = Number(product.artworkPrice) || 0;
          const shipAmt = quote.estimatedShipping !== undefined
            ? Number(quote.estimatedShipping)
            : (Number(quote.shipping?.finalShippingAmount) || (Number((product as any).courierCharge) || 0));
          const taxable = Math.round((sTotal + designAmt + artAmt + shipAmt) * 100) / 100;
          const tax = Math.round(taxable * 0.18 * 100) / 100;
          const gTotal = Math.round((taxable + tax) * 100) / 100;

          setServerUnitPrice(uPrice);
          setServerSubtotal(sTotal);
          setServerTax(tax);
          setServerGrandTotal(gTotal);
          if (quote.shipping) {
            setShippingQuote(quote.shipping);
          }
        }
      } catch (err) {
        // Fallback already synchronized from Stage 5 tier and additional pricings above
      } finally {
        if (!isCancelled) {
          setIsCalculatingPrice(false);
        }
      }
    }

    fetchServerQuote();

    return () => {
      isCancelled = true;
    };
  }, [
    product.id,
    selectedQuantity,
    selectedOptions,
    deliveryPincode,
    length,
    width,
    height,
    hasDimensionalInputs,
    quantityTiers,
    effectiveOptionGroups,
    resolvedArtwork,
    product.designServiceRequirement,
    product.additionalPricings,
    variantLinesPayload,
  ]);

  // Dimension Handlers
  const handleSelectPreset = (preset: PresetDimension) => {
    setSelectedPreset(preset.id);
    if (preset.id !== 'custom') {
      setLength(preset.length);
      setWidth(preset.width);
      setHeight(preset.height);
    }
  };

  const handleCustomDimensionChange = (type: 'L' | 'W' | 'H', val: number) => {
    setSelectedPreset('custom');
    if (type === 'L') setLength(val);
    if (type === 'W') setWidth(val);
    if (type === 'H') setHeight(val);
  };

  // Bulk Paste Handler for Per-Item Personalization
  const handleApplyBulkPaste = () => {
    if (!bulkPasteText.trim() || !personalizationTemplate) return;
    const lines = bulkPasteText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    const perItemFields = personalizationTemplate.fields.filter((f) => f.scope === 'PER_ITEM');
    if (perItemFields.length === 0) return;

    const updated = [...personalizationItemValues];
    lines.forEach((line, lineIdx) => {
      if (lineIdx < selectedQuantity) {
        if (!updated[lineIdx]) updated[lineIdx] = {};
        // If multiple per-item fields, split by comma or tab
        const parts = line.includes('\t') ? line.split('\t') : line.split(',');
        perItemFields.forEach((f, fIdx) => {
          if (parts[fIdx] !== undefined) {
            updated[lineIdx][f.code] = parts[fIdx].trim();
          } else if (fIdx === 0) {
            updated[lineIdx][f.code] = line.trim();
          }
        });
      }
    });

    setPersonalizationItemValues(updated);
    setIsBulkPasteModalOpen(false);
    setBulkPasteText('');
  };

  // Validation Before Add to Cart
  const validatePersonalization = (): boolean => {
    if (!personalizationTemplate || !personalizationTemplate.isActive) return true;
    const errors: Record<string, string> = {};

    // Validate PER_ORDER shared fields
    const sharedFields = personalizationTemplate.fields.filter((f) => f.scope === 'PER_ORDER');
    for (const f of sharedFields) {
      if (f.isRequired && !personalizationSharedValues[f.code]) {
        errors[f.code] = `${f.name} is required.`;
      }
    }

    // Validate PER_ITEM fields
    const perItemFields = personalizationTemplate.fields.filter((f) => f.scope === 'PER_ITEM');
    for (const f of perItemFields) {
      if (f.isRequired) {
        for (let i = 0; i < selectedQuantity; i++) {
          const val = personalizationItemValues[i]?.[f.code];
          if (!val || String(val).trim() === '') {
            errors[`item_${i}_${f.code}`] = `${f.name} is required for item #${i + 1}.`;
            break; // Stop at first missing item error for this field
          }
        }
      }
    }

    setPersonalizationErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Build the Authoritative Cart Item
  const buildCurrentCartItem = (): CartDrawerItem => {
    const matched =
      quantityTiers.find((t) =>
        t.isRange
          ? selectedQuantity >= t.minQty && selectedQuantity <= t.maxQty
          : t.quantity === selectedQuantity
      ) || quantityTiers[0];

    const finalSubtotal =
      serverSubtotal > 0
        ? serverSubtotal
        : matched
        ? (matched.isRange || selectedQuantity !== matched.quantity
            ? Math.round(matched.unitPrice * selectedQuantity)
            : matched.totalPrice)
        : baseRate;

    const finalUnitPrice =
      serverUnitPrice > 0
        ? serverUnitPrice
        : selectedQuantity > 0
        ? Math.round((finalSubtotal / selectedQuantity) * 10000) / 10000
        : matched?.unitPrice || 0;

    const finalTax =
      serverTax > 0 ? serverTax : Math.round(finalSubtotal * 0.18 * 100) / 100;

    const finalGrandTotal =
      serverGrandTotal > 0
        ? serverGrandTotal
        : Math.round((finalSubtotal + finalTax) * 100) / 100;

    const specificationsSnapshot: Record<string, any> = {
      quantity: selectedQuantity,
      ...selectedOptions,
    };

    if (hasDimensionalInputs) {
      specificationsSnapshot.length = length;
      specificationsSnapshot.width = width;
      specificationsSnapshot.height = height;
      specificationsSnapshot.dimensions = `${length} × ${width} × ${height} mm`;
      specificationsSnapshot.volumeMm3 = volume;
    }

    const selectedOptionsSummary: Array<{ fieldLabel: string; value: string; priceAmount?: number }> = [];

    if (hasDimensionalInputs) {
      selectedOptionsSummary.push({
        fieldLabel: 'Dimensions',
        value: `${length} × ${width} × ${height} mm`,
        priceAmount: 0,
      });
    }

    // Multi-Variant combined breakdown in order snapshot
    if (isCombinedVariantMatrix && variantLinesPayload && variantLinesPayload.length > 0) {
      const comboSummaries = variantLinesPayload.map((line) => {
        const parts = Object.entries(line.combination).map(([gCode, vCode]) => {
          const grp = effectiveOptionGroups.find((g) => g.code === gCode);
          const opt = grp?.options?.find((o) => o.value === vCode);
          return opt?.label || vCode;
        });
        return `${parts.join(' / ')} (${line.quantity})`;
      });
      selectedOptionsSummary.push({
        fieldLabel: 'Variant Breakdown',
        value: comboSummaries.join(', '),
        priceAmount: 0,
      });
    }

    for (const group of effectiveOptionGroups) {
      if (group.selectionBehavior === 'VARIANT_WISE') {
        if (!isCombinedVariantMatrix) {
          const allocatedForGroup = (group.options || [])
            .map((o) => {
              const q = Number(variantQuantities[o.value]) || 0;
              return q > 0 ? `${o.label} (${q})` : null;
            })
            .filter(Boolean);

          if (allocatedForGroup.length > 0) {
            selectedOptionsSummary.push({
              fieldLabel: group.name,
              value: allocatedForGroup.join(', '),
              priceAmount: 0,
            });
          }
        }
      } else {
        const selectedVal = selectedOptions[group.code];
        const computeOptionCharge = (val: string): number => {
          const addonCharge = getOptionAdditionalTierCharge(
            product.additionalPricings,
            group.code,
            val,
            selectedQuantity,
          );
          if (addonCharge && !addonCharge.isExcluded) {
            if (addonCharge.chargeBasis === 'PERCENTAGE') {
              return Math.round(((matched?.unitPrice || 0) * (addonCharge.unitPrice / 100) * selectedQuantity) * 100) / 100;
            }
            return Math.round(addonCharge.unitPrice * 100) / 100;
          }
          const optMatch = group.options?.find((o) => o.value === val);
          if (optMatch && optMatch.priceModifier) {
            const modNum = Number(optMatch.priceModifier) || 0;
            if (optMatch.priceModifierType === 'PERCENTAGE') {
              return Math.round(((matched?.unitPrice || 0) * (modNum / 100) * selectedQuantity) * 100) / 100;
            }
            return Math.round(modNum * selectedQuantity * 100) / 100;
          }
          return 0;
        };

        if (Array.isArray(selectedVal)) {
          const totalMod = selectedVal.reduce((sum, v) => sum + computeOptionCharge(String(v)), 0);
          selectedOptionsSummary.push({
            fieldLabel: group.name,
            value: selectedVal.join(', '),
            priceAmount: Math.round(totalMod * 100) / 100,
          });
        } else {
          const optMatch = group.options?.find((o) => o.value === selectedVal);
          const fallbackMatch = FALLBACK_GROUP_OPTIONS[group.code]?.find((o) => o.id === selectedVal);
          const displayLabel = optMatch?.label || fallbackMatch?.title || selectedVal;

          if (displayLabel) {
            selectedOptionsSummary.push({
              fieldLabel: group.name,
              value: displayLabel,
              priceAmount: computeOptionCharge(String(selectedVal)),
            });
          }
        }
      }
    }

    // Attach Personalization Payload if template active
    let personalizationPayload: PersonalizationPayload | null = null;
    if (personalizationTemplate && personalizationTemplate.isActive) {
      personalizationPayload = {
        templateId: personalizationTemplate.id,
        templateCode: personalizationTemplate.code,
        sharedValues: personalizationSharedValues,
        perItemEntries: Array.from({ length: selectedQuantity }, (_, idx) => ({
          itemIndex: idx + 1,
          values: personalizationItemValues[idx] || {},
        })),
      };

      // Add summary line
      selectedOptionsSummary.push({
        fieldLabel: 'Personalization',
        value: `${personalizationTemplate.name} (${selectedQuantity} units personalized)`,
      });
    }

    const hasDesignService = detectIsDesignServiceSelected(
      selectedOptions,
      effectiveOptionGroups,
      resolvedArtwork,
      product.designServiceRequirement
    );

    const isDesignApplicable =
      hasDesignService ||
      (resolvedArtwork.designFee !== undefined && Number(resolvedArtwork.designFee) > 0) ||
      resolvedArtwork.designServiceRequirement === 'REQUIRED' ||
      product.designServiceRequirement === 'REQUIRED';

    const rawDesignFee = isDesignApplicable
      ? (resolvedArtwork.designFee !== undefined && Number(resolvedArtwork.designFee) > 0
          ? Number(resolvedArtwork.designFee)
          : Number((product as any).designServiceFee ?? (product as any).designServicePrice) > 0
          ? Number((product as any).designServiceFee ?? (product as any).designServicePrice)
          : 150)
      : 0;

    const rawArtworkPrice = Number(product.artworkPrice) || 0;
    const activeDesignFee = hasDesignService ? rawDesignFee : 0;

    const computedSubtotal = Math.round((finalSubtotal + activeDesignFee + rawArtworkPrice) * 100) / 100;
    const productCourier = Number((product as any).courierCharge) || 0;
    const finalShippingFee =
      shippingQuote?.finalShippingAmount !== undefined && shippingQuote?.finalShippingAmount !== null
        ? Number(shippingQuote.finalShippingAmount)
        : shippingQuote?.isFreeShippingApplied
        ? 0
        : productCourier;
    const taxableAmount = Math.round((computedSubtotal + finalShippingFee) * 100) / 100;
    const computedTax = Math.round(taxableAmount * 0.18 * 100) / 100;
    const computedGrandTotal = Math.round((taxableAmount + computedTax) * 100) / 100;

    const primaryProductImg =
      product.images?.find((img) => img.isPrimary)?.url || product.images?.[0]?.url || null;
    const preservedEdit = editingCartItemRef.current;

    return {
      cartItemId:
        preservedEdit?.cartItemId ||
        `cart-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      productId: product.id,
      productSlug: product.slug,
      productImage: primaryProductImg,
      productName: product.name,
      jobName: preservedEdit?.jobName ?? null,
      sku: product.sku,
      quantity: selectedQuantity,
      unitPrice: finalUnitPrice,
      baseProductPrice: matched?.totalPrice ?? finalSubtotal,
      totalPrice: finalSubtotal,
      subtotal: computedSubtotal,
      taxAmount: computedTax,
      grandTotal: computedGrandTotal,
      shippingFee: finalShippingFee,
      courierCharge: productCourier,
      shippingSnapshot: shippingQuote ? {
        ...shippingQuote,
        productWeightGrams: storefrontWeightInfo.productWeightGrams,
        packagingWeightGrams: storefrontWeightInfo.packagingWeightGrams,
        actualWeightGrams: storefrontWeightInfo.actualWeightGrams,
        billableWeightGrams: storefrontWeightInfo.billableWeightGrams,
      } : {
        productWeightGrams: storefrontWeightInfo.productWeightGrams,
        packagingWeightGrams: storefrontWeightInfo.packagingWeightGrams,
        actualWeightGrams: storefrontWeightInfo.actualWeightGrams,
        billableWeightGrams: storefrontWeightInfo.billableWeightGrams,
        finalShippingAmount: finalShippingFee,
      },
      hasDesignService,
      designServiceFee: activeDesignFee,
      artworkFee: rawArtworkPrice,
      specificationsSnapshot: {
        ...specificationsSnapshot,
        variantLines: variantLinesPayload,
      },
      variantLines: variantLinesPayload,
      selectedOptionsSummary,
      artworkConfig: {
        status: resolvedArtwork.artworkStatus,
        artworkUploadMode: resolvedArtwork.artworkUploadMode || 'FIXED',
        allowedFormats: resolvedArtwork.allowedFormats,
        maxFileSizeMb: resolvedArtwork.maxArtworkFileSizeMb,
        minimumMegapixels: resolvedArtwork.minimumArtworkMegapixels,
        slots:
          isSingleQuantityMode &&
          resolvedArtwork.artworkStatus !== 'DISABLED' &&
          resolvedArtwork.artworkUploadMode !== 'FLEXIBLE_COPIES'
            ? Array.from({ length: Math.max(1, selectedQuantity) }, (_, i) => {
                const existingSlot = resolvedArtwork.slots[i];
                if (existingSlot) return existingSlot;
                const label = i === 0 ? 'Front Side' : `Artwork File ${i + 1}`;
                return {
                  slotKey: `slot_${i + 1}_${label.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`,
                  label,
                  minMegapixels: resolvedArtwork.minimumArtworkMegapixels,
                  isRequired: resolvedArtwork.artworkStatus === 'REQUIRED',
                  isCustomerSupplied: true,
                };
              })
            : resolvedArtwork.slots,
        requireDesignBrief: resolvedArtwork.requireDesignBrief,
        showDesignBrief: resolvedArtwork.showDesignBrief,
        requireReferenceImage: resolvedArtwork.requireReferenceImage,
        matchedRuleName: resolvedArtwork.matchedRuleName,
        designServiceRequirement:
          hasDesignService
            ? 'REQUIRED'
            : (resolvedArtwork.designServiceRequirement && resolvedArtwork.designServiceRequirement !== 'DISABLED'
                ? resolvedArtwork.designServiceRequirement
                : product.designServiceRequirement === 'REQUIRED'
                ? 'REQUIRED'
                : 'DISABLED'),
        designServiceFee: isDesignApplicable ? rawDesignFee : 0,
        artworkPrice: rawArtworkPrice,
      },
      artworkFile: uploadedArtwork,
      artworkFiles: preservedEdit?.artworkFiles,
      artworkUrl: preservedEdit?.artworkUrl,
      artworkStorageKey: preservedEdit?.artworkStorageKey,
      designNotes: preservedEdit?.designNotes,
      designBrief: (preservedEdit as any)?.designBrief,
      personalization: personalizationPayload,
      paymentMode: 'FULL',
    };
  };

  // Prepopulate existing configuration when opened in Edit Cart Mode
  useEffect(() => {
    if (!isEditCartMode || hasHydratedEditRef.current) return;
    try {
      const raw = localStorage.getItem('pb2_cart');
      if (!raw) return;
      const cart = JSON.parse(raw);
      if (!Array.isArray(cart)) return;

      let idx = -1;
      if (editCartItemParam) {
        idx = cart.findIndex((it: any) => it.cartItemId === editCartItemParam);
      }
      if (idx < 0 && editCartIdxParam !== null) {
        const parsedIdx = parseInt(editCartIdxParam, 10);
        if (!isNaN(parsedIdx) && parsedIdx >= 0 && parsedIdx < cart.length) {
          idx = parsedIdx;
        }
      }
      if (idx < 0) return;

      const target = cart[idx];
      hasHydratedEditRef.current = true;
      editingCartItemRef.current = {
        cartItemId: target.cartItemId || `cart-${Date.now().toString(36)}-${idx}`,
        index: idx,
        jobName: target.jobName ?? null,
        artworkFiles: target.artworkFiles,
        artworkUrl: target.artworkUrl,
        artworkStorageKey: target.artworkStorageKey,
        designNotes: target.designNotes,
      };

      if (target.quantity && Number(target.quantity) > 0) {
        setSelectedQuantity(Number(target.quantity));
      }
      if (target.specificationsSnapshot) {
        const snap = target.specificationsSnapshot;
        const restoredOpts: Record<string, any> = {};
        for (const group of effectiveOptionGroups) {
          if (snap[group.code] !== undefined) {
            restoredOpts[group.code] = snap[group.code];
          }
        }
        if (Object.keys(restoredOpts).length > 0) {
          setSelectedOptions((prev) => ({ ...prev, ...restoredOpts }));
        }
        if (snap.length) setLength(Number(snap.length));
        if (snap.width) setWidth(Number(snap.width));
        if (snap.height) setHeight(Number(snap.height));
      }
      if (target.artworkFile) {
        setUploadedArtwork(target.artworkFile);
      }
      if (target.personalization) {
        if (target.personalization.sharedValues) {
          setPersonalizationSharedValues(target.personalization.sharedValues);
        }
        if (Array.isArray(target.personalization.perItemEntries)) {
          setPersonalizationItemValues(
            target.personalization.perItemEntries.map((e: any) => e.values || {}),
          );
        }
      }
    } catch {
      // ignore hydration errors
    }
  }, [isEditCartMode, editCartItemParam, editCartIdxParam, effectiveOptionGroups]);

  // Add to Cart / Update Cart
  const handleAddToCart = () => {
    if (!isVariantAllocationValid) {
      return;
    }
    if (!validatePersonalization()) {
      return;
    }

    const item = buildCurrentCartItem();

    try {
      const raw = localStorage.getItem('pb2_cart');
      let cart = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(cart)) cart = [];

      if (isEditCartMode) {
        const targetIdx =
          editingCartItemRef.current?.cartItemId
            ? cart.findIndex((it: any) => it.cartItemId === editingCartItemRef.current?.cartItemId)
            : -1;
        const fallbackIdx =
          targetIdx >= 0
            ? targetIdx
            : editingCartItemRef.current?.index !== undefined
            ? editingCartItemRef.current.index
            : -1;
        if (fallbackIdx >= 0 && fallbackIdx < cart.length) {
          cart[fallbackIdx] = item;
        } else {
          const normalizeConfigKey = (ci: any) =>
        JSON.stringify({
          productId: ci.productId || '',
          variantId: ci.variantId || ci.sku || '',
          selectedOptions: ci.selectedOptions || {},
          personalization: ci.personalization || ci.personalizationData || null,
          artworkRequirement: ci.artworkRequirement || null,
          designServiceRequirement: ci.designServiceRequirement || null,
          jobName: (ci.jobName || '').trim(),
          designBrief: ci.designBrief || null,
        });

      const incomingKey = normalizeConfigKey(item);
      const matchIdx = cart.findIndex((existing: any) => normalizeConfigKey(existing) === incomingKey);

      if (matchIdx >= 0) {
        const existing = cart[matchIdx];
        const mergedQty = Number(existing.quantity || 0) + Number(item.quantity || 0);
        const mergedTotal = Number(existing.totalPrice || 0) + Number(item.totalPrice || 0);
        cart[matchIdx] = {
          ...existing,
          quantity: mergedQty,
          totalPrice: mergedTotal,
          unitPrice: mergedQty > 0 ? mergedTotal / mergedQty : existing.unitPrice,
          artworkFiles: { ...(existing.artworkFiles || {}), ...(item.artworkFiles || {}) },
          artworkSets:
            Array.isArray(existing.artworkSets) || Array.isArray(item.artworkSets)
              ? [...(existing.artworkSets || []), ...(item.artworkSets || [])]
              : undefined,
        };
      } else {
        cart.push(item);
      }
        }
        localStorage.setItem('pb2_cart', JSON.stringify(cart));
        sessionStorage.setItem('pb2_active_cart', JSON.stringify(item));
        window.dispatchEvent(new Event('cart-updated'));
        router.push('/cart');
        return;
      }

      const normalizeConfigKey = (ci: any) =>
        JSON.stringify({
          productId: ci.productId || '',
          variantId: ci.variantId || ci.sku || '',
          selectedOptions: ci.selectedOptions || {},
          personalization: ci.personalization || ci.personalizationData || null,
          artworkRequirement: ci.artworkRequirement || null,
          designServiceRequirement: ci.designServiceRequirement || null,
          jobName: (ci.jobName || '').trim(),
          designBrief: ci.designBrief || null,
        });

      const incomingKey = normalizeConfigKey(item);
      const matchIdx = cart.findIndex((existing: any) => normalizeConfigKey(existing) === incomingKey);

      if (matchIdx >= 0) {
        const existing = cart[matchIdx];
        const mergedQty = Number(existing.quantity || 0) + Number(item.quantity || 0);
        const mergedTotal = Number(existing.totalPrice || 0) + Number(item.totalPrice || 0);
        cart[matchIdx] = {
          ...existing,
          quantity: mergedQty,
          totalPrice: mergedTotal,
          unitPrice: mergedQty > 0 ? mergedTotal / mergedQty : existing.unitPrice,
          artworkFiles: { ...(existing.artworkFiles || {}), ...(item.artworkFiles || {}) },
          artworkSets:
            Array.isArray(existing.artworkSets) || Array.isArray(item.artworkSets)
              ? [...(existing.artworkSets || []), ...(item.artworkSets || [])]
              : undefined,
        };
      } else {
        cart.push(item);
      }
      localStorage.setItem('pb2_cart', JSON.stringify(cart));
      sessionStorage.setItem('pb2_active_cart', JSON.stringify(item));
      window.dispatchEvent(new Event('cart-updated'));
    } catch (e) {
      console.warn('Storage error on Add to Cart', e);
    }

    setActiveCartItem(item);
    setIsCartDrawerOpen(true);
  };

  return (
    <div className="min-h-screen bg-white pb-24 lg:pb-16">
      {/* Separate Backend Product Banner (No Text) */}
      {hasEnabledBanner && productBanner && (
        <div className="store-container pt-4 sm:pt-6">
          <div className="overflow-hidden rounded-[14px] sm:rounded-2xl border border-neutral-200/80 bg-white shadow-xs">
            {productBanner.mobileImageUrl && (
              <img
                src={resolveImageUrl(productBanner.mobileImageUrl)}
                alt={product.name}
                className="w-full h-auto max-h-[260px] object-cover block sm:hidden"
              />
            )}
            <img
              src={resolveImageUrl(
                productBanner.desktopImageUrl || productBanner.mobileImageUrl
              )}
              alt={product.name}
              className={`w-full h-auto max-h-[240px] sm:max-h-[320px] lg:max-h-[380px] object-cover ${
                productBanner.mobileImageUrl ? 'hidden sm:block' : 'block'
              }`}
            />
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MAIN TWO-COLUMN LAYOUT                                   */}
      {/* ======================================================== */}
      <div className="store-container py-4 sm:py-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* ====================================================== */}
          {/* LEFT COLUMN: STICKY GALLERY (~5 Cols)                  */}
          {/* ====================================================== */}
          <div className="lg:col-span-5 lg:sticky lg:top-20 self-start space-y-4">
            {/* Main Product Showcase Box — fixed 3:2 aspect ratio, ~6px radius */}
            <div
              className="relative rounded-lg overflow-hidden bg-white border border-slate-200 shadow-sm aspect-square sm:aspect-[4/3.6] lg:aspect-[3/2.7] flex items-center justify-center group touch-pan-y"
              onTouchStart={(e) => {
                mainImageTouchXRef.current = e.touches[0]?.clientX ?? null;
              }}
              onTouchEnd={(e) => {
                const startX = mainImageTouchXRef.current;
                const endX = e.changedTouches[0]?.clientX;
                mainImageTouchXRef.current = null;
                if (startX == null || endX == null || galleryImages.length < 2) return;
                const deltaX = endX - startX;
                if (Math.abs(deltaX) < 40) return;
                if (deltaX < 0) {
                  setActiveImageIdx((prev) => (prev < galleryImages.length - 1 ? prev + 1 : 0));
                } else {
                  setActiveImageIdx((prev) => (prev > 0 ? prev - 1 : galleryImages.length - 1));
                }
              }}
            >
              <img
                src={galleryImages[activeImageIdx]?.url || galleryImages[0]?.url}
                alt={galleryImages[activeImageIdx]?.alt || product.name}
                className="w-full h-full object-cover object-center transition-transform duration-300 group-hover:scale-[1.02]"
                draggable={false}
              />

              {galleryImages.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveImageIdx((prev) => (prev > 0 ? prev - 1 : galleryImages.length - 1))
                    }
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 text-black shadow-md hover:bg-white flex items-center justify-center transition-all cursor-pointer z-10"
                    aria-label="Previous image"
                  >
                    <RiArrowLeftSLine className="w-6 h-6" />
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setActiveImageIdx((prev) => (prev < galleryImages.length - 1 ? prev + 1 : 0))
                    }
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 text-black shadow-md hover:bg-white flex items-center justify-center transition-all cursor-pointer z-10"
                    aria-label="Next image"
                  >
                    <RiArrowRightSLine className="w-6 h-6" />
                  </button>
                </>
              )}

              {hasDimensionalInputs && (
                <button
                  type="button"
                  onClick={() => setIsPreviewModalOpen(true)}
                  className="absolute bottom-3 right-3 z-10 bg-white/95 hover:bg-white text-slate-900 text-[11px] sm:text-xs font-bold px-3 py-1.5 rounded-lg shadow-sm border border-slate-200 flex items-center gap-1.5 transition-all cursor-pointer"
                >
                  <RiBox3Line className="w-3.5 h-3.5 text-[#F4C41C]" />
                  <span>View 3D</span>
                </button>
              )}
            </div>

            {/* Thumbnails Row — edge-to-edge images, no internal padding */}
            {galleryImages.length > 1 && (
              <div
                ref={thumbStripRef}
                className="flex gap-2.5 overflow-x-auto no-scrollbar scroll-smooth snap-x snap-mandatory pb-1"
              >
                {galleryImages.map((img, idx) => (
                  <button
                    key={idx}
                    type="button"
                    data-thumb-idx={idx}
                    onClick={() => setActiveImageIdx(idx)}
                    aria-label={`View image ${idx + 1}`}
                    aria-current={activeImageIdx === idx}
                    className={`shrink-0 w-20 h-20 sm:w-24 sm:h-24 snap-start rounded-md overflow-hidden border-2 transition-all cursor-pointer bg-slate-50 p-0 ${
                      activeImageIdx === idx
                        ? 'border-[#F4C41C] shadow-sm'
                        : 'border-slate-200 hover:border-slate-300'
                    }`}
                  >
                    <img src={img.url} alt={img.alt} className="w-full h-full object-cover p-0 m-0 block" draggable={false} />
                  </button>
                ))}
              </div>
            )}

          </div>

          {/* ====================================================== */}
          {/* RIGHT COLUMN: CONFIGURATION ENGINE (~7 Cols)           */}
          {/* ====================================================== */}
          <div className="lg:col-span-7 space-y-6">
            {/* Header Title & Badges */}
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-3">
                <h1 className="text-xl sm:text-2xl lg:text-[28px] font-bold text-neutral-900 tracking-tight font-sans">
                  {product.name}
                </h1>
                <button
                  type="button"
                  onClick={() => toggleWishlist(product.id, product.slug)}
                  aria-label={wishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
                  className={`p-2 sm:px-3 sm:py-1.5 rounded-xl border transition-all cursor-pointer shrink-0 shadow-2xs active:scale-95 flex items-center gap-1.5 ${
                    wishlisted
                      ? 'bg-rose-50 border-rose-200 text-rose-600'
                      : 'bg-white border-slate-200 text-slate-500 hover:text-black hover:border-slate-300'
                  }`}
                  title={wishlisted ? 'Saved in wishlist' : 'Save to wishlist'}
                >
                  <RiHeartFill className={`w-4 h-4 sm:w-4.5 sm:h-4.5 ${wishlisted ? 'text-rose-500' : 'text-slate-400'}`} />
                  <span className="text-xs font-semibold hidden sm:inline">
                    {wishlisted ? 'Saved' : 'Wishlist'}
                  </span>
                </button>
              </div>

              {/* Stock Status Badge removed per requirement */}
            </div>

            {/* ====================================================== */}
            {/* DIMENSIONS (MM) (When Product has Dimensional Inputs)  */}
            {/* ====================================================== */}
            {hasDimensionalInputs && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label className="text-[13px] font-bold text-slate-900 flex items-center gap-1.5">
                    <span>1. Dimensions (mm)</span>
                  </label>

                  <span className="text-[13px] font-mono font-semibold text-slate-700">
                    {length} × {width} × {height} mm
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <span className="text-[11px] uppercase font-bold text-slate-500">Length (L)</span>
                    <input
                      type="number"
                      min="50"
                      max="600"
                      value={length}
                      onChange={(e) => handleCustomDimensionChange('L', parseInt(e.target.value) || 0)}
                      className="w-full h-9 px-3 text-[13px] font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-black focus:ring-1 focus:ring-black"
                    />
                  </div>

                  <div className="space-y-1">
                    <span className="text-[11px] uppercase font-bold text-slate-500">Width (W)</span>
                    <input
                      type="number"
                      min="50"
                      max="600"
                      value={width}
                      onChange={(e) => handleCustomDimensionChange('W', parseInt(e.target.value) || 0)}
                      className="w-full h-9 px-3 text-[13px] font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-black focus:ring-1 focus:ring-black"
                    />
                  </div>

                  <div className="space-y-1">
                    <span className="text-[11px] uppercase font-bold text-slate-500">Height (H)</span>
                    <input
                      type="number"
                      min="20"
                      max="300"
                      value={height}
                      onChange={(e) => handleCustomDimensionChange('H', parseInt(e.target.value) || 0)}
                      className="w-full h-9 px-3 text-[13px] font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-black focus:ring-1 focus:ring-black"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  {DEFAULT_PRESET_DIMENSIONS.map((preset) => {
                    const isSelected = selectedPreset === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handleSelectPreset(preset)}
                        className={`px-3 py-1 text-[13px] rounded-lg transition-colors cursor-pointer font-medium ${
                          isSelected
                            ? 'bg-[#F4C41C] text-black font-bold border border-amber-300 shadow-2xs'
                            : 'bg-slate-50 text-slate-700 hover:bg-slate-100 border border-slate-200'
                        }`}
                      >
                        {preset.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* ====================================================== */}
            {/* CONFIGURATION RULES ALERTS (Invalid Combinations)     */}
            {/* ====================================================== */}
            {rulesEvaluation.invalidCombinations && rulesEvaluation.invalidCombinations.length > 0 && (
              <div className="space-y-2">
                {rulesEvaluation.invalidCombinations.map((inv, idx) => (
                  <div
                    key={idx}
                    className="p-3 bg-rose-50 border border-rose-200 text-rose-800 text-xs rounded-xl flex items-center gap-2 shadow-2xs"
                  >
                    <RiErrorWarningLine className="w-4 h-4 shrink-0 text-rose-600" />
                    <span>
                      <strong className="font-bold">{inv.ruleName}:</strong> {inv.message}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* ====================================================== */}
            {/* DYNAMIC OPTION GROUPS (From /admin/option-groups)       */}
            {/* ====================================================== */}
            {(() => {
              let hasRenderedCombinedMatrix = false;
              let renderedStepCounter = hasDimensionalInputs ? 1 : 0;
              const visibleOptionGroups = effectiveOptionGroups.filter(
                (group) =>
                  group.isCustomerVisible !== false &&
                  rulesEvaluation.groupStatus?.[group.code]?.isVisible !== false
              );

              return visibleOptionGroups.map((group) => {
                const isMulti = group.inputType === 'MULTI_SELECT' || group.selectionBehavior === 'MULTIPLE';
                const isInputText = ['TEXT', 'TEXTAREA', 'NUMBER', 'DATE'].includes((group.inputType || '').toUpperCase());

                const options =
                  group.options && group.options.length > 0
                    ? group.options.map((o) => {
                        let modifierText = '';
                        const addonCharge = getOptionAdditionalTierCharge(
                          product.additionalPricings,
                          group.code,
                          o.value,
                          selectedQuantity
                        );

                        if (addonCharge && !addonCharge.isExcluded && addonCharge.unitPrice > 0) {
                          if (addonCharge.chargeBasis === 'PERCENTAGE') {
                            modifierText = `+${addonCharge.unitPrice}%`;
                          } else {
                            modifierText = `+₹${addonCharge.unitPrice % 1 === 0 ? addonCharge.unitPrice : addonCharge.unitPrice.toFixed(2)}`;
                          }
                        } else {
                          const numMod = Number(o.priceModifier);
                          if (numMod > 0) {
                            modifierText = o.priceModifierType === 'PERCENTAGE' ? `+${numMod}%` : `+₹${numMod.toFixed(0)}`;
                          }
                        }

                        const isRuleDisabled = Boolean(
                          rulesEvaluation.optionStatus?.[`${group.code}:${o.value}`]?.isDisabled
                        );
                        const ruleReason = rulesEvaluation.optionStatus?.[`${group.code}:${o.value}`]?.disabledReason;

                        return {
                          id: o.value,
                          title: cleanOptionLabel(o.label),
                          subtitle: undefined,
                          imageUrl: o.imageUrl || null,
                          isExcluded: addonCharge?.isExcluded || isRuleDisabled,
                          disabledReason: ruleReason,
                        };
                      })
                    : FALLBACK_GROUP_OPTIONS[group.code] || [];

                const currentVal = selectedOptions[group.code];

                // ======================================================
                // CASE 1: COMBINED VARIANT MATRIX (e.g. Colors x Size)
                // ======================================================
                const isDimOfCombined = Boolean(
                  combinedDimensions &&
                  (group.code.toLowerCase() === combinedDimensions.dim1.code.toLowerCase() ||
                   group.code.toLowerCase() === combinedDimensions.dim2.code.toLowerCase())
                );

                if (group.selectionBehavior === 'VARIANT_WISE') {
                  if (isCombinedVariantMatrix && isDimOfCombined) {
                    if (hasRenderedCombinedMatrix) {
                      // Already rendered the combined matrix table for this group set
                      return null;
                    }
                    if (combinedDimensions) {
                      hasRenderedCombinedMatrix = true;
                      const groupStepNum = ++renderedStepCounter;
                      const { dim1, dim2 } = combinedDimensions;

                      return (
                        <div key="combined-variant-matrix" className="space-y-2.5">
                          {/* Header with Title and Live Counter */}
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <label className="text-[13px] font-bold text-slate-900 flex items-center gap-1.5">
                              <span>
                                {groupStepNum}. {dim1.name} × {dim2.name}
                              </span>
                            </label>

                            {/* Live Allocation Status Pill */}
                            <div className="flex items-center gap-2">
                              <span
                                className={`text-[13px] font-bold px-3 py-1 rounded-full border flex items-center gap-1.5 transition-colors ${
                                  totalVariantAllocated === selectedQuantity
                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                    : totalVariantAllocated < selectedQuantity
                                    ? 'bg-amber-50 text-amber-800 border-amber-300'
                                    : 'bg-rose-50 text-rose-800 border-rose-300'
                                }`}
                              >
                                <span
                                  className={`w-2 h-2 rounded-full ${
                                    totalVariantAllocated === selectedQuantity
                                      ? 'bg-emerald-500 animate-pulse'
                                      : totalVariantAllocated < selectedQuantity
                                      ? 'bg-amber-500'
                                      : 'bg-rose-500'
                                  }`}
                                />
                                {totalVariantAllocated === selectedQuantity
                                  ? `${totalVariantAllocated} / ${selectedQuantity} Allocated (Complete)`
                                  : totalVariantAllocated < selectedQuantity
                                  ? `${totalVariantAllocated} / ${selectedQuantity} Allocated (${remainingVariantQty} Remaining)`
                                  : `${totalVariantAllocated} / ${selectedQuantity} (Over by ${totalVariantAllocated - selectedQuantity})`}
                              </span>
                            </div>
                          </div>

                          <div className="p-4 bg-white border border-slate-200/90 rounded-2xl shadow-xs space-y-3">

                          {/* Desktop / Tablet Matrix Table */}
                          <div className="hidden sm:block overflow-x-auto">
                            <table className="w-full text-left text-xs border-collapse">
                              <thead>
                                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                                  <th className="py-2.5 px-3">{dim1.name} \ {dim2.name}</th>
                                  {dim2.options.map((colOpt) => (
                                    <th key={colOpt.value} className="py-2.5 px-3 text-center">
                                      <div>{colOpt.label}</div>
                                    </th>
                                  ))}
                                  <th className="py-2.5 px-3 text-right">Row Total</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100">
                                {dim1.options.map((rowOpt) => {
                                  let rowTotal = 0;
                                  return (
                                    <tr key={rowOpt.value} className="hover:bg-slate-50/60 transition-colors">
                                      <td className="py-3 px-3 font-bold text-slate-900 whitespace-nowrap">
                                        <span className="flex items-center gap-1.5">
                                          <span className="w-2.5 h-2.5 rounded-full bg-slate-400" />
                                          <span>{rowOpt.label}</span>
                                        </span>
                                      </td>
                                      {dim2.options.map((colOpt) => {
                                        const cellKey = `${dim1.code}:${rowOpt.value}|${dim2.code}:${colOpt.value}`;
                                        const isCellDisabled =
                                          rowOpt.isActive === false ||
                                          colOpt.isActive === false ||
                                          Boolean(rulesEvaluation.optionStatus?.[`${dim1.code}:${rowOpt.value}`]?.isDisabled) ||
                                          Boolean(rulesEvaluation.optionStatus?.[`${dim2.code}:${colOpt.value}`]?.isDisabled);
                                        const cellQty = isCellDisabled ? 0 : Number(variantQuantities[cellKey]) || 0;
                                        rowTotal += cellQty;

                                        return (
                                          <td key={colOpt.value} className="py-2 px-2 text-center">
                                            <div
                                              title={isCellDisabled ? 'Unavailable or disabled combination' : undefined}
                                              className={`inline-flex items-center border rounded-lg transition-all ${
                                                isCellDisabled
                                                  ? 'border-slate-200 bg-slate-100 opacity-40 cursor-not-allowed'
                                                  : cellQty > 0
                                                  ? 'border-slate-900 bg-amber-50/30 shadow-2xs'
                                                  : 'border-slate-200 bg-white'
                                              }`}
                                            >
                                              <button
                                                type="button"
                                                onClick={() => {
                                                  if (isCellDisabled) return;
                                                  const next = Math.max(0, cellQty - 1);
                                                  setVariantQuantities((prev) => ({ ...prev, [cellKey]: next }));
                                                }}
                                                disabled={isCellDisabled || cellQty <= 0}
                                                className="w-7 h-7 flex items-center justify-center text-slate-600 hover:bg-slate-100 disabled:opacity-30 disabled:hover:bg-transparent rounded-l-lg cursor-pointer disabled:cursor-not-allowed"
                                              >
                                                -
                                              </button>
                                              <input
                                                type="number"
                                                min={0}
                                                value={cellQty}
                                                disabled={isCellDisabled}
                                                onChange={(e) => {
                                                  if (isCellDisabled) return;
                                                  const val = Math.max(0, parseInt(e.target.value, 10) || 0);
                                                  setVariantQuantities((prev) => ({ ...prev, [cellKey]: val }));
                                                }}
                                                className="w-10 text-center text-xs font-bold bg-transparent border-none focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none text-slate-900 disabled:text-slate-400"
                                              />
                                              <button
                                                type="button"
                                                onClick={() => {
                                                  if (isCellDisabled) return;
                                                  setVariantQuantities((prev) => ({ ...prev, [cellKey]: cellQty + 1 }));
                                                }}
                                                disabled={isCellDisabled}
                                                className="w-7 h-7 flex items-center justify-center text-slate-600 hover:bg-slate-100 disabled:opacity-30 disabled:hover:bg-transparent rounded-r-lg cursor-pointer disabled:cursor-not-allowed"
                                              >
                                                +
                                              </button>
                                            </div>
                                          </td>
                                        );
                                      })}
                                      <td className="py-3 px-3 text-right font-mono font-bold text-slate-700">
                                        {rowTotal}
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                              <tfoot>
                                <tr className="bg-slate-50 border-t border-slate-200 font-bold text-slate-800">
                                  <td className="py-2.5 px-3">Column Totals</td>
                                  {dim2.options.map((colOpt) => {
                                    const colTotal = dim1.options.reduce((sum, rowOpt) => {
                                      const cellKey = `${dim1.code}:${rowOpt.value}|${dim2.code}:${colOpt.value}`;
                                      return sum + (Number(variantQuantities[cellKey]) || 0);
                                    }, 0);
                                    return (
                                      <td key={colOpt.value} className="py-2.5 px-3 text-center font-mono">
                                        {colTotal}
                                      </td>
                                    );
                                  })}
                                  <td className="py-2.5 px-3 text-right font-mono text-amber-900 bg-amber-100/50">
                                    {totalVariantAllocated}
                                  </td>
                                </tr>
                              </tfoot>
                            </table>
                          </div>

                          {/* Mobile View (Cards per Dim1) */}
                          <div className="sm:hidden space-y-3">
                            {dim1.options.map((rowOpt) => (
                              <div key={rowOpt.value} className="border border-slate-200 rounded-xl p-3 bg-slate-50/50">
                                <div className="font-bold text-xs text-slate-900 mb-2 flex items-center justify-between">
                                  <span>{rowOpt.label}</span>
                                  <span className="text-[11px] font-mono font-semibold text-slate-500">
                                    {dim2.options.reduce((sum, colOpt) => {
                                      const cellKey = `${dim1.code}:${rowOpt.value}|${dim2.code}:${colOpt.value}`;
                                      return sum + (Number(variantQuantities[cellKey]) || 0);
                                    }, 0)} units
                                  </span>
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                  {dim2.options.map((colOpt) => {
                                    const cellKey = `${dim1.code}:${rowOpt.value}|${dim2.code}:${colOpt.value}`;
                                    const isCellDisabled =
                                      rowOpt.isActive === false ||
                                      colOpt.isActive === false ||
                                      Boolean(rulesEvaluation.optionStatus?.[`${dim1.code}:${rowOpt.value}`]?.isDisabled) ||
                                      Boolean(rulesEvaluation.optionStatus?.[`${dim2.code}:${colOpt.value}`]?.isDisabled);
                                    const cellQty = isCellDisabled ? 0 : Number(variantQuantities[cellKey]) || 0;
                                    return (
                                      <div
                                        key={colOpt.value}
                                        title={isCellDisabled ? 'Unavailable or disabled combination' : undefined}
                                        className={`p-2 rounded-lg border flex items-center justify-between ${
                                          isCellDisabled
                                            ? 'bg-slate-100 opacity-40 border-slate-200 cursor-not-allowed'
                                            : 'bg-white border-slate-200'
                                        }`}
                                      >
                                        <span className="text-xs font-semibold">{colOpt.label}</span>
                                        <div className="flex items-center border border-slate-200 rounded">
                                          <button
                                            type="button"
                                            onClick={() => {
                                              if (isCellDisabled) return;
                                              const next = Math.max(0, cellQty - 1);
                                              setVariantQuantities((prev) => ({ ...prev, [cellKey]: next }));
                                            }}
                                            disabled={isCellDisabled || cellQty <= 0}
                                            className="w-6 h-6 flex items-center justify-center text-xs disabled:opacity-30 disabled:cursor-not-allowed"
                                          >-</button>
                                          <input
                                            type="number"
                                            min={0}
                                            value={cellQty}
                                            disabled={isCellDisabled}
                                            onChange={(e) => {
                                              if (isCellDisabled) return;
                                              const val = Math.max(0, parseInt(e.target.value, 10) || 0);
                                              setVariantQuantities((prev) => ({ ...prev, [cellKey]: val }));
                                            }}
                                            className="w-8 text-center text-xs font-bold border-none disabled:text-slate-400"
                                          />
                                          <button
                                            type="button"
                                            onClick={() => {
                                              if (isCellDisabled) return;
                                              setVariantQuantities((prev) => ({ ...prev, [cellKey]: cellQty + 1 }));
                                            }}
                                            disabled={isCellDisabled}
                                            className="w-6 h-6 flex items-center justify-center text-xs disabled:opacity-30 disabled:cursor-not-allowed"
                                          >+</button>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            ))}
                          </div>

                          {/* Inline Validation Alert */}
                          {totalVariantAllocated !== selectedQuantity && (
                            <div className={`p-3 rounded-xl text-xs flex items-center gap-2 border ${
                              totalVariantAllocated < selectedQuantity
                                ? 'bg-amber-50 text-amber-900 border-amber-200'
                                : 'bg-rose-50 text-rose-900 border-rose-200'
                            }`}>
                              <RiErrorWarningLine className="w-4 h-4 shrink-0" />
                              <span>
                                {totalVariantAllocated < selectedQuantity
                                  ? `Please distribute ${remainingVariantQty} more units across sizes and colors to match your total order quantity of ${selectedQuantity}.`
                                  : `Total variant quantity (${totalVariantAllocated}) exceeds your order quantity of ${selectedQuantity} by ${totalVariantAllocated - selectedQuantity}. Please reduce allocated quantities.`}
                              </span>
                            </div>
                          )}
                          </div>
                        </div>
                      );
                    }
                  }

                  // Single 1D Variant Group
                  const groupStepNum = ++renderedStepCounter;
                  const groupSum = (group.options || []).reduce(
                    (sum, o) => sum + (Number(variantQuantities[o.value]) || 0),
                    0
                  );
                  const isValid = groupSum === selectedQuantity;

                  return (
                    <div key={group.id || group.code} className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <label className="text-[13px] font-bold text-slate-900 flex items-center gap-1.5">
                          <span>{groupStepNum}. {group.name}</span>
                          {group.isRequired && <span className="text-rose-500 font-bold">*</span>}
                        </label>
                        <span
                          className={`text-[13px] font-bold px-2.5 py-0.5 rounded-full ${
                            isValid
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {groupSum} / {selectedQuantity} Allocated
                        </span>
                      </div>

                      <div className="border border-slate-200 rounded-xl overflow-hidden bg-white shadow-2xs">

                        <div className="p-3 bg-white">
                          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                            {(group.options && group.options.length > 0 ? group.options : []).map((opt) => {
                              const currentQty = Number(variantQuantities[opt.value]) || 0;
                              const isSelected = currentQty > 0;

                              return (
                                <div
                                  key={opt.id || opt.value}
                                  className={`p-3 rounded-xl border transition-all flex flex-col justify-between items-center text-center ${
                                    isSelected
                                      ? 'border-slate-900 bg-amber-50/20 shadow-xs'
                                      : 'border-slate-200 bg-white hover:border-slate-300'
                                  }`}
                                >
                                  <div className="mb-2 w-full">
                                    <span className="text-xs font-bold text-slate-800 block truncate">
                                      {opt.label}
                                    </span>
                                  </div>

                                  <div className="flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setVariantQuantities((prev) => ({
                                          ...prev,
                                          [opt.value]: Math.max(0, currentQty - 1),
                                        }));
                                      }}
                                      disabled={currentQty <= 0}
                                      className="w-7 h-7 rounded-full border border-slate-300 flex items-center justify-center hover:bg-slate-100 transition-colors text-slate-700 font-bold disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer text-xs"
                                    >
                                      -
                                    </button>
                                    <input
                                      type="number"
                                      min={0}
                                      value={currentQty}
                                      onChange={(e) => {
                                        const val = Math.max(0, parseInt(e.target.value, 10) || 0);
                                        setVariantQuantities((prev) => ({ ...prev, [opt.value]: val }));
                                      }}
                                      className="w-10 text-center font-bold text-xs border-none bg-transparent focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none text-slate-900"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setVariantQuantities((prev) => ({ ...prev, [opt.value]: currentQty + 1 }));
                                      }}
                                      className="w-7 h-7 rounded-full border border-slate-300 flex items-center justify-center hover:bg-slate-100 transition-colors text-slate-700 font-bold cursor-pointer text-xs"
                                    >
                                      +
                                    </button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        <div className="bg-slate-50 px-4 py-2.5 border-t border-slate-200 text-xs text-slate-600">
                          <span>
                            Total {group.name} Allocated: <strong className="text-slate-900 font-bold">{groupSum}</strong> of <strong className="text-slate-900 font-bold">{selectedQuantity}</strong>
                          </span>
                        </div>
                      </div>

                      {!isValid && (
                        <p className="text-rose-600 text-xs mt-1.5 font-medium flex items-center gap-1.5">
                          <RiErrorWarningLine className="w-4 h-4 shrink-0" />
                          <span>Please adjust quantities to match the total order quantity of {selectedQuantity} (Current: {groupSum}).</span>
                        </p>
                      )}
                    </div>
                  );
                }

                // ======================================================
                // CASE 2: DIRECT TEXT / NUMBER / DATE INPUT GROUPS
                // ======================================================
                const groupStepNum = ++renderedStepCounter;

                if (isInputText) {
                  return (
                    <div key={group.id || group.code} className="space-y-2.5">
                      <label className="text-[13px] font-bold text-slate-900 flex items-center gap-1.5">
                        <span>{groupStepNum}. {group.name}</span>
                        {group.isRequired && <span className="text-rose-500 font-bold">*</span>}
                      </label>

                      {group.inputType === 'TEXTAREA' ? (
                        <textarea
                          rows={2}
                          value={currentVal || ''}
                          onChange={(e) => setSelectedOptions((prev) => ({ ...prev, [group.code]: e.target.value }))}
                          placeholder={`Enter ${group.name}...`}
                          className="w-full px-3 py-2 text-[13px] bg-white border border-slate-300 rounded-xl focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 shadow-2xs"
                        />
                      ) : (
                        <input
                          type={group.inputType === 'NUMBER' ? 'number' : group.inputType === 'DATE' ? 'date' : 'text'}
                          value={currentVal || ''}
                          onChange={(e) => setSelectedOptions((prev) => ({ ...prev, [group.code]: e.target.value }))}
                          placeholder={`Enter ${group.name}...`}
                          className="w-full h-10 px-3 text-[13px] bg-white border border-slate-300 rounded-xl focus:outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500 shadow-2xs"
                        />
                      )}
                    </div>
                  );
                }

                // ======================================================
                // CASE 3: DROPDOWN (inputType === 'SELECT' without images)
                // ======================================================
                if (group.inputType === 'SELECT' && !options.some((o: any) => Boolean(o.imageUrl))) {
                  if (isMulti) {
                    const currentArr: string[] = Array.isArray(currentVal) ? currentVal : [];
                    return (
                      <div key={group.id || group.code} className="space-y-2.5">
                        <label className="text-[13px] font-bold text-slate-900 flex items-center gap-1.5">
                          <span>{groupStepNum}. {group.name}</span>
                          {group.isRequired && <span className="text-rose-500 font-bold">*</span>}
                        </label>

                        <div className="relative">
                          <select
                            value=""
                            onChange={(e) => {
                              const val = e.target.value;
                              if (val && !currentArr.includes(val)) {
                                setSelectedOptions((prev) => ({ ...prev, [group.code]: [...currentArr, val] }));
                              }
                            }}
                            className="w-full h-11 pl-3.5 pr-10 bg-white border border-slate-300 rounded-xl text-[13px] font-semibold text-slate-900 focus:outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 shadow-2xs cursor-pointer appearance-none"
                          >
                            <option value="">+ Add {group.name} option...</option>
                            {options.map((opt) => (
                              <option
                                key={opt.id}
                                value={opt.id}
                                disabled={opt.isExcluded || currentArr.includes(opt.id)}
                              >
                                {cleanOptionLabel(opt.title)} {opt.isExcluded ? '(Unavailable)' : ''}
                              </option>
                            ))}
                          </select>
                          <RiArrowDownSLine className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                        </div>

                        {/* Removable Selected Pills */}
                        {currentArr.length > 0 && (
                          <div className="flex flex-wrap gap-2 pt-1">
                            {currentArr.map((val) => {
                              const matched = options.find((o) => o.id === val);
                              return (
                                <span
                                  key={val}
                                  className="inline-flex items-center gap-1.5 px-3 py-1 bg-amber-50 border border-amber-300 text-amber-950 rounded-xl text-[13px] font-semibold shadow-2xs"
                                >
                                  <span>{cleanOptionLabel(matched?.title || val)}</span>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setSelectedOptions((prev) => ({
                                        ...prev,
                                        [group.code]: currentArr.filter((item) => item !== val),
                                      }));
                                    }}
                                    className="p-0.5 hover:bg-amber-200/60 rounded-full transition-colors cursor-pointer"
                                  >
                                    <RiCloseLine className="w-3.5 h-3.5 text-amber-900" />
                                  </button>
                                </span>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  }

                  // Single Select Dropdown
                  return (
                    <div key={group.id || group.code} className="space-y-2.5">
                      <label className="text-[13px] font-bold text-slate-900 flex items-center gap-1.5">
                        <span>{groupStepNum}. {group.name}</span>
                        {group.isRequired && <span className="text-rose-500 font-bold">*</span>}
                      </label>

                      <div className="relative">
                        <select
                          value={currentVal || ''}
                          onChange={(e) => setSelectedOptions((prev) => ({ ...prev, [group.code]: e.target.value }))}
                          className="w-full h-11 pl-3.5 pr-10 bg-white border border-slate-300 rounded-xl text-[13px] font-semibold text-slate-900 focus:outline-none focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 shadow-2xs cursor-pointer appearance-none"
                        >
                          <option value="" disabled>Select {group.name}...</option>
                          {options.map((opt) => (
                            <option
                              key={opt.id}
                              value={opt.id}
                              disabled={opt.isExcluded}
                            >
                              {cleanOptionLabel(opt.title)} {opt.isExcluded ? '(Unavailable)' : ''}
                            </option>
                          ))}
                        </select>
                        <RiArrowDownSLine className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
                      </div>
                    </div>
                  );
                }

                // ======================================================
                // CASE 4: CHECKBOX GROUP (inputType === 'CHECKBOX')
                // ======================================================
                if (group.inputType === 'CHECKBOX') {
                  return (
                    <div key={group.id || group.code} className="space-y-2.5">
                      <label className="text-[13px] font-bold text-slate-900 flex items-center gap-1.5">
                        <span>{groupStepNum}. {group.name}</span>
                        {group.isRequired && <span className="text-rose-500 font-bold">*</span>}
                      </label>

                      <div className="space-y-2">
                        {options.map((opt) => {
                          const isChecked = isMulti
                            ? Array.isArray(currentVal) && currentVal.includes(opt.id)
                            : currentVal === opt.id;

                          const toggleCheck = () => {
                            if (opt.isExcluded) return;
                            if (isMulti) {
                              const cur = Array.isArray(currentVal) ? [...currentVal] : [];
                              const next = isChecked ? cur.filter((x) => x !== opt.id) : [...cur, opt.id];
                              setSelectedOptions((prev) => ({ ...prev, [group.code]: next }));
                            } else {
                              setSelectedOptions((prev) => ({ ...prev, [group.code]: isChecked ? '' : opt.id }));
                            }
                          };

                          return (
                            <div
                              key={opt.id}
                              onClick={toggleCheck}
                              className={`flex items-center justify-between p-3 rounded-xl border transition-all cursor-pointer ${
                                opt.isExcluded
                                  ? 'border-slate-200 bg-slate-50 opacity-60 cursor-not-allowed'
                                  : isChecked
                                  ? 'border-slate-900 bg-amber-50/20 shadow-2xs'
                                  : 'border-slate-200 bg-white hover:border-slate-300'
                              }`}
                            >
                              <div className="flex items-center gap-2.5">
                                {isChecked ? (
                                  <RiCheckboxCircleFill className="w-5 h-5 text-slate-900 shrink-0" />
                                ) : (
                                  <RiCheckboxBlankCircleLine className="w-5 h-5 text-slate-400 shrink-0" />
                                )}
                                <div>
                                  <span className="text-[13px] font-bold text-slate-900">{cleanOptionLabel(opt.title)}</span>
                                  {opt.isExcluded && (
                                    <span className="text-[11px] text-rose-500 block font-medium">Unavailable</span>
                                  )}
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                }

                // ======================================================
                // CASE 5: TOGGLE SWITCH (inputType === 'TOGGLE')
                // ======================================================
                if (group.inputType === 'TOGGLE') {
                  const activeVal = options[0]?.id || 'true';
                  const isCurrentlyOn = currentVal === activeVal || currentVal === true || currentVal === 'yes';

                  return (
                    <div key={group.id || group.code} className="flex items-center justify-between p-3.5 rounded-2xl border border-slate-200 bg-white shadow-2xs">
                      <span className="text-[13px] font-bold text-slate-900 flex items-center gap-1.5">
                        <span>{groupStepNum}. {group.name}</span>
                        {group.isRequired && <span className="text-rose-500 font-bold">*</span>}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedOptions((prev) => ({
                            ...prev,
                            [group.code]: isCurrentlyOn ? (options[1]?.id || '') : activeVal,
                          }));
                        }}
                        className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                          isCurrentlyOn ? 'bg-slate-900' : 'bg-slate-200'
                        }`}
                      >
                        <span
                          className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                            isCurrentlyOn ? 'translate-x-5' : 'translate-x-0'
                          }`}
                        />
                      </button>
                    </div>
                  );
                }

                // ======================================================
                // CASE 6: RADIO / IMAGE OPTION CARDS
                // ======================================================
                return (
                  <div key={group.id || group.code} className="space-y-2.5">
                    <label className="text-[13px] font-bold text-slate-900 flex items-center gap-1.5">
                      <span>{groupStepNum}. {group.name}</span>
                      {group.isRequired && <span className="text-rose-500 font-bold">*</span>}
                    </label>

                    <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 gap-2">
                      {options.map((opt: any, optIdx: number) => {
                        const isSelected = isMulti
                          ? Array.isArray(currentVal) && currentVal.includes(opt.id)
                          : (currentVal || options[0]?.id) === opt.id;
                        const hasImage = Boolean(opt.imageUrl);

                        const handleCardClick = () => {
                          if (opt.isExcluded) return;
                          if (isMulti) {
                            const currentArr = Array.isArray(currentVal) ? [...currentVal] : [];
                            const nextArr = isSelected
                              ? currentArr.filter((item) => item !== opt.id)
                              : [...currentArr, opt.id];
                            setSelectedOptions((prev) => ({
                              ...prev,
                              [group.code]: nextArr,
                            }));
                          } else {
                            setSelectedOptions((prev) => ({
                              ...prev,
                              [group.code]: opt.id,
                            }));
                          }
                        };

                        return (
                          <button
                            key={`${group.code}-${opt.id || optIdx}`}
                            type="button"
                            disabled={opt.isExcluded}
                            onClick={handleCardClick}
                            className={`relative rounded-lg text-left transition-all h-full border-[1.5px] ${
                              hasImage
                                ? 'p-2 flex flex-col justify-between'
                                : 'px-3 py-2 flex flex-col justify-center min-h-[44px]'
                            } ${
                              opt.isExcluded
                                ? 'border-dashed border-slate-300 bg-slate-50 text-slate-400 cursor-not-allowed'
                                : isSelected
                                ? 'border-[#F4C41C] bg-[#FFF9E0] text-slate-900 cursor-pointer'
                                : 'border-slate-300 bg-white hover:border-slate-400 text-slate-800 cursor-pointer'
                            }`}
                          >
                            {hasImage && (
                              <div className="w-full aspect-square rounded-md bg-[#F7F7F7] overflow-hidden flex items-center justify-center p-1.5">
                                <img
                                  src={resolveImageUrl(opt.imageUrl)}
                                  alt={cleanOptionLabel(opt.title)}
                                  className={`w-full h-full object-contain ${opt.isExcluded ? 'opacity-65' : ''}`}
                                />
                              </div>
                            )}

                            <div className={hasImage ? 'mt-1.5' : ''}>
                              <span
                                className={`text-[13px] leading-snug block ${
                                  opt.isExcluded
                                    ? 'font-normal text-slate-500'
                                    : isSelected
                                    ? 'font-semibold text-slate-900'
                                    : 'font-normal text-slate-800'
                                }`}
                              >
                                {cleanOptionLabel(opt.title)}
                              </span>
                              {opt.isExcluded ? (
                                <span className="text-[11px] text-slate-400 block mt-0.5">
                                  Incompatible
                                </span>
                              ) : null}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              });
            })()}

            {/* ====================================================== */}
            {/* PERSONALIZATION SECTION (/admin/personalization-templates) */}
            {/* ====================================================== */}
            {(() => {
              const visibleGroupsList = effectiveOptionGroups.filter(
                (group) =>
                  group.isCustomerVisible !== false &&
                  rulesEvaluation.groupStatus?.[group.code]?.isVisible !== false
              );
              const combinedCollapsedCount =
                isCombinedVariantMatrix && combinedDimensions
                  ? Math.max(
                      0,
                      visibleGroupsList.filter(
                        (g) =>
                          g.selectionBehavior === 'VARIANT_WISE' &&
                          (g.code.toLowerCase() === combinedDimensions.dim1.code.toLowerCase() ||
                            g.code.toLowerCase() === combinedDimensions.dim2.code.toLowerCase())
                      ).length - 1
                    )
                  : 0;
              const baseCount =
                (hasDimensionalInputs ? 1 : 0) +
                visibleGroupsList.length -
                combinedCollapsedCount;
              const hasPersonalization = Boolean(
                personalizationTemplate && personalizationTemplate.isActive
              );
              const personalizationStepNum = baseCount + 1;
              const quantityStepNum = baseCount + (hasPersonalization ? 1 : 0) + 1;
              const deliveryStepNum = quantityStepNum + 1;

              return (
                <>
                  {hasPersonalization && personalizationTemplate && (
                    <div className="space-y-2.5">
                      <label className="text-[13px] font-bold text-slate-900 flex items-center gap-1.5">
                        <span>{personalizationStepNum}. Personalization</span>
                      </label>

                      {/* 1. Shared Event Details (PER_ORDER) */}
                      {personalizationTemplate.fields.filter((f) => f.scope === 'PER_ORDER').length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 bg-white rounded-xl border border-slate-200">
                          {personalizationTemplate.fields
                            .filter((f) => f.scope === 'PER_ORDER')
                            .map((field) => {
                              const err = personalizationErrors[field.code];
                              return (
                                <div key={field.code} className="space-y-1">
                                  <label className="text-[13px] font-semibold text-slate-800 flex items-center gap-1">
                                    <span>{field.name}</span>
                                    {field.isRequired && <span className="text-rose-500 font-bold">*</span>}
                                  </label>

                                  {field.inputType === 'SELECT' && field.options && field.options.length > 0 ? (
                                    <select
                                      value={personalizationSharedValues[field.code] || ''}
                                      onChange={(e) => {
                                        setPersonalizationSharedValues((prev) => ({
                                          ...prev,
                                          [field.code]: e.target.value,
                                        }));
                                        if (personalizationErrors[field.code]) {
                                          setPersonalizationErrors((prev) => {
                                            const cp = { ...prev };
                                            delete cp[field.code];
                                            return cp;
                                          });
                                        }
                                      }}
                                      className={`w-full h-10 px-3 text-[13px] bg-slate-50 border rounded-lg focus:outline-none focus:bg-white ${
                                        err ? 'border-rose-400 bg-rose-50' : 'border-slate-200'
                                      }`}
                                    >
                                      <option value="">Select {field.name}...</option>
                                      {field.options.map((opt) => (
                                        <option key={opt.value} value={opt.value}>
                                          {opt.label}
                                        </option>
                                      ))}
                                    </select>
                                  ) : field.inputType === 'TEXTAREA' ? (
                                    <textarea
                                      rows={2}
                                      placeholder={field.placeholder || ''}
                                      value={personalizationSharedValues[field.code] || ''}
                                      onChange={(e) => {
                                        setPersonalizationSharedValues((prev) => ({
                                          ...prev,
                                          [field.code]: e.target.value,
                                        }));
                                        if (personalizationErrors[field.code]) {
                                          setPersonalizationErrors((prev) => {
                                            const cp = { ...prev };
                                            delete cp[field.code];
                                            return cp;
                                          });
                                        }
                                      }}
                                      className={`w-full px-3 py-2 text-[13px] bg-slate-50 border rounded-lg focus:outline-none focus:bg-white ${
                                        err ? 'border-rose-400 bg-rose-50' : 'border-slate-200'
                                      }`}
                                    />
                                  ) : (
                                    <input
                                      type={field.inputType === 'DATE' ? 'date' : field.inputType === 'NUMBER' ? 'number' : 'text'}
                                      placeholder={field.placeholder || ''}
                                      value={personalizationSharedValues[field.code] || ''}
                                      onChange={(e) => {
                                        setPersonalizationSharedValues((prev) => ({
                                          ...prev,
                                          [field.code]: e.target.value,
                                        }));
                                        if (personalizationErrors[field.code]) {
                                          setPersonalizationErrors((prev) => {
                                            const cp = { ...prev };
                                            delete cp[field.code];
                                            return cp;
                                          });
                                        }
                                      }}
                                      className={`w-full h-10 px-3 text-[13px] bg-slate-50 border rounded-lg focus:outline-none focus:bg-white ${
                                        err ? 'border-rose-400 bg-rose-50' : 'border-slate-200'
                                      }`}
                                    />
                                  )}
                                  {err && <p className="text-[11px] text-rose-500 font-semibold">{err}</p>}
                                </div>
                              );
                            })}
                        </div>
                      )}

                      {/* 2. Itemized Recipient Details (PER_ITEM) */}
                      {personalizationTemplate.fields.filter((f) => f.scope === 'PER_ITEM').length > 0 && (
                        <div className="space-y-3 p-4 bg-white rounded-xl border border-slate-200">
                          <div className="flex items-center justify-between pb-1">
                            <span className="text-[13px] font-semibold text-slate-800">
                              Individual Names ({selectedQuantity} Units)
                            </span>

                            <button
                              type="button"
                              onClick={() => setIsBulkPasteModalOpen(true)}
                              className="text-[13px] font-semibold text-slate-700 hover:text-black flex items-center gap-1 cursor-pointer bg-slate-100 hover:bg-slate-200 px-2.5 py-1 rounded-md border border-slate-200 transition-colors"
                            >
                              <RiFileList3Line className="w-3.5 h-3.5" />
                              <span>Bulk Paste Names</span>
                            </button>
                          </div>

                          <div className="space-y-2">
                            {Array.from({ length: selectedQuantity })
                              .slice(0, showAllPersonalizationItems || selectedQuantity <= 5 ? selectedQuantity : 5)
                              .map((_, itemIdx) => {
                                const perItemFields = personalizationTemplate.fields.filter((f) => f.scope === 'PER_ITEM');
                                return (
                                  <div
                                    key={itemIdx}
                                    className="p-2.5 bg-slate-50/70 border border-slate-200 rounded-lg flex flex-col sm:flex-row sm:items-center gap-2"
                                  >
                                    <span className="text-[13px] font-mono font-bold text-slate-500 sm:w-14 flex-shrink-0">
                                      #{itemIdx + 1}
                                    </span>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 flex-1">
                                      {perItemFields.map((field) => {
                                        const errKey = `item_${itemIdx}_${field.code}`;
                                        const err = personalizationErrors[errKey];
                                        return (
                                          <div key={field.code} className="space-y-0.5">
                                            <input
                                              type="text"
                                              placeholder={`${field.name}${field.isRequired ? ' *' : ''}`}
                                              value={personalizationItemValues[itemIdx]?.[field.code] || ''}
                                              onChange={(e) => {
                                                const val = e.target.value;
                                                setPersonalizationItemValues((prev) => {
                                                  const next = [...prev];
                                                  if (!next[itemIdx]) next[itemIdx] = {};
                                                  next[itemIdx][field.code] = val;
                                                  return next;
                                                });
                                                if (personalizationErrors[errKey]) {
                                                  setPersonalizationErrors((prev) => {
                                                    const cp = { ...prev };
                                                    delete cp[errKey];
                                                    return cp;
                                                  });
                                                }
                                              }}
                                              className={`w-full h-9 px-2.5 text-[13px] bg-white border rounded-md focus:outline-none focus:border-slate-900 ${
                                                err ? 'border-rose-400 bg-rose-50' : 'border-slate-300'
                                              }`}
                                            />
                                            {err && <p className="text-[11px] text-rose-500 font-medium">{err}</p>}
                                          </div>
                                        );
                                      })}
                                    </div>
                                  </div>
                                );
                              })}

                            {selectedQuantity > 5 && (
                              <button
                                type="button"
                                onClick={() => setShowAllPersonalizationItems(!showAllPersonalizationItems)}
                                className="w-full py-2 text-[13px] font-semibold text-slate-700 hover:text-black border border-slate-200 rounded-lg bg-slate-50 hover:bg-slate-100 transition-colors cursor-pointer"
                              >
                                {showAllPersonalizationItems
                                  ? 'Collapse to 5 items'
                                  : `View & edit all ${selectedQuantity} items`}
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* ====================================================== */}
                  {/* QUANTITY & PRICING                                     */}
                  {/* ====================================================== */}
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-[13px] font-bold text-slate-900 flex items-center gap-1.5">
                        <span>{quantityStepNum}. Quantity</span>
                      </label>

                      <button
                        type="button"
                        onClick={() => {
                          setSelectedQuantity(quantityTiers[0]?.quantity || minQty);
                        }}
                        className="text-[13px] text-slate-500 hover:text-black hover:underline cursor-pointer"
                      >
                        Reset Quantity
                      </button>
                    </div>

                    {isSingleQuantityMode ? (
                      <div className="space-y-1.5">
                        <div className="inline-flex items-center gap-2.5">
                          <div className="inline-flex items-center border border-slate-300 rounded-lg overflow-hidden bg-white shadow-2xs">
                            <button
                              type="button"
                              aria-label="Decrease quantity"
                              disabled={selectedQuantity <= minQty}
                              onClick={() => {
                                const step = quantityStep > 0 ? quantityStep : 1;
                                const next = Math.max(minQty, selectedQuantity - step);
                                setSingleQtyInput(null);
                                setSelectedQuantity(next);
                              }}
                              className="w-10 h-10 flex items-center justify-center text-base font-bold text-slate-800 hover:bg-[#FFF9E0] active:bg-[#F4C41C]/30 disabled:opacity-40 disabled:hover:bg-white disabled:cursor-not-allowed transition-colors cursor-pointer border-r border-slate-200"
                            >
                              −
                            </button>
                            <input
                              type="text"
                              inputMode="numeric"
                              aria-label="Quantity"
                              value={singleQtyInput ?? String(selectedQuantity)}
                              onFocus={() => setSingleQtyInput(String(selectedQuantity))}
                              onChange={(e) => {
                                const raw = e.target.value.replace(/[^0-9]/g, '');
                                setSingleQtyInput(raw);
                                if (raw !== '') {
                                  const num = parseInt(raw, 10);
                                  if (num >= minQty && num <= maxQty) {
                                    setSelectedQuantity(num);
                                  }
                                }
                              }}
                              onBlur={() => {
                                if (singleQtyInput === null) return;
                                const num = parseInt(singleQtyInput, 10);
                                if (!Number.isFinite(num) || num < minQty) {
                                  setSelectedQuantity(minQty);
                                } else if (num > maxQty) {
                                  setSelectedQuantity(maxQty);
                                } else {
                                  setSelectedQuantity(num);
                                }
                                setSingleQtyInput(null);
                              }}
                              className="w-16 h-10 text-center text-[13px] font-bold text-slate-900 focus:outline-none focus:bg-[#FFF9E0]/40 bg-white"
                            />
                            <button
                              type="button"
                              aria-label="Increase quantity"
                              disabled={selectedQuantity >= maxQty}
                              onClick={() => {
                                const step = quantityStep > 0 ? quantityStep : 1;
                                const next = Math.min(maxQty, selectedQuantity + step);
                                setSingleQtyInput(null);
                                setSelectedQuantity(next);
                              }}
                              className="w-10 h-10 flex items-center justify-center text-base font-bold text-slate-800 hover:bg-[#FFF9E0] active:bg-[#F4C41C]/30 disabled:opacity-40 disabled:hover:bg-white disabled:cursor-not-allowed transition-colors cursor-pointer border-l border-slate-200"
                            >
                              +
                            </button>
                          </div>
                          <span className="text-[13px] font-semibold text-slate-700">pcs</span>
                        </div>
                        {singleQtyInput !== null &&
                          (singleQtyInput === '' ||
                            parseInt(singleQtyInput, 10) < minQty ||
                            parseInt(singleQtyInput, 10) > maxQty) && (
                            <p className="text-xs text-rose-600 font-medium">
                              Please enter a quantity between {minQty} and {maxQty} pcs.
                            </p>
                          )}
                      </div>
                    ) : (
                      <QuantityTierDropdown
                        tiers={quantityTierDropdownOptions}
                        selectedQuantity={selectedQuantity}
                        onSelectQuantity={setSelectedQuantity}
                        minQty={minQty}
                        maxQty={maxQty}
                        isSingleMode={isSingleQuantityMode}
                        validationError={quantityValidationError}
                        isExceedingMax={isExceedingSingleMax}
                        onContactSales={handleContactSalesWhatsapp}
                        excludesGst={true}
                      />
                    )}
                  </div>

                  {/* Validation Error Banner */}
                  {Object.keys(personalizationErrors).length > 0 && (
                    <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-2 text-[13px] text-rose-800 font-semibold">
                      <RiErrorWarningLine className="w-4 h-4 text-rose-600 flex-shrink-0" />
                      <span>Please complete the required personalization fields highlighted above.</span>
                    </div>
                  )}

                  {/* Delivery */}
                  <div ref={priceSectionRef} className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-[13px] font-bold text-slate-900 flex items-center gap-1.5">
                        <span>{deliveryStepNum}. Delivery</span>
                      </label>
                      {shippingQuote?.estimatedDeliveryDays && (
                        <span className="text-[13px] text-slate-500">
                          ETA: {shippingQuote.estimatedDeliveryDays}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="relative flex-1">
                        <input
                          type="text"
                          maxLength={6}
                          placeholder="Enter 6-digit PIN code..."
                          value={deliveryPincode}
                          onChange={(e) => setDeliveryPincode(e.target.value.replace(/\D/g, ''))}
                          className="w-full h-10 px-3 font-mono text-[13px] border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-500"
                        />
                      </div>
                      <button
                        type="button"
                        disabled={deliveryPincode.length !== 6 || isCalculatingPrice}
                        className="h-10 px-4 bg-slate-900 hover:bg-slate-800 text-white text-[13px] font-bold rounded-xl transition disabled:opacity-40 cursor-pointer"
                      >
                        Check
                      </button>
                    </div>

                    {shippingQuote && deliveryPincode.length === 6 ? (
                      <div className="text-[13px] text-slate-600 flex items-center justify-between">
                        <span className="text-emerald-700 font-semibold flex items-center gap-1">
                          <RiCheckboxCircleLine className="w-3.5 h-3.5 text-emerald-600" />
                          Serviceable ({shippingQuote.zoneCode} Zone)
                        </span>
                        <span className="font-mono font-bold text-slate-900">
                          {Number(shippingQuote.finalShippingAmount) > 0
                            ? formatCurrency(shippingQuote.finalShippingAmount)
                            : shippingQuote.isFreeShippingApplied || Number(shippingQuote.finalShippingAmount) === 0
                            ? 'FREE'
                            : 'Pending'}
                        </span>
                      </div>
                    ) : (
                      <div className="text-[13px] text-slate-400 flex items-center justify-between">
                        <span>PIN Code required for accurate shipping</span>
                        <span className="font-semibold text-amber-600">TBD</span>
                      </div>
                    )}
                  </div>
                </>
              );
            })()}

            {/* ====================================================== */}
            {/* AUTHORITATIVE PRICING SUMMARY CARD (STAGE 5 DRIVEN)    */}
            {/* ====================================================== */}
            <div className="p-4 bg-white border border-slate-200 rounded-2xl shadow-sm space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Price Summary
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 font-mono">
                    {selectedQuantity} units @ {formatCurrency(serverUnitPrice)}/unit
                  </div>
                </div>

                <div className="text-right">
                  <div className="text-2xl font-bold font-mono text-slate-900">
                    {formatCurrency(effectiveSubtotal)}
                  </div>
                  <div className="text-[10px] text-slate-400 font-mono">
                    Subtotal (Excl. Tax)
                  </div>
                </div>
              </div>

              {/* Price Details Bar */}
              <div className="pt-3 border-t border-slate-100 space-y-1.5 text-xs text-slate-600">
                <div className="flex items-center justify-between">
                  <span>Product Price</span>
                  <span className="font-semibold">{formatCurrency(basePrintSubtotal)}</span>
                </div>
                {activeDesignFee > 0 && (
                  <div className="flex items-center justify-between">
                    <span>Design Fee</span>
                    <span className="font-semibold">+{formatCurrency(activeDesignFee)}</span>
                  </div>
                )}
                {rawArtworkPrice > 0 && (
                  <div className="flex items-center justify-between">
                    <span>Artwork Fee</span>
                    <span className="font-semibold">+{formatCurrency(rawArtworkPrice)}</span>
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <span>Delivery</span>
                  <span className="font-semibold">
                    {deliveryPincode.length === 6 && shippingQuote && shippingQuote.status !== 'PENDING' ? (
                      effectiveShippingFee > 0 ? (
                        `+${formatCurrency(effectiveShippingFee)}`
                      ) : shippingQuote.isFreeShippingApplied || Number(shippingQuote.finalShippingAmount) === 0 ? (
                        'FREE'
                      ) : (
                        'TBD'
                      )
                    ) : (
                      'TBD'
                    )}
                  </span>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-slate-100 font-bold text-slate-900">
                  <span>Total (incl. GST)</span>
                  <span className="text-sm font-mono">{formatCurrency(effectiveGrandTotal)}</span>
                </div>
              </div>
            </div>

            {/* ====================================================== */}
            {/* PRIMARY & SECONDARY CTA BUTTONS (Desktop - Below Spec)  */}
            {/* ====================================================== */}
            <div className="hidden lg:block space-y-2.5 pt-4">
              {!isVariantAllocationValid && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-900 flex items-start gap-2 shadow-2xs">
                  <RiErrorWarningLine className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <p className="font-bold text-red-800">Variant Quantity Allocation Incomplete</p>
                    <p className="text-[11px] text-red-700 leading-tight">
                      {totalVariantAllocated < selectedQuantity
                        ? `Please allocate ${remainingVariantQty} more units across variants to reach your order quantity of ${selectedQuantity} (Current: ${totalVariantAllocated}).`
                        : `Total allocated (${totalVariantAllocated}) exceeds order quantity of ${selectedQuantity} by ${totalVariantAllocated - selectedQuantity}. Please reduce variant quantities.`}
                    </p>
                  </div>
                </div>
              )}

              {rulesEvaluation.invalidCombinations && rulesEvaluation.invalidCombinations.length > 0 && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-900 flex items-start gap-2 shadow-2xs">
                  <RiErrorWarningLine className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <p className="font-bold text-red-800">Configuration Rule Conflict</p>
                    <p className="text-[11px] text-red-700 leading-tight">
                      {rulesEvaluation.invalidCombinations[0].message}
                    </p>
                  </div>
                </div>
              )}

              {/* Production Time Badge (Left-aligned above Add to Cart) */}
              {Number(product.productionDays) > 0 && (
                <div className="flex justify-start">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#FFF9E0] border border-[#F4C41C]/40 text-xs text-slate-700">
                    <RiTimeLine className="w-3.5 h-3.5 text-slate-700 shrink-0" />
                    <span>
                      Production time:{' '}
                      <strong className="font-semibold text-slate-900">
                        {product.productionDays} working {Number(product.productionDays) === 1 ? 'day' : 'days'}
                      </strong>
                    </span>
                  </div>
                </div>
              )}

              <div className="w-full">
                <button
                  type="button"
                  onClick={handleAddToCart}
                  disabled={
                    isCalculatingPrice ||
                    !isVariantAllocationValid ||
                    rulesEvaluation.invalidCombinations.length > 0 ||
                    isExceedingSingleMax ||
                    Boolean(quantityValidationError)
                  }
                  className={`w-full h-[48px] font-semibold text-sm rounded-[8px] flex items-center justify-center gap-2 transition-colors ${
                    (!isVariantAllocationValid ||
                      rulesEvaluation.invalidCombinations.length > 0 ||
                      isExceedingSingleMax ||
                      Boolean(quantityValidationError))
                      ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                      : 'bg-[#F4C41C] hover:bg-[#E0B212] text-black cursor-pointer'
                  }`}
                >
                  <span className="truncate">
                    {rulesEvaluation.invalidCombinations.length > 0
                      ? 'Rule Conflict'
                      : !isVariantAllocationValid
                      ? `Allocate (${totalVariantAllocated}/${selectedQuantity})`
                      : isEditCartMode
                      ? 'Update Cart'
                      : 'Add to cart'}
                  </span>
                  <RiShoppingBag3Line className="w-4 h-4 shrink-0" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ======================================================== */}
      {/* PRODUCT SPECIFICATION TABS, SIMILAR & RECOMMENDED ITEMS  */}
      {/* ======================================================== */}
      <ProductDetailsAndRelated product={product} />

      {/* ======================================================== */}
      {/* CART SIDE DRAWER                                         */}
      {/* ======================================================== */}
      <CartDrawer
        isOpen={isCartDrawerOpen}
        onClose={() => setIsCartDrawerOpen(false)}
        activeItem={activeCartItem}
        onUpdateItem={(updated) => {
          setActiveCartItem(updated);
        }}
        onProceedToCheckout={(finalItem?: CartDrawerItem) => {
          const itemToPersist = finalItem || activeCartItem;
          if (itemToPersist) {
            setActiveCartItem(itemToPersist);
            sessionStorage.setItem('pb2_active_cart', JSON.stringify(itemToPersist));
          }
          if (user) {
            router.push('/checkout');
          } else {
            setIsAuthModalOpen(true);
          }
        }}
      />

      {/* Checkout Authentication Gate Modal */}
      <CustomerAuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        onSuccess={() => {
          setIsAuthModalOpen(false);
          setIsCartDrawerOpen(false);
          router.push('/checkout');
        }}
        zIndex="z-[200]"
      />

      {/* Bulk Paste Modal for Per-Item Personalization */}
      {isBulkPasteModalOpen && (
        <div className="fixed inset-0 z-[200] bg-black/60 backdrop-blur-2xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full p-6 space-y-4 shadow-2xl animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <RiFileList3Line className="w-5 h-5 text-purple-600" />
                <h3 className="text-sm font-bold text-slate-900">
                  Bulk Paste Recipient Details
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsBulkPasteModalOpen(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <RiCloseLine className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2">
              <p className="text-xs text-slate-600">
                Paste one line per item (up to {selectedQuantity} items). If multiple fields, separate by comma or tab from Excel/Sheets.
              </p>
              <textarea
                rows={8}
                value={bulkPasteText}
                onChange={(e) => setBulkPasteText(e.target.value)}
                placeholder="Rahul Verma&#10;Priya Sharma&#10;Amit Patel"
                className="w-full px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:bg-white focus:border-purple-600"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsBulkPasteModalOpen(false)}
                className="px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleApplyBulkPaste}
                disabled={!bulkPasteText.trim()}
                className="px-4 py-2 bg-purple-700 hover:bg-purple-800 disabled:opacity-50 text-white text-xs font-bold rounded-lg transition-colors"
              >
                Apply Names ({bulkPasteText.split('\n').filter((l) => l.trim()).length} parsed)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3D / High-Res Preview Modal */}
      {isPreviewModalOpen && (
        <div className="fixed inset-0 z-[200] bg-black/60 backdrop-blur-2xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full p-6 space-y-4 shadow-2xl animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <RiBox3Line className="w-5 h-5 text-amber-500" />
                <h3 className="text-sm font-bold text-slate-900">
                  Technical Preview: {product.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsPreviewModalOpen(false)}
                className="text-slate-400 hover:text-slate-700"
              >
                <RiCloseLine className="w-5 h-5" />
              </button>
            </div>

            <div className="aspect-square bg-gradient-to-b from-slate-100 to-slate-200 rounded-xl flex flex-col items-center justify-center p-6 text-center space-y-3 relative overflow-hidden">
              <img
                src={galleryImages[0]?.url}
                alt="Product Preview"
                className="w-56 h-56 object-contain drop-shadow-2xl transition-transform hover:scale-105"
              />
              <div className="space-y-1">
                <p className="text-xs font-mono font-bold text-slate-800">
                  SKU: {product.sku} • {product.category?.name || 'Commercial Quality'}
                </p>
                <p className="text-[11px] text-slate-500">
                  Premium Quality Guaranteed • Fast Delivery
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsPreviewModalOpen(false)}
              className="w-full h-10 bg-slate-900 hover:bg-black text-white text-xs font-bold rounded-lg transition-colors"
            >
              Close Preview
            </button>
          </div>
        </div>
      )}

      {/* Standalone Hire a Designer Enquiry Modal */}
      <HireDesignerModal
        isOpen={isDesignerModalOpen}
        onClose={() => setIsDesignerModalOpen(false)}
      />

      {/* ======================================================== */}
      {/* MOBILE STICKY BOTTOM ACTION BAR (Appears at Price Sec)    */}
      {/* ======================================================== */}
      <div
        className={`lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200/90 shadow-[0_-4px_20px_rgba(0,0,0,0.12)] px-4 py-2.5 transition-all duration-300 ease-in-out ${
          showMobileStickyBar
            ? 'translate-y-0 opacity-100 pointer-events-auto'
            : 'translate-y-full opacity-0 pointer-events-none'
        }`}
        style={{ paddingBottom: 'max(0.625rem, env(safe-area-inset-bottom, 0.625rem))' }}
      >
        <div className="flex items-center justify-between gap-3 max-w-lg mx-auto">
          {/* Left: Total Amount & Units */}
          <div className="min-w-0">
            <div className="flex items-baseline gap-1.5">
              <span className="text-[10px] text-slate-500 uppercase tracking-wider font-mono font-semibold">
                Total:
              </span>
              <span className="text-lg sm:text-xl font-black font-mono text-slate-950 truncate">
                {formatCurrency(effectiveGrandTotal)}
              </span>
            </div>
            <div className="text-[10px] text-slate-500 font-mono truncate">
              {selectedQuantity} units • ₹{serverUnitPrice.toFixed(2)}/unit
            </div>
          </div>

          {/* Right: Inline Add to Cart Button */}
          <button
            type="button"
            onClick={handleAddToCart}
            disabled={isCalculatingPrice || !isVariantAllocationValid || rulesEvaluation.invalidCombinations.length > 0}
            className={`h-11 px-5 sm:px-6 font-bold text-xs sm:text-sm rounded-xl border border-black/10 shadow-xs flex items-center justify-center gap-1.5 shrink-0 transition-transform active:scale-95 ${
              (!isVariantAllocationValid || rulesEvaluation.invalidCombinations.length > 0)
                ? 'bg-slate-200 text-slate-400 cursor-not-allowed'
                : 'bg-[#F4C41C] hover:bg-[#E0B212] text-black cursor-pointer'
            }`}
          >
            <RiShoppingCart2Line className="w-4 h-4 shrink-0" />
            <span>
              {rulesEvaluation.invalidCombinations.length > 0
                ? 'Conflict'
                : !isVariantAllocationValid
                ? 'Allocate'
                : isEditCartMode
                ? 'Update Cart'
                : 'Add to Cart'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
