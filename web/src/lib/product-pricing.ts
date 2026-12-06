import type { DynamicProduct } from './api';

export interface ProductCardPricingResult {
  sellingPrice: number;
  originalPrice?: number;
  discountPercent?: number;
  minQuantity: number;
  perUnitPrice: number;
}

/**
 * Resolves the starting total price, corresponding order quantity,
 * per-unit price, and optional discount from a DynamicProduct using
 * Print Bazar's existing basePrice + pricingMatrices rules.
 */
export function resolveProductCardPricing(product: DynamicProduct): ProductCardPricingResult {
  const minQtyFallback = Math.max(1, Number(product.minQuantity) || 1);
  const basePrice = Number(product.basePrice);
  const matrices = Array.isArray(product.pricingMatrices) ? product.pricingMatrices : [];

  const activeMatrices = matrices.filter((m) => {
    const c = (m.attributeCombination as any) || {};
    if (c.isExcluded || c.status === 'EXCLUDED') return false;
    return Number(m.unitPrice) > 0 || Number(c.totalPrice) > 0 || Number(c.price) > 0;
  });

  // Prefer base pricing matrix rows when basePrice is not explicitly set
  const baseMatrices = activeMatrices.filter((m) => {
    const c = (m.attributeCombination as any) || {};
    return (
      c.isBasePrice === true ||
      c.type === 'BASE' ||
      Object.keys(c).filter(
        (k) =>
          ![
            'label',
            'rangeLabel',
            'discountPercent',
            'isBasePrice',
            'type',
            'isExcluded',
            'status',
            'totalPrice',
            'price',
          ].includes(k),
      ).length === 0
    );
  });

  const candidateMatrices = (baseMatrices.length > 0 ? baseMatrices : activeMatrices).sort(
    (a, b) => Number(a.minQty) - Number(b.minQty),
  );

  let sellingPrice = Number.isFinite(basePrice) && basePrice > 0 ? basePrice : 0;
  let correspondingQty = minQtyFallback;
  let discountPercent: number | undefined;

  if (sellingPrice <= 0 && candidateMatrices.length > 0) {
    const first = candidateMatrices[0];
    const c = (first.attributeCombination as any) || {};
    const q = Math.max(1, Number(first.minQty) || minQtyFallback);
    const exactTotal = c.totalPrice ?? c.price;
    const uPrice = Number(first.unitPrice) || (exactTotal && q > 0 ? Number(exactTotal) / q : 0);
    const tPrice =
      exactTotal !== undefined && exactTotal !== null && Number(exactTotal) > 0
        ? Number(exactTotal)
        : Math.round(uPrice * q * 100) / 100;

    if (Number.isFinite(tPrice) && tPrice > 0) {
      sellingPrice = tPrice;
      correspondingQty = q;
      if (Number(c.discountPercent) > 0) {
        discountPercent = Math.round(Number(c.discountPercent));
      }
    }
  } else if (candidateMatrices.length > 0) {
    const firstCombo = (candidateMatrices[0].attributeCombination as any) || {};
    if (Number(firstCombo.discountPercent) > 0) {
      discountPercent = Math.round(Number(firstCombo.discountPercent));
    }
  }

  const rawCompare =
    Number((product as any).originalPrice) || Number((product as any).compareAtPrice) || 0;
  let originalPrice: number | undefined;
  if (Number.isFinite(rawCompare) && rawCompare > sellingPrice && sellingPrice > 0) {
    originalPrice = rawCompare;
    discountPercent = Math.round(((rawCompare - sellingPrice) / rawCompare) * 100);
  } else if (discountPercent && discountPercent > 0 && discountPercent < 100 && sellingPrice > 0) {
    originalPrice = Math.round((sellingPrice / (1 - discountPercent / 100)) * 100) / 100;
  }

  const safeQty = Math.max(1, correspondingQty);
  const perUnitPrice =
    sellingPrice > 0 && Number.isFinite(sellingPrice / safeQty)
      ? Math.round((sellingPrice / safeQty) * 100) / 100
      : 0;

  return {
    sellingPrice,
    originalPrice,
    discountPercent,
    minQuantity: safeQty,
    perUnitPrice,
  };
}
