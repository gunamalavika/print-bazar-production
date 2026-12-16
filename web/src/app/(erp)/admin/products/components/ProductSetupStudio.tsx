'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import {
  RiSaveLine,
  RiSparklingFill,
  RiCloseLine,
  RiArrowLeftLine,
  RiCheckLine,
  RiErrorWarningLine,
} from 'react-icons/ri';
import {
  api,
  DynamicProduct,
  ProductCategoryItem,
  ProductOptionGroup,
  ProductConfigurationRule,
  ProductImageItem,
  ProductOptionRequirement,
  ProductAdditionalPricingTier,
  NavMainMenuConfig,
  ProductNavAssignmentDto,
  ProductHowToOrderConfig,
} from '@/lib/api';
import { StudioTabBasics } from './studio/StudioTabBasics';
import { StudioTabOptions } from './studio/StudioTabOptions';
import { StudioTabArtworkConditions } from './studio/StudioTabArtworkConditions';
import { StudioTabRules } from './studio/StudioTabRules';
import { StudioTabPricing, MatrixRowItem } from './studio/StudioTabPricing';
import { StudioTabHowToOrder } from './studio/StudioTabHowToOrder';
import { StudioTabNavigation } from './studio/StudioTabNavigation';
import { StudioTabReview, StudioTab } from './studio/StudioTabReview';
import { generateProductSku, getNextAvailableProductSku } from '@/lib/utils';

export interface ProductSetupStudioProps {
  initialProduct?: DynamicProduct | null;
  categories: ProductCategoryItem[];
  existingProducts?: DynamicProduct[];
  isNew?: boolean;
  onSaved?: (product: DynamicProduct) => void;
  onCancel?: () => void;
}

export function ProductSetupStudio({
  initialProduct,
  categories,
  existingProducts,
  isNew = false,
  onSaved,
  onCancel,
}: ProductSetupStudioProps) {
  const router = useRouter();

  // Active Tab
  const [activeTab, setActiveTab] = useState<StudioTab>('BASICS');

  // Dirty State Tracker (Unsaved Changes)
  const [isDirty, setIsDirty] = useState(false);
  const markDirty = useCallback(() => setIsDirty(true), []);

  // Saving State & Alerts
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  // 1. BASICS
  const [productId, setProductId] = useState<string>(initialProduct?.id || '');
  const [name, setName] = useState(initialProduct?.name || '');
  const [slug, setSlug] = useState(initialProduct?.slug || '');
  const [badgeId, setBadgeId] = useState<string | null>(
    (initialProduct as any)?.badgeId || (initialProduct as any)?.badge?.id || null
  );
  const [productBadges, setProductBadges] = useState<import('@/lib/api').ProductBadgeItem[]>([]);

  useEffect(() => {
    import('@/lib/api')
      .then((m) => m.adminListProductBadges())
      .then((list) => {
        setProductBadges(Array.isArray(list) ? list.filter((b) => b.isActive) : []);
      })
      .catch(() => {
        setProductBadges([]);
      });
  }, []);
  const [sku, setSku] = useState(
    initialProduct?.sku || (isNew ? getNextAvailableProductSku(existingProducts) : '')
  );

  // Auto-fetch verified unique SKU from database on mount for new products
  useEffect(() => {
    if (isNew && !initialProduct?.sku) {
      api.adminGetNextProductSku()
        .then((res) => {
          if (res?.sku) setSku(res.sku);
        })
        .catch(() => {
          // fallback already computed
        });
    }
  }, [isNew, initialProduct?.sku]);
  const [categoryId, setCategoryId] = useState(
    initialProduct?.categoryId || categories[0]?.id || ''
  );
  const [status, setStatus] = useState<'DRAFT' | 'PUBLISHED' | 'ARCHIVED'>(
    initialProduct?.status || 'DRAFT'
  );
  const [basePrice, setBasePrice] = useState<number | string>(initialProduct?.basePrice || 0);
  const [pricingModel, setPricingModel] = useState(initialProduct?.pricingModel || 'SINGLE_FIXED_QUANTITY');
  const [minQuantity, setMinQuantity] = useState<number>(initialProduct?.minQuantity || 100);
  const [quantityStep, setQuantityStep] = useState<number>(() => {
    if (initialProduct?.quantityStep !== undefined && initialProduct?.quantityStep !== null) {
      return Number(initialProduct.quantityStep);
    }
    return (initialProduct?.pricingModel || 'SINGLE_FIXED_QUANTITY') === 'BULK_RANGE' ? 0 : 100;
  });
  const [maxQuantity, setMaxQuantity] = useState<number>(initialProduct?.maxQuantity || 100000);
  const [productionDays, setProductionDays] = useState<number>(initialProduct?.productionDays || 2);
  const [description, setDescription] = useState(initialProduct?.description || '');
  const [designGuidelines, setDesignGuidelines] = useState(initialProduct?.designGuidelines || '');
  const [designGuidelinesPdfUrl, setDesignGuidelinesPdfUrl] = useState(
    initialProduct?.designGuidelinesPdfUrl || '',
  );
  const [designGuidelinesPdfName, setDesignGuidelinesPdfName] = useState(
    initialProduct?.designGuidelinesPdfName || '',
  );
  const [keyPoints, setKeyPoints] = useState<string[]>(initialProduct?.keyPoints || []);
  const [defaultSize, setDefaultSize] = useState(initialProduct?.defaultSize || '');
  const [isFeatured, setIsFeatured] = useState(initialProduct?.isFeatured || false);

  // Logistics & Enterprise Shipping Weights (Configured natively in Stage 5)
  const [unitWeightGrams, setUnitWeightGrams] = useState<number | string>(
    initialProduct?.unitWeightGrams ?? 2
  );
  const [packagingProfileId, setPackagingProfileId] = useState<string>(
    (initialProduct as any)?.packagingProfileId || ''
  );
  const [isShippable, setIsShippable] = useState<boolean>(
    (initialProduct as any)?.isShippable ?? true
  );
  const [bulkTierWeights, setBulkTierWeights] = useState<Array<{ minQty: number; maxQty?: number; unitWeightGrams: number }>>(
    (initialProduct as any)?.bulkTierWeights || []
  );
  const [shippingChargeType, setShippingChargeType] = useState(
    initialProduct?.shippingChargeType || 'DEFAULT'
  );
  const [courierCharge, setCourierCharge] = useState<number | string>(
    initialProduct?.courierCharge ?? 100
  );
  const [freeShippingThreshold, setFreeShippingThreshold] = useState<number | string>(
    initialProduct?.freeShippingThreshold ?? 1000
  );
  const [allowCod, setAllowCod] = useState(initialProduct?.allowCod ?? true);
  const [codSurcharge, setCodSurcharge] = useState<number | string>(
    initialProduct?.codSurcharge ?? 50
  );

  // Media
  const [images, setImages] = useState<ProductImageItem[]>(initialProduct?.images || []);

  // 2. OPTION GROUPS
  const [optionGroups, setOptionGroups] = useState<ProductOptionGroup[]>(
    initialProduct?.optionGroups && initialProduct.optionGroups.length > 0
      ? initialProduct.optionGroups
      : []
  );
  const [allowMultipleVariants, setAllowMultipleVariants] = useState<boolean>(
    initialProduct?.allowMultipleVariants ?? false
  );
  const [variantDimensions, setVariantDimensions] = useState<string[]>(
    initialProduct?.variantDimensions || []
  );

  // 3. CONDITIONAL RULES
  const [rules, setRules] = useState<ProductConfigurationRule[]>(
    initialProduct?.configurationRules || []
  );

  // 4. ARTWORK & DESIGN
  const [artworkRequirement, setArtworkRequirement] = useState<ProductOptionRequirement>(
    initialProduct?.artworkRequirement || 'OPTIONAL'
  );
  const [artworkFileFormats, setArtworkFileFormats] = useState<string[]>(
    initialProduct?.artworkFileFormats || ['PDF', 'AI', 'PSD', 'CDR', 'TIFF', 'PNG', 'JPG']
  );
  const [maxArtworkFileSizeMb, setMaxArtworkFileSizeMb] = useState<number>(
    initialProduct?.maxArtworkFileSizeMb || 50
  );
  const [minimumArtworkMegapixels, setMinimumArtworkMegapixels] = useState<number>(
    initialProduct?.minimumArtworkMegapixels || 1.5
  );
  const [designServiceRequirement, setDesignServiceRequirement] = useState<ProductOptionRequirement>(
    initialProduct?.designServiceRequirement || 'OPTIONAL'
  );
  const [designServiceFee, setDesignServiceFee] = useState<number | string>(
    initialProduct?.designServiceFee ?? (initialProduct?.designServicePrice || 150)
  );

  // 4b. PERSONALIZATION TEMPLATE (Keepsakes, Frames, Custom Gifts)
  const [personalizationTemplateId, setPersonalizationTemplateId] = useState<string | null>(
    initialProduct?.personalizationTemplateId || null
  );
  const [personalizationConfig, setPersonalizationConfig] = useState<any>(
    initialProduct?.personalizationConfig || null
  );

  // 5. NATIVE COMBINATION PRICING MATRIX
  const [matrixRows, setMatrixRows] = useState<MatrixRowItem[]>(() => {
    if (initialProduct?.pricingMatrices && initialProduct.pricingMatrices.length > 0) {
      return initialProduct.pricingMatrices.map((m: any) => ({
        id: m.id,
        minQty: m.minQty,
        maxQty: m.maxQty,
        unitPrice: m.unitPrice,
        attributeCombination: m.attributeCombination || {},
        isExcluded: Boolean(m.attributeCombination?.isExcluded || m.attributeCombination?.status === 'EXCLUDED'),
        status: m.attributeCombination?.isExcluded ? 'EXCLUDED' : 'ACTIVE',
        label: m.attributeCombination?.label,
        discountPercent: m.attributeCombination?.discountPercent,
      }));
    }
    return [];
  });

  // Load existing matrix if not populated
  useEffect(() => {
    if (productId && !isNew && matrixRows.length === 0) {
      api
        .adminGetPricingMatrix(productId)
        .then((rows) => {
          if (rows && rows.length > 0) {
            setMatrixRows(
              rows.map((m: any) => ({
                id: m.id,
                minQty: m.minQty,
                maxQty: m.maxQty,
                unitPrice: m.unitPrice,
                attributeCombination: m.attributeCombination || {},
                isExcluded: Boolean(
                  m.attributeCombination?.isExcluded || m.attributeCombination?.status === 'EXCLUDED'
                ),
                status: m.attributeCombination?.isExcluded ? 'EXCLUDED' : 'ACTIVE',
                label: m.attributeCombination?.label,
                discountPercent: m.attributeCombination?.discountPercent,
              }))
            );
          }
        })
        .catch(() => {});
    }
  }, [productId, isNew, matrixRows.length]);

  // 6. DYNAMIC GROUP-BASED ADDITIONAL PRICING
  const [additionalPricingRows, setAdditionalPricingRows] = useState<ProductAdditionalPricingTier[]>(
    initialProduct?.additionalPricings || []
  );

  // 7. HOW TO ORDER TAB CONFIGURATION
  const [howToOrderConfig, setHowToOrderConfig] = useState<ProductHowToOrderConfig>(() => ({
    enabled: initialProduct?.howToOrderConfig?.enabled ?? true,
    videoPlatform: initialProduct?.howToOrderConfig?.videoPlatform || 'YOUTUBE',
    videoUrl: initialProduct?.howToOrderConfig?.videoUrl || '',
    thumbnailUrl: initialProduct?.howToOrderConfig?.thumbnailUrl || null,
    heading: initialProduct?.howToOrderConfig?.heading || '',
    description: initialProduct?.howToOrderConfig?.description || '',
    ctaEnabled: initialProduct?.howToOrderConfig?.ctaEnabled ?? true,
    ctaText: initialProduct?.howToOrderConfig?.ctaText || '',
    ctaUrl: initialProduct?.howToOrderConfig?.ctaUrl || '',
    ctaIcon: initialProduct?.howToOrderConfig?.ctaIcon || 'NONE',
    ctaTarget: initialProduct?.howToOrderConfig?.ctaTarget || '_self',
  }));

  // 7. NAVIGATION & MEGA MENU ASSIGNMENT
  const [navMenus, setNavMenus] = useState<NavMainMenuConfig[]>([]);
  const [navEnabled, setNavEnabled] = useState<boolean>(true);
  const [navAssignments, setNavAssignments] = useState<ProductNavAssignmentDto[]>([]);

  useEffect(() => {
    api
      .adminGetNavigation()
      .then((res) => setNavMenus(res.menus || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (productId && !isNew) {
      api
        .adminGetProductNavigation(productId)
        .then((res) => {
          setNavEnabled(res.enabledInNavigation ?? true);
          setNavAssignments(res.assignments || []);
        })
        .catch(() => {});
    }
  }, [productId, isNew]);

  // Load existing additional pricing if not populated
  useEffect(() => {
    if (productId && !isNew && additionalPricingRows.length === 0) {
      api
        .adminGetAdditionalPricing(productId)
        .then((tiers) => {
          if (tiers && tiers.length > 0) {
            setAdditionalPricingRows(tiers);
          }
        })
        .catch(() => {});
    }
  }, [productId, isNew, additionalPricingRows.length]);

  // Unsaved changes browser warning
  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (isDirty) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  // Cancel Handler
  const handleCancelClick = () => {
    if (isDirty && !confirm('You have unsaved changes. Discard and exit Product Setup Studio?')) {
      return;
    }
    if (onCancel) {
      onCancel();
    } else {
      router.push('/admin/products');
    }
  };

  // Save Product Handler
  const handleSaveProduct = async (intendedStatus: 'DRAFT' | 'PUBLISHED' = 'DRAFT') => {
    if (!name.trim()) {
      setActiveTab('BASICS');
      setSaveError('Product title is required.');
      return;
    }
    let finalSku = sku.trim();
    if (!finalSku) {
      finalSku = getNextAvailableProductSku(existingProducts);
      setSku(finalSku);
    }
    if (!slug.trim()) {
      setActiveTab('BASICS');
      setSaveError('Product URL slug is required.');
      return;
    }

    setIsSaving(true);
    setSaveError(null);
    setSaveSuccess(null);

    const payload = {
      name: name.trim(),
      slug: slug.trim(),
      sku: finalSku,
      categoryId,
      badgeId: badgeId || null,
      status: intendedStatus,
      basePrice: Number(basePrice) || 0,
      pricingModel,
      minQuantity: Number(minQuantity) || 1,
      quantityStep: typeof quantityStep === 'number' ? quantityStep : (Number(quantityStep) >= 0 ? Number(quantityStep) : (pricingModel === 'BULK_RANGE' ? 0 : 100)),
      maxQuantity: Number(maxQuantity) || 100000,
      productionDays: Number(productionDays) || 2,
      description: description.trim(),
      designGuidelines: designGuidelines.trim() || undefined,
      designGuidelinesPdfUrl: designGuidelinesPdfUrl.trim() || null,
      designGuidelinesPdfName: designGuidelinesPdfName.trim() || null,
      keyPoints: keyPoints.map((kp) => kp.trim()).filter(Boolean),
      defaultSize: defaultSize.trim() || undefined,
      isFeatured,

      // Logistics
      shippingChargeType,
      courierCharge: Number(courierCharge) || 0,
      freeShippingThreshold: Number(freeShippingThreshold) || 1000,
      allowCod,
      codSurcharge: Number(codSurcharge) || 50,

      // Media
      images: images.map((img, idx) => ({
        url: img.url,
        storageKey: img.storageKey,
        altText: img.altText || name,
        sortOrder: idx,
        isPrimary: img.isPrimary,
      })),

      // Variant Ordering
      allowMultipleVariants,
      variantDimensions,

      // Option Groups
      optionGroups: optionGroups.map((g, idx) => ({
        reusableGroupId: g.reusableGroupId || null,
        name: g.name.trim(),
        code: g.code.trim(),
        inputType: g.inputType || 'SELECT',
        selectionBehavior: g.selectionBehavior || 'SINGLE',
        description: g.description,
        isRequired: g.isRequired,
        isCustomerVisible: g.isCustomerVisible,
        enableAdditionalPricing: Boolean(g.enableAdditionalPricing),
        sortOrder: idx,
        isActive: g.isActive,
        options: g.options.map((opt, oIdx) => ({
          label: opt.label.trim(),
          value: opt.value.trim(),
          priceModifierType: opt.priceModifierType || 'FIXED',
          priceModifier: Number(opt.priceModifier) || 0,
          sortOrder: oIdx,
          isDefault: opt.isDefault,
          isActive: opt.isActive !== false,
          fileCount: opt.fileCount || 0,
          fileSlotLabels: opt.fileSlotLabels || [],
          minMegapixels: opt.minMegapixels,
          imageUrl: opt.imageUrl || null,
        })),
      })),

      // Rules
      configurationRules: rules.map((r) => ({
        name: r.name,
        conditionGroupCode: r.conditionGroupCode,
        conditionOperator: r.conditionOperator || 'IN',
        conditionOptionValue: r.conditionOptionValue,
        actionType: r.actionType,
        targetGroupCode: r.targetGroupCode || null,
        targetOptionValue: r.targetOptionValue || null,
        actionPayload: r.actionPayload || null,
        isActive: r.isActive,
      })),

      // Artwork
      artworkRequirement,
      artworkFileFormats,
      maxArtworkFileSizeMb,
      minimumArtworkMegapixels,
      designServiceRequirement,
      designServiceFee: Number(designServiceFee) || 0,

      // Enterprise Shipping Weight Configuration
      unitWeightGrams: Number(unitWeightGrams) || 0,
      packagingProfileId: packagingProfileId || null,
      isShippable,
      bulkTierWeights: bulkTierWeights || [],

      // Personalization Template
      personalizationTemplateId: personalizationTemplateId || null,
      personalizationConfig: personalizationConfig || null,
      howToOrderConfig,
    };

    try {
      let saved: DynamicProduct;
      if (isNew || !productId) {
        saved = await api.adminCreateProduct(payload);
        setProductId(saved.id);
      } else {
        saved = await api.adminUpdateProduct(productId, payload);
      }

      // Persist Combination Pricing Matrix if configured
      if (matrixRows.length > 0) {
        await api.adminSavePricingMatrix(saved.id, {
          rows: matrixRows.map((r) => ({
            minQty: Number(r.minQty) || 1,
            maxQty: Number(r.maxQty) || Number(r.minQty) || 1,
            unitPrice: Number(r.unitPrice) || 0,
            attributeCombination: r.attributeCombination,
            isExcluded: Boolean(r.isExcluded || r.status === 'EXCLUDED'),
            label: r.label,
            discountPercent: r.discountPercent,
          })),
        });
      }

      // Persist Group-Based Dynamic Additional Pricing
      if (additionalPricingRows.length > 0) {
        await api.adminSaveAdditionalPricing(saved.id, {
          tiers: additionalPricingRows.map((t) => ({
            groupCode: t.groupCode,
            optionValue: t.optionValue,
            minQty: Number(t.minQty) || 1,
            maxQty: Number(t.maxQty) || Number(t.minQty) || 1,
            unitPrice: Number(t.unitPrice) || 0,
            chargeBasis: t.chargeBasis || 'PER_UNIT',
            isExcluded: Boolean(t.isExcluded),
          })),
        });
      }

      // Persist Navigation & Mega Menu Assignment
      await api.adminSaveProductNavigation(saved.id, {
        enabledInNavigation: navEnabled,
        assignments: navAssignments,
      });
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('pb_navigation_updated'));
      }

      setStatus(intendedStatus);
      setIsDirty(false);
      setSaveSuccess(
        `Product "${saved.name}" successfully saved as ${intendedStatus} with native pricing matrix.`
      );

      if (onSaved) {
        onSaved(saved);
      }
    } catch (err: any) {
      setSaveError(err?.message || 'Failed to save product configuration.');
    } finally {
      setIsSaving(false);
    }
  };

  const TABS: { id: StudioTab; shortLabel: string; label: string; number: number }[] = [
    { id: 'BASICS', shortLabel: '1. Basics', label: '1. Basic Details', number: 1 },
    { id: 'OPTIONS', shortLabel: '2. Options', label: '2. Groups & Choices', number: 2 },
    { id: 'RULES', shortLabel: '3. Rules', label: '3. Option Dependencies & Rules', number: 3 },
    { id: 'ARTWORK', shortLabel: '4. Artwork', label: '4. Artwork Upload & Design Matrix', number: 4 },
    { id: 'PRICING', shortLabel: '5. Pricing', label: '5. Pricing Matrix', number: 5 },
    { id: 'HOW_TO_ORDER', shortLabel: '6. Product Content', label: '6. Product Content', number: 6 },
    { id: 'NAVIGATION', shortLabel: '7. Navigation', label: '7. Navigation & Mega Menu', number: 7 },
    { id: 'REVIEW', shortLabel: '8. Review', label: '8. Review & Publish', number: 8 },
  ];

  return (
    <div className="w-full space-y-4 sm:space-y-6">
      {/* Full-Width Header Bar */}
      <div className="bg-white border border-slate-200/90 rounded-xl sm:rounded-2xl p-3 sm:p-5 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
            <button
              type="button"
              onClick={handleCancelClick}
              className="p-1.5 -ml-1 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition shrink-0 cursor-pointer"
              title="Return to Catalogue"
            >
              <RiArrowLeftLine className="w-5 h-5" />
            </button>

            <h1 className="text-base sm:text-xl md:text-2xl font-bold text-slate-900 tracking-tight truncate max-w-[200px] xs:max-w-xs sm:max-w-none">
              {name ? name : isNew ? 'Create New Printing Product' : 'Product Setup Studio'}
            </h1>

            {sku && (
              <span className="text-[10px] sm:text-xs font-mono font-bold text-slate-700 bg-slate-100 border border-slate-200 px-1.5 sm:px-2 py-0.5 rounded shrink-0">
                {sku}
              </span>
            )}

            <span
              className={`text-[9px] sm:text-[10px] font-black uppercase px-2 py-0.5 rounded-full border shrink-0 ${
                status === 'PUBLISHED'
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                  : 'bg-amber-50 text-amber-900 border-amber-300'
              }`}
            >
              {status}
            </span>

            {isDirty && (
              <span className="text-[9px] sm:text-[10px] font-bold text-amber-700 bg-amber-100 border border-amber-300 px-2 py-0.5 rounded-full animate-pulse shrink-0">
                Unsaved
              </span>
            )}
          </div>
          <p className="text-[11px] sm:text-xs text-slate-500 mt-1 pl-7 sm:pl-8 line-clamp-1 sm:line-clamp-none">
            Commercial print specifications, modular option groups, compatibility logic, and native combination matrix pricing.
          </p>
        </div>

        {/* Global Save Actions */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar scroll-smooth touch-pan-x whitespace-nowrap w-full md:w-auto shrink-0 pt-2 md:pt-0 pb-0.5 border-t md:border-t-0 border-slate-100">
          <button
            type="button"
            onClick={handleCancelClick}
            className="px-3 sm:px-3.5 py-2 border border-slate-300 text-slate-700 rounded-lg text-xs font-semibold hover:bg-slate-50 transition shrink-0 whitespace-nowrap cursor-pointer"
          >
            Cancel
          </button>

          <button
            type="button"
            disabled={isSaving}
            onClick={() => handleSaveProduct('DRAFT')}
            className="flex-initial flex items-center justify-center gap-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs px-3 sm:px-4 py-2 rounded-lg border border-slate-300 shadow-2xs transition active:scale-95 disabled:opacity-50 shrink-0 whitespace-nowrap cursor-pointer"
          >
            <RiSaveLine className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-600 shrink-0" />
            <span>{isSaving ? 'Saving...' : 'Save Draft'}</span>
          </button>

          <button
            type="button"
            disabled={isSaving}
            onClick={() => handleSaveProduct('PUBLISHED')}
            className="flex-initial flex items-center justify-center gap-1.5 bg-[#F4C41C] hover:bg-[#E0B212] text-[#0F172A] font-bold text-xs px-3 sm:px-4 py-2 rounded-lg border border-[#E0B212]/40 shadow-xs transition active:scale-95 disabled:opacity-50 shrink-0 whitespace-nowrap cursor-pointer"
          >
            <RiSparklingFill className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-amber-700 shrink-0" />
            <span>Publish Product</span>
          </button>
        </div>
      </div>

      {/* Global Alerts */}
      {saveError && (
        <div className="p-3.5 bg-rose-50 border border-rose-300 text-rose-800 rounded-xl text-xs flex items-center justify-between gap-2 shadow-2xs">
          <div className="flex items-center gap-2">
            <RiErrorWarningLine className="w-4 h-4 shrink-0 text-rose-600" />
            <span>{saveError}</span>
          </div>
          <button type="button" onClick={() => setSaveError(null)} className="text-rose-500 hover:text-rose-800">
            <RiCloseLine className="w-4 h-4" />
          </button>
        </div>
      )}

      {saveSuccess && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-300 text-emerald-900 rounded-xl text-xs flex items-center justify-between gap-2 shadow-2xs">
          <div className="flex items-center gap-2">
            <RiCheckLine className="w-4 h-4 shrink-0 text-emerald-600" />
            <span>{saveSuccess}</span>
          </div>
          <button type="button" onClick={() => setSaveSuccess(null)} className="text-emerald-500 hover:text-emerald-800">
            <RiCloseLine className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Studio Stage Tab Bar */}
      <div className="bg-white border border-slate-200/90 rounded-xl p-1 sm:p-1.5 shadow-2xs flex items-center gap-1 overflow-x-auto no-scrollbar scroll-smooth touch-pan-x">
        {TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`shrink-0 py-2 sm:py-2.5 px-2.5 sm:px-3 rounded-lg text-xs font-bold transition-all text-center whitespace-nowrap cursor-pointer ${
                isActive
                  ? 'bg-amber-100 text-amber-950 border border-amber-300 shadow-2xs font-extrabold'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
              }`}
            >
              <span className="sm:hidden">{tab.shortLabel}</span>
              <span className="hidden sm:inline">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Active Stage Body */}
      <div className="w-full">
        {activeTab === 'BASICS' && (
          <StudioTabBasics
            name={name}
            setName={setName}
            slug={slug}
            setSlug={setSlug}
            sku={sku}
            setSku={setSku}
            categoryId={categoryId}
            setCategoryId={setCategoryId}
            categories={categories}
            existingProducts={existingProducts}
            status={status}
            setStatus={setStatus}
            basePrice={basePrice}
            setBasePrice={setBasePrice}
            pricingModel={pricingModel}
            setPricingModel={setPricingModel}
            minQuantity={minQuantity}
            setMinQuantity={setMinQuantity}
            quantityStep={quantityStep}
            setQuantityStep={setQuantityStep}
            maxQuantity={maxQuantity}
            setMaxQuantity={setMaxQuantity}
            matrixRows={matrixRows}
            setMatrixRows={setMatrixRows}
            productionDays={productionDays}
            setProductionDays={setProductionDays}
            description={description}
            setDescription={setDescription}
            designGuidelines={designGuidelines}
            setDesignGuidelines={setDesignGuidelines}
            keyPoints={keyPoints}
            setKeyPoints={setKeyPoints}
            defaultSize={defaultSize}
            setDefaultSize={setDefaultSize}
            isFeatured={isFeatured}
            setIsFeatured={setIsFeatured}
            shippingChargeType={shippingChargeType}
            setShippingChargeType={(v: any) => setShippingChargeType(v)}
            courierCharge={courierCharge}
            setCourierCharge={setCourierCharge}
            freeShippingThreshold={freeShippingThreshold}
            setFreeShippingThreshold={setFreeShippingThreshold}
            allowCod={allowCod}
            setAllowCod={setAllowCod}
            codSurcharge={codSurcharge}
            setCodSurcharge={setCodSurcharge}
            images={images}
            setImages={setImages}
            badgeId={badgeId}
            setBadgeId={setBadgeId}
            productBadges={productBadges}
            isNew={isNew}
            productId={productId}
            artworkRequirement={artworkRequirement}
            setArtworkRequirement={setArtworkRequirement}
            artworkFileFormats={artworkFileFormats}
            setArtworkFileFormats={setArtworkFileFormats}
            maxArtworkFileSizeMb={maxArtworkFileSizeMb}
            setMaxArtworkFileSizeMb={setMaxArtworkFileSizeMb}
            minimumArtworkMegapixels={minimumArtworkMegapixels}
            setMinimumArtworkMegapixels={setMinimumArtworkMegapixels}
            designServiceRequirement={designServiceRequirement}
            setDesignServiceRequirement={setDesignServiceRequirement}
            designServiceFee={designServiceFee}
            setDesignServiceFee={setDesignServiceFee}
            onNavigateToTab={setActiveTab}
            onChange={markDirty}
          />
        )}

        {activeTab === 'OPTIONS' && (
          <StudioTabOptions
            productId={productId}
            optionGroups={optionGroups}
            setOptionGroups={setOptionGroups}
            allowMultipleVariants={allowMultipleVariants}
            setAllowMultipleVariants={setAllowMultipleVariants}
            variantDimensions={variantDimensions}
            setVariantDimensions={setVariantDimensions}
            matrixRows={matrixRows}
            setMatrixRows={setMatrixRows}
            basePrice={basePrice}
            minQuantity={minQuantity}
            pricingModel={pricingModel}
            rules={rules}
            defaultSize={defaultSize}
            personalizationTemplateId={personalizationTemplateId}
            setPersonalizationTemplateId={(val) => {
              setPersonalizationTemplateId(val);
              markDirty();
            }}
            personalizationConfig={personalizationConfig}
            setPersonalizationConfig={(val) => {
              setPersonalizationConfig(val);
              markDirty();
            }}
            onChange={markDirty}
            onNavigateToTab={setActiveTab}
          />
        )}

        {activeTab === 'RULES' && (
          <StudioTabRules
            rules={rules}
            setRules={setRules}
            optionGroups={optionGroups}
            onNavigateToTab={setActiveTab}
            onChange={markDirty}
          />
        )}

        {activeTab === 'ARTWORK' && (
          <StudioTabArtworkConditions
            rules={rules}
            setRules={setRules}
            optionGroups={optionGroups}
            artworkRequirement={artworkRequirement}
            setArtworkRequirement={setArtworkRequirement}
            artworkFileFormats={artworkFileFormats}
            setArtworkFileFormats={setArtworkFileFormats}
            maxArtworkFileSizeMb={maxArtworkFileSizeMb}
            setMaxArtworkFileSizeMb={setMaxArtworkFileSizeMb}
            minimumArtworkMegapixels={minimumArtworkMegapixels}
            setMinimumArtworkMegapixels={setMinimumArtworkMegapixels}
            designServiceRequirement={designServiceRequirement}
            setDesignServiceRequirement={setDesignServiceRequirement}
            designServiceFee={designServiceFee}
            setDesignServiceFee={setDesignServiceFee}
            onNavigateToTab={setActiveTab}
            onChange={markDirty}
          />
        )}

        {activeTab === 'PRICING' && (
          <StudioTabPricing
            productId={productId}
            pricingModel={pricingModel}
            setPricingModel={setPricingModel}
            basePrice={basePrice}
            setBasePrice={setBasePrice}
            minQuantity={minQuantity}
            setMinQuantity={setMinQuantity}
            maxQuantity={maxQuantity}
            quantityStep={quantityStep}
            setQuantityStep={setQuantityStep}
            optionGroups={optionGroups}
            setOptionGroups={setOptionGroups}
            rules={rules}
            matrixRows={matrixRows}
            setMatrixRows={setMatrixRows}
            additionalPricingRows={additionalPricingRows}
            setAdditionalPricingRows={setAdditionalPricingRows}
            designServiceRequirement={designServiceRequirement}
            designServiceFee={designServiceFee}
            artworkRequirement={artworkRequirement}
            artworkFileFormats={artworkFileFormats}
            defaultSize={defaultSize}
            unitWeightGrams={unitWeightGrams}
            setUnitWeightGrams={setUnitWeightGrams}
            packagingProfileId={packagingProfileId}
            setPackagingProfileId={setPackagingProfileId}
            isShippable={isShippable}
            setIsShippable={setIsShippable}
            bulkTierWeights={bulkTierWeights}
            setBulkTierWeights={setBulkTierWeights}
            onNavigateToTab={setActiveTab}
            onChange={markDirty}
          />
        )}

        {activeTab === 'HOW_TO_ORDER' && (
          <StudioTabHowToOrder
            keyPoints={keyPoints}
            setKeyPoints={setKeyPoints}
            description={description}
            setDescription={setDescription}
            designGuidelines={designGuidelines}
            setDesignGuidelines={setDesignGuidelines}
            designGuidelinesPdfUrl={designGuidelinesPdfUrl}
            setDesignGuidelinesPdfUrl={setDesignGuidelinesPdfUrl}
            designGuidelinesPdfName={designGuidelinesPdfName}
            setDesignGuidelinesPdfName={setDesignGuidelinesPdfName}
            config={howToOrderConfig}
            setConfig={setHowToOrderConfig}
            onChange={markDirty}
          />
        )}

        {activeTab === 'NAVIGATION' && (
          <StudioTabNavigation
            productName={name}
            menus={navMenus}
            enabledInNavigation={navEnabled}
            setEnabledInNavigation={setNavEnabled}
            assignments={navAssignments}
            setAssignments={setNavAssignments}
            onChange={markDirty}
          />
        )}

        {activeTab === 'REVIEW' && (
          <StudioTabReview
            name={name}
            sku={sku}
            slug={slug}
            categoryId={categoryId}
            categories={categories}
            status={status}
            basePrice={basePrice}
            pricingModel={pricingModel}
            minQuantity={minQuantity}
            maxQuantity={maxQuantity}
            productionDays={productionDays}
            imagesCount={images.length}
            optionGroups={optionGroups}
            rules={rules}
            artworkRequirement={artworkRequirement}
            artworkFileFormats={artworkFileFormats}
            designServiceRequirement={designServiceRequirement}
            designServiceFee={designServiceFee}
            matrixRows={matrixRows}
            additionalPricingRows={additionalPricingRows}
            onNavigateToTab={setActiveTab}
            onSaveDraft={() => handleSaveProduct('DRAFT')}
            onPublish={() => handleSaveProduct('PUBLISHED')}
            isSaving={isSaving}
          />
        )}
      </div>
    </div>
  );
}
