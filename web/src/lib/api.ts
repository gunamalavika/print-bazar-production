export interface AuthenticatedUser {
  id: string;
  email: string;
  fullName: string;
  phone?: string | null;
  role:
    | 'CUSTOMER'
    | 'SALES_OFFICE'
    | 'DESIGNER_PREPRESS'
    | 'PRODUCTION_HEAD'
    | 'PRODUCTION_OPERATOR'
    | 'FINAL_QC_INSPECTOR'
    | 'PACKING_OPERATOR'
    | 'DISPATCH_LOGISTICS'
    | 'ACCOUNTS'
    | 'OPERATIONAL_MANAGER'
    | 'ADMIN_MANAGER';
  department?: string | null;
  customerId?: string | null;
  roles?: string[];
  permissions: string[];
}

export interface LoginResponse {
  user: AuthenticatedUser;
  accessToken: string;
}

export interface KanbanCardDto {
  id: string;
  jobNumber: string;
  orderId: string;
  orderNumber: string;
  customerName: string;
  customerCompany?: string;
  productName: string;
  quantity: number;
  specifications: {
    paperGsm?: string;
    finish?: string;
    printMode?: string;
    dimensions?: string;
    sides?: string;
    selectedOptions?: Array<{ label: string; value: string }>;
    customerNotes?: string;
    raw?: Record<string, unknown>;
  };
  machine?: {
    id: string;
    name: string;
    code: string;
    type: string;
  } | null;
  operator?: {
    id: string;
    fullName: string;
    role: string;
  } | null;
  status: string;
  orderStatus: string;
  currentStation: string;
  priority: 'LOW' | 'NORMAL' | 'HIGH' | 'URGENT';
  dueAt: string;
  startedAt?: string | null;
  completedAt?: string | null;
  slaStatus: 'ON_TIME' | 'DUE_SOON' | 'OVERDUE';
  slaBadgeText: string;
  timeInfo: {
    label: string;
    text: string;
  };
  allowedTransitions: string[];
  allowedActions: string[];
  holdReason?: string;
  isHeld: boolean;
  isRework?: boolean;
  reworkReason?: string;
  version: number;
  artwork?: {
    id: string;
    versionNumber?: number;
    storageKey: string;
    fileUrl: string;
    originalFileName: string;
    mimeType: string;
    fileSize: number;
    status: string;
    isApproved: boolean;
    proofUrl?: string | null;
  } | null;
  artworks?: Array<{
    id: string;
    versionNumber?: number;
    storageKey: string;
    fileUrl: string;
    originalFileName: string;
    mimeType: string;
    fileSize: number;
    status: string;
    isApproved: boolean;
    proofUrl?: string | null;
  }>;
}

export interface KanbanColumnDto {
  id: string;
  key: string;
  name: string;
  description?: string | null;
  type: 'SYSTEM' | 'CUSTOM' | 'HOLD' | 'ARCHIVED';
  sortOrder: number;
  color?: string | null;
  mappedStatus?: string | null;
  mappedStation?: string | null;
  cards: KanbanCardDto[];
  cardCount: number;
}

export interface ProductionBoardResponseDto {
  columns: KanbanColumnDto[];
  metrics: {
    activeJobs: number;
    printing: number;
    finishing: number;
    finalQc: number;
    packing: number;
    readyForDispatch: number;
    dispatched: number;
    onHold: number;
  };
  shiftInfo: {
    shiftName: string;
    liveStatus: string;
    activePressCount: number;
    operatorCount: number;
  };
  availableMachines: Array<{ id: string; name: string; code: string; type: string }>;
  availableOperators: Array<{ id: string; fullName: string; role: string; department?: string }>;
}

export interface ProductOption {
  id: string;
  groupId: string;
  label: string;
  value: string;
  priceModifierType: string;
  priceModifier: number | string;
  sortOrder: number;
  isDefault: boolean;
  isActive: boolean;
  fileCount?: number | null;
  fileSlotLabels?: string[];
  minMegapixels?: number | null;
  imageUrl?: string | null;
  includeImage?: boolean;
}

export interface ProductOptionGroup {
  id: string;
  productId: string;
  reusableGroupId?: string | null;
  name: string;
  code: string;
  inputType: string;
  selectionBehavior?: 'SINGLE' | 'MULTIPLE' | 'VARIANT_WISE' | string;
  description?: string | null;
  isRequired: boolean;
  isCustomerVisible: boolean;
  sortOrder: number;
  enableAdditionalPricing?: boolean;
  isActive: boolean;
  options: ProductOption[];
}

export interface ReusableOptionGroup {
  id: string;
  name: string;
  code: string;
  inputType:
    | 'SELECT'
    | 'RADIO'
    | 'CHECKBOX'
    | 'TOGGLE'
    | 'TEXT'
    | 'TEXTAREA'
    | 'NUMBER'
    | 'DATE'
    | 'EMAIL'
    | 'PHONE'
    | string;
  selectionBehavior?: 'SINGLE' | 'MULTIPLE' | 'VARIANT_WISE' | string;
  description?: string | null;
  defaultOptions?: Array<{
    label: string;
    value: string;
    priceModifier?: number;
    isDefault?: boolean;
    fileCount?: number;
    sortOrder?: number;
  }>;
  metadata?: any;
  sortOrder: number;
  enableAdditionalPricing?: boolean;
  isActive: boolean;
  mappedProductsCount?: number;
  mappedProducts?: Array<{ id: string; name: string; sku?: string }>;
  createdAt?: string;
  updatedAt?: string;
}

export interface ProductAdditionalPricingTier {
  id?: string;
  productId?: string;
  groupCode: string;
  optionValue: string;
  minQty: number;
  maxQty: number;
  unitPrice: number;
  chargeBasis?: 'PER_UNIT' | 'FIXED' | string;
  isExcluded?: boolean;
}

export interface ProductConfigurationRule {
  id: string;
  productId: string;
  name: string;
  conditionGroupCode: string;
  conditionOperator: string;
  conditionOptionValue: string;
  actionType: string;
  targetGroupCode?: string | null;
  targetOptionValue?: string | null;
  actionPayload?: any;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface ProductPricingSource {
  id: string;
  productId: string;
  sourceType: string;
  spreadsheetId?: string | null;
  worksheetName?: string | null;
  apiKey?: string | null;
  schemaVersion?: string;
  columnMapping?: Record<string, string> | null;
  lastSyncAt?: string | null;
  syncStatus: string;
  syncMessage?: string | null;
  syncRowCount: number;
  syncLogs?: ProductPricingSyncLog[];
}

export interface ProductPricingSyncLog {
  id: string;
  pricingSourceId: string;
  status: string;
  recordsParsed: number;
  recordsImported: number;
  errorMessage?: string | null;
  errorDetails?: any;
  triggeredBy?: string | null;
  createdAt: string;
}

export interface DynamicFieldOption {
  id: string;
  fieldId: string;
  label: string;
  value: string;
  priceModifierType: string;
  priceModifier: number | string;
  sortOrder: number;
  isDefault: boolean;
  isActive: boolean;
  imageUrl?: string | null;
  includeImage?: boolean;
  fileCount?: number | null;
  fileSlotLabels?: string[];
  minMegapixels?: number | null;
}

export interface DynamicField {
  id: string;
  productId: string;
  label: string;
  key: string;
  type:
    | 'TEXT'
    | 'TEXTAREA'
    | 'NUMBER'
    | 'EMAIL'
    | 'PHONE'
    | 'DATE'
    | 'TIME'
    | 'SELECT'
    | 'MULTI_SELECT'
    | 'RADIO'
    | 'CHECKBOX'
    | 'TOGGLE'
    | 'FILE'
    | 'IMAGE'
    | 'COLOR'
    | 'RANGE';
  description?: string;
  placeholder?: string;
  defaultValue?: string;
  isRequired: boolean;
  isCustomerVisible: boolean;
  isCustomerEditable: boolean;
  sortOrder: number;
  validationRules?: Record<string, any>;
  conditionalLogic?: {
    dependsOnFieldKey: string;
    operator: 'EQUALS' | 'NOT_EQUALS' | 'IN' | 'GREATER_THAN' | 'LESS_THAN';
    value: any;
  };
  options: DynamicFieldOption[];
}

export interface ProductImageItem {
  id: string;
  productId: string;
  url: string;
  storageKey?: string;
  altText?: string;
  caption?: string;
  sortOrder: number;
  isPrimary: boolean;
}

export interface CategoryBannerDto {
  id: string;
  categoryId: string;
  desktopImageUrl?: string | null;
  mobileImageUrl?: string | null;
  isEnabled: boolean;
  category?: { id: string; name: string; slug: string; isActive?: boolean };
  createdAt?: string;
  updatedAt?: string;
}

export interface ProductBannerDto {
  id: string;
  productId: string;
  desktopImageUrl?: string | null;
  mobileImageUrl?: string | null;
  isEnabled: boolean;
  product?: { id: string; name: string; slug: string; sku?: string; isActive?: boolean };
  createdAt?: string;
  updatedAt?: string;
}

export interface ProductCategoryItem {
  id: string;
  name: string;
  slug: string;
  description?: string;
  image?: string;
  sortOrder: number;
  isActive: boolean;
  parentId?: string | null;
  parent?: { id: string; name: string; slug: string } | null;
  children?: ProductCategoryItem[];
  banner?: CategoryBannerDto | null;
  _count?: { products: number; children?: number };
}

export type ProductOptionRequirement = 'REQUIRED' | 'OPTIONAL' | 'DISABLED';

export interface PricingRule {
  id: string;
  productId: string;
  minQty: number;
  maxQty: number;
  unitPrice: number;
  discountPercent?: number;
  label?: string;
  attributeCombination?: Record<string, any>;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreatePricingRuleDto {
  minQty: number;
  maxQty?: number | null;
  discountPercent?: number | null;
  unitPrice?: number | null;
  label?: string | null;
  attributeCombination?: Record<string, any> | null;
}

export interface ShippingGstSettings {
  id: string;
  baseShippingFee: number;
  gstRate: number;
  freeShippingThreshold: number;
  isFreeShippingEnabled: boolean;
  enableWeightCharges?: boolean;
  baseWeightKg?: number;
  weightRatePerKg?: number;
  enableQuantityCharges?: boolean;
  quantityStep?: number;
  quantitySurchargePerStep?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface ShippingZone {
  id: string;
  zoneName: string;
  pincodePrefix: string;
  shippingCharge: number;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface ShippingTaxCalculationResult {
  subtotal: number;
  shippingFee: number;
  baseShippingFee: number;
  locationCharge?: number;
  weightCharge?: number;
  quantityCharge?: number;
  totalWeightKg?: number;
  totalQuantity?: number;
  calculationBasis?: string;
  isFreeShippingApplied: boolean;
  freeShippingThreshold: number;
  isFreeShippingEnabled: boolean;
  matchedZone: {
    id: string;
    zoneName: string;
    pincodePrefix: string;
    shippingCharge: number;
  } | null;
  gstRatePercent: number;
  gstAmount: number;
  cgst: number;
  sgst: number;
  igst: number;
  deliveryMethod: string;
  grandTotal: number;
}

export interface DynamicProduct {
  id: string;
  categoryId: string;
  category?: ProductCategoryItem;
  name: string;
  slug: string;
  sku: string;
  description?: string;
  status: 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
  pricingModel: string;
  basePrice: number | string;
  minQuantity: number;
  quantityStep?: number | null;
  maxQuantity: number;
  productionDays: number;
  sortOrder: number;
  isFeatured: boolean;
  tags: string[];
  keyPoints?: string[];
  designGuidelines?: string | null;
  seoTitle?: string;
  seoDescription?: string;
  trackInventory: boolean;
  stockQuantity: number;
  lowStockAlert: number;
  defaultSize?: string | null;
  // Fulfillment & Courier Surcharges (Admin-Controlled alongside Product Configuration)
  shippingChargeType?: 'DEFAULT' | 'FIXED' | 'FREE' | 'QUANTITY_BASED' | 'WEIGHT_BASED';
  unitWeightGrams?: number | string | null;
  packagingProfileId?: string | null;
  packagingProfile?: any;
  isShippable?: boolean;
  bulkTierWeights?: Array<{ minQty: number; maxQty?: number; unitWeightGrams: number }>;
  courierCharge?: number | string | null;
  perAdditionalQtyRate?: number | string | null;
  freeShippingThreshold?: number | string | null;
  allowCod?: boolean;
  codSurcharge?: number | string | null;
  allowMultipleVariants?: boolean;
  variantDimensions?: string[];
  // Dynamic Product Flow Engine Configuration (Admin-Controlled)
  artworkRequirement?: ProductOptionRequirement;
  artworkPrice?: number | string | null;
  artworkQualityVerification?: boolean;
  minimumArtworkMegapixels?: number | null;
  referenceImageRequirement?: ProductOptionRequirement;
  designServiceRequirement?: ProductOptionRequirement;
  images: ProductImageItem[];
  banner?: ProductBannerDto | null;
  optionGroups: ProductOptionGroup[];
  configurationRules?: ProductConfigurationRule[];
  pricingSource?: ProductPricingSource | null;
  fields?: DynamicField[];
  pricingMatrices?: PricingRule[];
  additionalPricings?: ProductAdditionalPricingTier[];
  isStudioConfigured?: boolean;
  configVersion?: number;
  artworkFileFormats?: string[];
  maxArtworkFileSizeMb?: number;
  designServiceFee?: number | string | null;
  designServicePrice?: number | string | null;
  personalizationTemplateId?: string | null;
  personalizationTemplate?: PersonalizationTemplate | null;
  personalizationConfig?: any;
  howToOrderConfig?: ProductHowToOrderConfig | null;
  designGuidelinesPdfUrl?: string | null;
  designGuidelinesPdfName?: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export type HowToOrderCtaIcon = 'NONE' | 'WHATSAPP' | 'PHONE' | 'ARROW' | 'CHAT' | 'CART';

export interface ProductHowToOrderConfig {
  enabled: boolean;
  videoPlatform?: 'YOUTUBE' | 'INSTAGRAM';
  videoUrl?: string;
  embedUrl?: string | null;
  isVerticalVideo?: boolean;
  thumbnailUrl?: string | null;
  useAutoThumbnail?: boolean;
  heading?: string;
  description?: string;
  ctaEnabled?: boolean;
  ctaText?: string;
  ctaUrl?: string;
  ctaIcon?: HowToOrderCtaIcon;
  ctaTarget?: '_self' | '_blank';
}

export interface InventoryItemDto {
  id: string;
  name: string;
  sku: string;
  category: 'SUBSTRATE' | 'BOARD' | 'FABRIC' | 'VINYL' | 'INK_CONSUMABLE' | 'PACKAGING' | 'FINISHED_GOODS';
  unit: string;
  currentStock: number | string;
  reservedStock: number | string;
  minStockThreshold: number | string;
  costPerUnit: number | string;
  location?: string;
  notes?: string;
  isActive: boolean;
  movements?: any[];
}

/**
 * Normalizes the base API URL:
 * - Trims whitespace
 * - Strips all trailing slashes
 * - Automatically ensures /api/v1 is appended if the base URL points only to the domain/origin
 */
export function normalizeApiBaseUrl(rawBase?: string): string {
  const configured = (rawBase || process.env.NEXT_PUBLIC_API_URL || '').trim();
  if (!configured) {
    return process.env.NODE_ENV === 'production' ? '/api/v1' : 'http://localhost:4000/api/v1';
  }
  let base = configured.replace(/\/+$/, '');

  // If user configured origin without /api/v1 (e.g. https://43.204.107.29)
  if (!base.endsWith('/api/v1')) {
    base = `${base}/api/v1`;
  }
  return base;
}

/**
 * Returns the root API host origin without /api/v1 or trailing slashes.
 * Used for S3 media endpoints, downloads, and WebSocket connections.
 */
export function getApiHost(rawUrl?: string): string {
  const configured = (
    rawUrl ||
    process.env.NEXT_PUBLIC_API_URL ||
    process.env.NEXT_PUBLIC_SOCKET_URL ||
    ''
  ).trim();
  if (!configured) {
    return process.env.NODE_ENV === 'production' ? '' : 'http://localhost:4000';
  }
  return configured.replace(/\/+$/, '').replace(/\/api\/v1\/?$/, '');
}

/**
 * Centrally constructs an authoritative API URL:
 * - Normalizes base URL (ensuring exact /api/v1 root and no trailing slashes)
 * - Normalizes endpoint path (collapses consecutive slashes, ensures single leading slash)
 * - Prevents duplicate /api/v1 prefixes
 * - Preserves full query parameters (?featured=true, pagination, etc.)
 */
export function buildApiUrl(endpoint: string, base?: string): string {
  const baseUrl = normalizeApiBaseUrl(base);
  
  // Clean endpoint
  let cleanEndpoint = (endpoint || '').trim().replace(/^\/+/, '');
  
  // Prevent duplicate /api/v1 if endpoint is passed with it
  if (cleanEndpoint.startsWith('api/v1/')) {
    cleanEndpoint = cleanEndpoint.replace(/^api\/v1\//, '');
  }
  
  // Collapse any internal double slashes before query params
  const [pathPart, ...queryParts] = cleanEndpoint.split('?');
  const queryPart = queryParts.length > 0 ? queryParts.join('?') : undefined;
  const normalizedPath = pathPart.replace(/\/{2,}/g, '/');
  const fullPath = queryPart !== undefined ? `${normalizedPath}?${queryPart}` : normalizedPath;
  
  return `${baseUrl}/${fullPath}`;
}

const API_BASE = normalizeApiBaseUrl();

const PUBLIC_S3_PREFIXES = ['products/', 'categories/', 'branding/'];
const PRIVATE_S3_PREFIXES = [
  'customer-artworks/',
  'design-files/',
  'production-files/',
  'invoices/',
  'payment-proofs/',
  'temporary/',
];

function extractS3KeyFromInput(input?: string | null): string | null {
  if (!input) return null;
  const trimmed = input.trim();
  if (!trimmed) return null;
  const noQuery = trimmed.split('?')[0].split('#')[0];

  if (noQuery.startsWith('/api/v1/storage/public/')) {
    return decodeURIComponent(noQuery.slice('/api/v1/storage/public/'.length));
  }
  if (noQuery.startsWith('/api/v1/storage/private/')) {
    return decodeURIComponent(noQuery.slice('/api/v1/storage/private/'.length));
  }

  if (/^https?:\/\//i.test(noQuery)) {
    try {
      const parsed = new URL(noQuery);
      const p = parsed.pathname;
      if (p.startsWith('/api/v1/storage/public/')) {
        return decodeURIComponent(p.slice('/api/v1/storage/public/'.length));
      }
      if (p.startsWith('/api/v1/storage/private/')) {
        return decodeURIComponent(p.slice('/api/v1/storage/private/'.length));
      }
      const cleanPath = decodeURIComponent(p.replace(/^\/+/, ''));
      if (
        PUBLIC_S3_PREFIXES.some((prefix) => cleanPath.startsWith(prefix)) ||
        PRIVATE_S3_PREFIXES.some((prefix) => cleanPath.startsWith(prefix))
      ) {
        return cleanPath;
      }
    } catch {
      return null;
    }
    return null;
  }

  const normalized = noQuery.replace(/^\/+/, '');
  if (
    PUBLIC_S3_PREFIXES.some((prefix) => normalized.startsWith(prefix)) ||
    PRIVATE_S3_PREFIXES.some((prefix) => normalized.startsWith(prefix))
  ) {
    return normalized;
  }

  return null;
}

export function resolveImageUrl(url?: string | null): string {
  if (!url || !url.trim()) {
    return '';
  }
  const trimmed = url.trim();

  // Reject unmigrated legacy local /uploads/ references so Vercel never requests missing 404 paths
  if (trimmed.startsWith('/uploads/') || trimmed.startsWith('uploads/')) {
    return '';
  }

  // Absolute external URLs (S3 presigned URLs, CDNs), data URIs, and blob previews
  if (
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('data:') ||
    trimmed.startsWith('blob:')
  ) {
    return trimmed;
  }

  const apiHost = getApiHost();

  // Backend-managed S3 storage endpoints
  if (trimmed.startsWith('/api/v1/storage/')) {
    return `${apiHost}${trimmed}`;
  }
  if (trimmed.startsWith('api/v1/storage/')) {
    return `${apiHost}/${trimmed}`;
  }

  const normalized = trimmed.replace(/^\/+/, '');

  // Raw S3 public keys
  if (PUBLIC_S3_PREFIXES.some((prefix) => normalized.startsWith(prefix))) {
    return `${apiHost}/api/v1/storage/public/${normalized}`;
  }

  // Raw S3 private keys
  if (PRIVATE_S3_PREFIXES.some((prefix) => normalized.startsWith(prefix))) {
    return `${apiHost}/api/v1/storage/private/${normalized}`;
  }

  // All other root-relative paths (e.g. /brand-logo.png, /brand-logo-white.png, /logo-icon.png, /images/...)
  // belong to Next.js web/public/ and must NOT be prefixed with the backend API host.
  if (trimmed.startsWith('/')) {
    return trimmed;
  }

  // Fallback for bare storage keys
  return `${apiHost}/api/v1/storage/public/${normalized}`;
}

export async function downloadFile(
  url?: string | null,
  suggestedFilename?: string,
  storageKey?: string | null,
): Promise<void> {
  if (!url && !storageKey) return;

  const token = typeof window !== 'undefined' ? localStorage.getItem('pb2_token') : null;
  const resolvedKey = extractS3KeyFromInput(storageKey) || extractS3KeyFromInput(url);
  const isPrivateKey = Boolean(
    resolvedKey && PRIVATE_S3_PREFIXES.some((prefix) => resolvedKey.startsWith(prefix)),
  );

  const triggerBlobDownload = (blob: Blob, sourceRef: string) => {
    const blobUrl = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = blobUrl;

    let fileName = suggestedFilename;
    if (!fileName) {
      const parts = sourceRef.split('/');
      const lastPart = parts.pop() || '';
      fileName = lastPart.split('?')[0] || 'artwork_file';
    }

    if (!fileName.includes('.')) {
      const type = blob.type;
      if (type.includes('pdf')) fileName += '.pdf';
      else if (type.includes('png')) fileName += '.png';
      else if (type.includes('jpeg') || type.includes('jpg')) fileName += '.jpg';
      else if (type.includes('svg')) fileName += '.svg';
      else fileName += '.png';
    }

    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(blobUrl);
  };

  try {
    let targetUrl = url ? resolveImageUrl(url) : resolveImageUrl(storageKey);

    // If accessing a private S3 object via stable /api/v1/storage/private/ path, use authenticated backend endpoint
    if (isPrivateKey && token && targetUrl.includes('/api/v1/storage/private/')) {
      const sep = targetUrl.includes('?') ? '&' : '?';
      const downloadUrl = `${targetUrl}${sep}download=1${suggestedFilename ? `&filename=${encodeURIComponent(suggestedFilename)}` : ''}`;
      const authRes = await fetch(downloadUrl, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!authRes.ok) {
        throw new Error(`HTTP ${authRes.status}: ${authRes.statusText}`);
      }
      const blob = await authRes.blob();
      triggerBlobDownload(blob, targetUrl);
      return;
    }

    let response = await fetch(targetUrl);

    // Handle expired presigned S3 URL (403) by refreshing via authenticated backend signed-url endpoint
    if ((response.status === 403 || response.status === 401) && resolvedKey && token) {
      const refreshed = await api.getSignedFileUrl(resolvedKey, {
        download: true,
        filename: suggestedFilename,
      });
      if (refreshed?.url) {
        targetUrl = refreshed.url;
        response = await fetch(targetUrl);
      }
    }

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    const blob = await response.blob();
    triggerBlobDownload(blob, targetUrl);
  } catch (err) {
    // Final fallback: for private S3 objects with auth, request a fresh presigned download URL and open it
    if (resolvedKey && isPrivateKey && token) {
      try {
        const refreshed = await api.getSignedFileUrl(resolvedKey, {
          download: true,
          filename: suggestedFilename,
        });
        if (refreshed?.url) {
          window.open(refreshed.url, '_blank', 'noopener,noreferrer');
          return;
        }
      } catch {
        // Fall through to anchor download
      }
    }

    console.warn('Direct blob download failed, falling back to anchor download:', err);
    const fallbackLink = document.createElement('a');
    fallbackLink.href = resolveImageUrl(url || storageKey);
    fallbackLink.target = '_blank';
    if (suggestedFilename) {
      fallbackLink.download = suggestedFilename;
    }
    document.body.appendChild(fallbackLink);
    fallbackLink.click();
    document.body.removeChild(fallbackLink);
  }
}

export async function fetchApi<T>(endpoint: string, options?: RequestInit): Promise<T> {
  const url = buildApiUrl(endpoint);

  const token = typeof window !== 'undefined' ? localStorage.getItem('pb2_token') : null;

  const isFormData = typeof FormData !== 'undefined' && options?.body instanceof FormData;

  const headers: Record<string, string> = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(options?.headers as Record<string, string>),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch(url, {
      ...options,
      headers,
    });
  } catch (networkErr) {
    // Fallback to Next.js same-origin proxy (/api/v1/...) if direct cross-origin fetch fails (e.g. CORS preflight)
    if (typeof window !== 'undefined' && /^https?:\/\//i.test(url)) {
      const cleanEndpoint = (endpoint || '').trim().replace(/^\/+/, '').replace(/^api\/v1\//, '');
      const proxyUrl = `/api/v1/${cleanEndpoint}`;
      response = await fetch(proxyUrl, {
        ...options,
        headers,
      });
    } else {
      throw networkErr;
    }
  }

  if (!response.ok) {
    let errorDetail = 'API Request Failed';
    try {
      const errJson = await response.json();
      errorDetail = errJson.error?.message || errJson.message || errorDetail;
    } catch {
      errorDetail = response.statusText;
    }
    throw new Error(errorDetail);
  }

  return response.json();
}

export const api = {
  // Authentication
  login: (data: { identifier: string; password: string }): Promise<LoginResponse> =>
    fetchApi<LoginResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  register: (data: { email: string; password: string; fullName: string; phone?: string }): Promise<LoginResponse> =>
    fetchApi<LoginResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  logout: (): Promise<{ success: boolean; message: string }> =>
    fetchApi<{ success: boolean; message: string }>('/auth/logout', {
      method: 'POST',
    }),

  getCurrentUser: (): Promise<AuthenticatedUser> =>
    fetchApi<AuthenticatedUser>('/auth/me'),

  // Enterprise Staff & User Management
  getStaffList: (): Promise<any[]> =>
    fetchApi<any[]>('/auth/staff'),

  createStaffUser: (data: any): Promise<any> =>
    fetchApi<any>('/auth/staff', {
      method: 'POST',
      body: JSON.stringify(data),
    }),

  updateStaffUser: (id: string, data: any): Promise<any> =>
    fetchApi<any>(`/auth/staff/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  deleteStaffUser: (id: string): Promise<any> =>
    fetchApi<any>(`/auth/staff/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),

  resetStaffPassword: (id: string, password?: string): Promise<any> =>
    fetchApi<any>(`/auth/staff/${encodeURIComponent(id)}/reset-password`, {
      method: 'POST',
      body: JSON.stringify({ password }),
    }),

  // Orders API (Customer & ERP)
  getOrders: (query?: { status?: string; search?: string; page?: number; limit?: number }) => {
    const params = new URLSearchParams();
    if (query?.status) params.append('status', query.status);
    if (query?.search) params.append('search', query.search);
    if (query?.page) params.append('page', String(query.page));
    if (query?.limit) params.append('limit', String(query.limit));
    return fetchApi<{ data: any[]; meta: { total: number; page: number; totalPages: number } }>(
      `/orders?${params.toString()}`,
    );
  },
  getCustomers: (query?: { search?: string; segment?: string }) => {
    const params = new URLSearchParams();
    if (query?.search) params.append('search', query.search);
    if (query?.segment && query.segment !== 'ALL') params.append('segment', query.segment);
    const qs = params.toString();
    return fetchApi<{
      data: Array<{
        id: string;
        name: string;
        fullName: string;
        company: string;
        companyName: string | null;
        email: string;
        phone: string;
        gstin: string | null;
        city: string | null;
        segment: string;
        totalOrders: number;
        activeOrders: number;
        totalBilling: number;
        totalPaid: number;
        pendingBalance: number;
        lastOrderAt: string | null;
        lastOrderNumber: string | null;
        createdAt: string;
      }>;
      metrics: {
        totalCustomers: number;
        corporateCustomers: number;
        totalBilling: number;
        totalPaid: number;
        totalReceivable: number;
        collectionRatePercent: number | null;
      };
    }>(`/orders/customers${qs ? `?${qs}` : ''}`);
  },
  getPricingCatalogRates: () =>
    fetchApi<{
      products: Array<{
        id: string;
        name: string;
        slug: string;
        sku: string;
        status: string;
        pricingModel: string;
        basePrice: number;
        minQuantity: number;
        maxQuantity: number;
        productionDays: number;
        artworkPrice: number;
        designServicePrice: number;
        optionGroups: Array<{
          id: string;
          name: string;
          code: string;
          options: Array<{
            id: string;
            label: string;
            value: string;
            priceModifier: number;
            priceModifierType: string;
          }>;
        }>;
        pricingMatrices: Array<{
          id: string;
          minQty: number;
          maxQty: number | null;
          unitPrice: number;
        }>;
      }>;
      machines: Array<{
        id: string;
        name: string;
        code: string;
        type: string;
        hourlyCapacity: number;
        isActive: boolean;
      }>;
    }>('/pricing/catalog-rates'),
  getOrderById: (id: string) => fetchApi<any>(`/orders/${id}`),
  cancelOrder: (id: string, reason?: string) =>
    fetchApi<any>(`/orders/${id}/cancel`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),

  // Storefront Public APIs
  getProducts: (categoryId?: string, search?: string, featured?: boolean) => {
    const params = new URLSearchParams();
    if (categoryId) params.append('categoryId', categoryId);
    if (search) params.append('search', search);
    if (featured !== undefined) params.append('featured', String(featured));
    return fetchApi<DynamicProduct[]>(`/products?${params.toString()}`);
  },
  getCategories: () => fetchApi<ProductCategoryItem[]>('/products/categories'),
  getSiteSettings: () => fetchApi<any>('/products/site-settings'),
  adminGetSiteSettings: () => fetchApi<any>('/admin/site-settings'),
  adminUpdateSiteSettings: (data: any) =>
    fetchApi<any>('/admin/site-settings', { method: 'PUT', body: JSON.stringify(data) }),
  adminListCategoryBanners: () =>
    fetchApi<CategoryBannerDto[]>('/admin/site-settings/category-banners'),
  adminUpsertCategoryBanner: (
    categoryId: string,
    data: { desktopImageUrl?: string | null; mobileImageUrl?: string | null; isEnabled?: boolean },
  ) =>
    fetchApi<CategoryBannerDto>(`/admin/site-settings/category-banners/${categoryId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  adminDeleteCategoryBanner: (categoryId: string) =>
    fetchApi<{ deleted: boolean }>(`/admin/site-settings/category-banners/${categoryId}`, {
      method: 'DELETE',
    }),
  adminListProductBanners: () =>
    fetchApi<ProductBannerDto[]>('/admin/site-settings/product-banners'),
  adminUpsertProductBanner: (
    productId: string,
    data: { desktopImageUrl?: string | null; mobileImageUrl?: string | null; isEnabled?: boolean },
  ) =>
    fetchApi<ProductBannerDto>(`/admin/site-settings/product-banners/${productId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  adminDeleteProductBanner: (productId: string) =>
    fetchApi<{ deleted: boolean }>(`/admin/site-settings/product-banners/${productId}`, {
      method: 'DELETE',
    }),
  getProductBySlug: (slug: string) => fetchApi<DynamicProduct>(`/products/${slug}`),

  // Authoritative Pricing Quote
  calculateQuote: (data: {
    productId: string;
    quantity: number;
    options?: Array<{ optionCode: string; valueCode: string }>;
    fieldValues?: Record<string, any>;
    variantLines?: Array<{
      id?: string;
      sku?: string;
      code?: string;
      optionCode?: string;
      combination?: Record<string, string>;
      quantity?: number;
      qty?: number;
      artworkUrl?: string;
      artworkFile?: any;
    }>;
    hasArtwork?: boolean;
    hasDesignService?: boolean;
    hasReferenceImage?: boolean;
    shippingPincode?: string;
    isInterState?: boolean;
    deliveryMethod?: 'COURIER' | 'STORE_PICKUP' | string;
    paymentMethod?: 'ONLINE' | 'COD' | string;
    isCod?: boolean;
  }) => fetchApi<any>('/pricing/calculate-quote', { method: 'POST', body: JSON.stringify(data) }),

  // Artwork & Media Uploads (AWS S3)
  uploadArtwork: (
    file: File,
    productId?: string,
    minimumMegapixels?: number,
    folder?: 'customer-artworks' | 'design-files' | 'production-files',
  ) => {
    const formData = new FormData();
    formData.append('file', file);
    if (productId) formData.append('productId', productId);
    if (minimumMegapixels !== undefined) formData.append('minimumMegapixels', String(minimumMegapixels));
    if (folder) formData.append('folder', folder);
    return fetchApi<{
      fileUrl: string;
      previewUrl?: string;
      storageKey: string;
      originalFileName: string;
      fileSize: number;
      mimeType: string;
      width: number | null;
      height: number | null;
      actualMegapixels: number | null;
      requiredMegapixels: number;
      qualityVerificationEnabled: boolean;
      qualityStatus: 'PASSED' | 'WARNING' | 'NOT_APPLICABLE';
      warningMessage: string | null;
      timestamp: string;
    }>('/artwork/upload', {
      method: 'POST',
      body: formData,
    });
  },

  uploadReferenceImage: (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return fetchApi<{
      fileUrl: string;
      previewUrl?: string;
      storageKey: string;
      originalFileName: string;
      fileSize: number;
      mimeType: string;
      timestamp: string;
    }>('/artwork/upload-reference', {
      method: 'POST',
      body: formData,
    });
  },

  getSignedFileUrl: (
    storageKey: string,
    options?: { download?: boolean; filename?: string; expiresIn?: number },
  ) =>
    fetchApi<{ url: string; storageKey: string; expiresIn: number }>('/storage/signed-url', {
      method: 'POST',
      body: JSON.stringify({ storageKey, ...options }),
    }),

  deleteStoredObject: (storageKey: string) =>
    fetchApi<{ deleted: boolean; storageKey: string }>('/storage/object', {
      method: 'DELETE',
      body: JSON.stringify({ storageKey }),
    }),

  // Admin Catalogue: Categories
  adminListCategories: () => fetchApi<ProductCategoryItem[]>('/admin/catalogue/categories'),
  adminGetCategory: (id: string) => fetchApi<ProductCategoryItem>(`/admin/catalogue/categories/${id}`),
  adminCreateCategory: (data: Partial<ProductCategoryItem>) =>
    fetchApi<ProductCategoryItem>('/admin/catalogue/categories', { method: 'POST', body: JSON.stringify(data) }),
  adminUpdateCategory: (id: string, data: Partial<ProductCategoryItem>) =>
    fetchApi<ProductCategoryItem>(`/admin/catalogue/categories/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  adminDeleteCategory: (id: string) =>
    fetchApi<{ success: boolean; message: string }>(`/admin/catalogue/categories/${id}`, { method: 'DELETE' }),

  // Admin Catalogue: Products
  adminListProducts: (query?: { categoryId?: string; status?: string; search?: string; page?: number; limit?: number }) => {
    const params = new URLSearchParams();
    if (query?.categoryId) params.append('categoryId', query.categoryId);
    if (query?.status) params.append('status', query.status);
    if (query?.search) params.append('search', query.search);
    if (query?.page) params.append('page', String(query.page));
    if (query?.limit) params.append('limit', String(query.limit));
    return fetchApi<{ data: DynamicProduct[]; meta: { total: number; page: number; totalPages: number } }>(
      `/admin/catalogue/products?${params.toString()}`,
    );
  },
  adminGetProductById: (id: string) => fetchApi<DynamicProduct>(`/admin/catalogue/products/${id}`),
  adminGetNextProductSku: () =>
    fetchApi<{ sku: string }>('/admin/catalogue/products/next-sku'),
  adminCreateProduct: (data: any) =>
    fetchApi<DynamicProduct>('/admin/catalogue/products', { method: 'POST', body: JSON.stringify(data) }),
  adminUpdateProduct: (id: string, data: any) =>
    fetchApi<DynamicProduct>(`/admin/catalogue/products/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  adminDuplicateProduct: (id: string) =>
    fetchApi<DynamicProduct>(`/admin/catalogue/products/${id}/duplicate`, { method: 'POST' }),
  adminPublishProduct: (id: string) =>
    fetchApi<DynamicProduct>(`/admin/catalogue/products/${id}/publish`, { method: 'PATCH' }),
  adminArchiveProduct: (id: string) =>
    fetchApi<DynamicProduct>(`/admin/catalogue/products/${id}/archive`, { method: 'PATCH' }),
  adminToggleFeaturedProduct: (id: string) =>
    fetchApi<DynamicProduct>(`/admin/catalogue/products/${id}/feature`, { method: 'PATCH' }),
  adminDeleteProduct: (id: string) =>
    fetchApi<{ success: boolean; message: string }>(`/admin/catalogue/products/${id}`, { method: 'DELETE' }),

  // Reusable Option Groups (Library)
  adminListReusableGroups: () =>
    fetchApi<ReusableOptionGroup[]>('/admin/catalogue/reusable-groups'),
  adminGetReusableGroupById: (id: string) =>
    fetchApi<ReusableOptionGroup>(`/admin/catalogue/reusable-groups/${id}`),
  adminCreateReusableGroup: (data: any) =>
    fetchApi<ReusableOptionGroup>('/admin/catalogue/reusable-groups', { method: 'POST', body: JSON.stringify(data) }),
  adminUpdateReusableGroup: (id: string, data: any) =>
    fetchApi<ReusableOptionGroup>(`/admin/catalogue/reusable-groups/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  adminDeleteReusableGroup: (id: string) =>
    fetchApi<{ success: boolean; message: string }>(`/admin/catalogue/reusable-groups/${id}`, { method: 'DELETE' }),

  // Product Setup Studio: Option Groups
  adminAddOptionGroup: (productId: string, data: any) =>
    fetchApi<ProductOptionGroup>(`/admin/catalogue/products/${productId}/option-groups`, { method: 'POST', body: JSON.stringify(data) }),
  adminUpdateOptionGroup: (productId: string, groupId: string, data: any) =>
    fetchApi<ProductOptionGroup>(`/admin/catalogue/products/${productId}/option-groups/${groupId}`, { method: 'PUT', body: JSON.stringify(data) }),
  adminDeleteOptionGroup: (productId: string, groupId: string) =>
    fetchApi<{ success: boolean; message: string }>(`/admin/catalogue/products/${productId}/option-groups/${groupId}`, { method: 'DELETE' }),
  adminReorderOptionGroups: (productId: string, orderedGroupIds: string[]) =>
    fetchApi<{ success: boolean; message: string }>(`/admin/catalogue/products/${productId}/option-groups/reorder`, { method: 'PATCH', body: JSON.stringify({ orderedGroupIds }) }),

  // Product Setup Studio: Options
  adminAddOption: (groupId: string, data: any) =>
    fetchApi<ProductOption>(`/admin/catalogue/option-groups/${groupId}/options`, { method: 'POST', body: JSON.stringify(data) }),
  adminUpdateOption: (optionId: string, data: any) =>
    fetchApi<ProductOption>(`/admin/catalogue/options/${optionId}`, { method: 'PUT', body: JSON.stringify(data) }),
  adminDeleteOption: (optionId: string) =>
    fetchApi<{ success: boolean; message: string }>(`/admin/catalogue/options/${optionId}`, { method: 'DELETE' }),
  adminBulkSaveOptions: (groupId: string, data: { groupId: string; options: any[] }) =>
    fetchApi<ProductOption[]>(`/admin/catalogue/option-groups/${groupId}/options-bulk`, { method: 'POST', body: JSON.stringify(data) }),
  adminReorderOptions: (groupId: string, orderedOptionIds: string[]) =>
    fetchApi<{ success: boolean; message: string }>(`/admin/catalogue/option-groups/${groupId}/options/reorder`, { method: 'PATCH', body: JSON.stringify({ orderedOptionIds }) }),

  // Product Setup Studio: Configuration Rules
  adminSaveConfigurationRules: (productId: string, rules: any[]) =>
    fetchApi<ProductConfigurationRule[]>(`/admin/catalogue/products/${productId}/configuration-rules`, { method: 'PUT', body: JSON.stringify({ rules }) }),
  adminDeleteConfigurationRule: (productId: string, ruleId: string) =>
    fetchApi<{ success: boolean; message: string }>(`/admin/catalogue/products/${productId}/configuration-rules/${ruleId}`, { method: 'DELETE' }),

  // Product Setup Studio: Native Manual Combination Pricing Matrix
  adminGetPricingMatrix: (productId: string) =>
    fetchApi<PricingRule[]>(`/admin/catalogue/products/${productId}/pricing-matrix`),
  adminSavePricingMatrix: (productId: string, data: { rows: any[] }) =>
    fetchApi<PricingRule[]>(`/admin/catalogue/products/${productId}/pricing-matrix`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  adminGenerateMatrixCombinations: (productId: string) =>
    fetchApi<{ totalGenerated: number; combinations: any[] }>(
      `/admin/catalogue/products/${productId}/pricing-matrix/generate-combinations`,
      { method: 'POST' },
    ),

  // Product Setup Studio: Dynamic Group-Based Additional Pricing
  adminGetAdditionalPricing: (productId: string) =>
    fetchApi<ProductAdditionalPricingTier[]>(`/admin/catalogue/products/${productId}/additional-pricing`),
  adminSaveAdditionalPricing: (productId: string, data: { tiers: ProductAdditionalPricingTier[] }) =>
    fetchApi<ProductAdditionalPricingTier[]>(`/admin/catalogue/products/${productId}/additional-pricing`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  // Product Setup Studio: Google Sheets Pricing Source & Sync (Deprecated / Retained for compatibility)
  adminConfigurePricingSource: (productId: string, data: any) =>
    fetchApi<ProductPricingSource>(`/admin/catalogue/products/${productId}/pricing-source`, { method: 'PUT', body: JSON.stringify(data) }),
  adminSyncPricingSheet: (productId: string, data: any) =>
    fetchApi<any>(`/admin/catalogue/products/${productId}/sync-pricing-sheet`, { method: 'POST', body: JSON.stringify(data) }),
  adminGetPricingSyncLogs: (productId: string) =>
    fetchApi<ProductPricingSyncLog[]>(`/admin/catalogue/products/${productId}/pricing-sync-logs`),

  // Media & Product Images
  adminUploadProductImage: (productId: string, file: File, metadata?: { altText?: string; caption?: string; isPrimary?: boolean }) => {
    const formData = new FormData();
    formData.append('file', file);
    if (metadata?.altText) formData.append('altText', metadata.altText);
    if (metadata?.caption) formData.append('caption', metadata.caption);
    if (metadata?.isPrimary !== undefined) formData.append('isPrimary', String(metadata.isPrimary));
    return fetchApi<ProductImageItem>(`/admin/catalogue/products/${productId}/upload-image`, {
      method: 'POST',
      body: formData,
    });
  },
  uploadMedia: (file: File, folder?: 'products' | 'categories' | 'branding') => {
    const formData = new FormData();
    formData.append('file', file);
    if (folder) formData.append('folder', folder);
    const qs = folder ? `?folder=${encodeURIComponent(folder)}` : '';
    return fetchApi<{
      url: string;
      storageKey?: string;
      filename: string;
      originalName: string;
      size: number;
      mimetype: string;
    }>(`/admin/catalogue/upload-media${qs}`, { method: 'POST', body: formData });
  },
  adminAddProductImage: (productId: string, data: any) =>
    fetchApi<ProductImageItem>(`/admin/catalogue/products/${productId}/images`, { method: 'POST', body: JSON.stringify(data) }),
  adminSetPrimaryImage: (productId: string, imageId: string) =>
    fetchApi<{ success: boolean; message: string }>(`/admin/catalogue/products/${productId}/images/${imageId}/primary`, { method: 'PATCH' }),
  adminDeleteProductImage: (productId: string, imageId: string) =>
    fetchApi<{ success: boolean; message: string }>(`/admin/catalogue/products/${productId}/images/${imageId}`, { method: 'DELETE' }),
  adminReorderImages: (productId: string, orderedImageIds: string[]) =>
    fetchApi<{ success: boolean; message: string }>(`/admin/catalogue/products/${productId}/images/reorder`, { method: 'PATCH', body: JSON.stringify({ orderedImageIds }) }),

  // Admin Inventory
  adminListInventory: (query?: { category?: string; search?: string; lowStockOnly?: boolean }) => {
    const params = new URLSearchParams();
    if (query?.category) params.append('category', query.category);
    if (query?.search) params.append('search', query.search);
    if (query?.lowStockOnly) params.append('lowStockOnly', 'true');
    return fetchApi<InventoryItemDto[]>(`/admin/inventory/items?${params.toString()}`);
  },
  adminCreateInventoryItem: (data: any) =>
    fetchApi<InventoryItemDto>('/admin/inventory/items', { method: 'POST', body: JSON.stringify(data) }),
  adminUpdateInventoryItem: (id: string, data: any) =>
    fetchApi<InventoryItemDto>(`/admin/inventory/items/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  adminRecordStockMovement: (id: string, data: any) =>
    fetchApi<any>(`/admin/inventory/items/${id}/movement`, { method: 'POST', body: JSON.stringify(data) }),
  adminListStockMovements: (itemId?: string) =>
    fetchApi<any[]>(`/admin/inventory/movements${itemId ? `?itemId=${itemId}` : ''}`),

  // Orders
  createOrder: (orderData: unknown) =>
    fetchApi('/orders', { method: 'POST', body: JSON.stringify(orderData) }),
  getOrder: (idOrNumber: string) => fetchApi(`/orders/${idOrNumber}`),
  listOrders: (query?: Record<string, string>) => {
    const params = new URLSearchParams(query || {});
    return fetchApi(`/orders?${params.toString()}`);
  },

  // Workflow
  transitionWorkflow: (data: { orderId: string; targetStatus: string; notes?: string }) =>
    fetchApi('/workflow/transition', { method: 'POST', body: JSON.stringify(data) }),
  managerOverride: (data: { orderId: string; targetStatus: string; reason: string; notes?: string }) =>
    fetchApi('/workflow/override', { method: 'POST', body: JSON.stringify(data) }),
  pauseOrder: (orderId: string, reason: string) =>
    fetchApi(`/workflow/${orderId}/pause`, { method: 'POST', body: JSON.stringify({ reason }) }),
  resumeOrder: (orderId: string, preHoldStatus: string) =>
    fetchApi(`/workflow/${orderId}/resume`, { method: 'POST', body: JSON.stringify({ preHoldStatus }) }),

  // Quality Control
  getQCTemplates: (type: 'pre-production' | 'final') => fetchApi(`/qc/template/${type}`),
  getPreProductionQCQueue: (search?: string) => {
    const params = new URLSearchParams();
    if (search) params.append('search', search);
    return fetchApi<any[]>(`/qc/queue/pre-production?${params.toString()}`);
  },
  getFinalQCQueue: (search?: string) => {
    const params = new URLSearchParams();
    if (search) params.append('search', search);
    return fetchApi<any[]>(`/qc/queue/final?${params.toString()}`);
  },
  submitQC: (data: unknown) => fetchApi('/qc/inspect', { method: 'POST', body: JSON.stringify(data) }),

  // Job Cards
  listJobCards: (station?: string) => fetchApi(`/job-cards${station ? `?station=${station}` : ''}`),
  claimJobCard: (id: string) => fetchApi(`/job-cards/${id}/claim`, { method: 'POST' }),
  startJobCard: (id: string) => fetchApi(`/job-cards/${id}/start`, { method: 'POST' }),
  completeStation: (id: string, nextStation: string) =>
    fetchApi(`/job-cards/${id}/complete-station`, { method: 'POST', body: JSON.stringify({ nextStation }) }),

  // Production Kanban Board
  getProductionBoard: (query?: {
    search?: string;
    machineId?: string;
    operatorId?: string;
    priority?: string;
    slaStatus?: string;
    columnKey?: string;
  }) => {
    const params = new URLSearchParams();
    if (query?.search) params.append('search', query.search);
    if (query?.machineId && query.machineId !== 'ALL') params.append('machineId', query.machineId);
    if (query?.operatorId && query.operatorId !== 'ALL') params.append('operatorId', query.operatorId);
    if (query?.priority && query.priority !== 'ALL') params.append('priority', query.priority);
    if (query?.slaStatus && query.slaStatus !== 'ALL') params.append('slaStatus', query.slaStatus);
    if (query?.columnKey) params.append('columnKey', query.columnKey);
    return fetchApi<ProductionBoardResponseDto>(`/production/board?${params.toString()}`);
  },
  getJobCard: (id: string) => fetchApi<any>(`/job-cards/${id}`),
  transitionProductionJob: (
    jobId: string,
    data: {
      targetColumnKey: string;
      reason?: string;
      machineId?: string;
      operatorId?: string;
      managerOverrideReason?: string;
    },
  ) =>
    fetchApi<any>(`/production/jobs/${jobId}/transition`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  createProductionColumn: (data: {
    name: string;
    key?: string;
    description?: string;
    type?: 'SYSTEM' | 'CUSTOM' | 'HOLD' | 'ARCHIVED';
    sortOrder?: number;
    color?: string;
    mappedStatus?: string;
    mappedStation?: string;
  }) =>
    fetchApi<any>('/production/columns', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateProductionColumn: (id: string, data: any) =>
    fetchApi<any>(`/production/columns/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
  reorderProductionColumns: (columnOrders: Array<{ id: string; sortOrder: number }>) =>
    fetchApi<{ success: boolean; message: string }>('/production/columns/reorder', {
      method: 'PATCH',
      body: JSON.stringify({ columnOrders }),
    }),
  archiveProductionColumn: (id: string) =>
    fetchApi<any>(`/production/columns/${id}/archive`, {
      method: 'POST',
    }),

  // Packing & Dispatch
  getPackingQueue: (query?: { search?: string; priority?: string }) => {
    const params = new URLSearchParams();
    if (query?.search) params.append('search', query.search);
    if (query?.priority && query.priority !== 'ALL') params.append('priority', query.priority);
    return fetchApi<any[]>(`/packing/queue?${params.toString()}`);
  },
  getPackagingMaterials: () => fetchApi<any[]>('/packing/materials'),
  getPackingJob: (id: string) => fetchApi<any>(`/packing/jobs/${id}`),
  completePacking: (data: {
    orderId: string;
    packages: Array<{
      sequenceNumber: number;
      cartonType?: string;
      grossWeightGrams: number;
      lengthCm: number;
      widthCm: number;
      heightCm: number;
    }>;
    courierName?: string;
    trackingNumber?: string;
    stationPrinter?: string;
  }) => fetchApi<any>('/packing/complete', { method: 'POST', body: JSON.stringify(data) }),
  recordLabelReprint: (id: string, reason?: string) =>
    fetchApi<{ success: boolean; message: string }>(`/packing/jobs/${id}/label/reprint`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),
  confirmCourierHandover: (data: unknown) =>
    fetchApi('/dispatch/courier-handover', { method: 'POST', body: JSON.stringify(data) }),
  confirmStorePickup: (data: unknown) =>
    fetchApi('/dispatch/store-pickup-handover', { method: 'POST', body: JSON.stringify(data) }),
  getDispatchQueue: (query?: {
    search?: string;
    tab?: string;
    status?: string;
    deliveryMethod?: string;
    page?: number;
    limit?: number;
  }) => {
    const params = new URLSearchParams();
    if (query?.search) params.append('search', query.search);
    if (query?.tab) params.append('tab', query.tab);
    if (query?.status && query.status !== 'ALL') params.append('status', query.status);
    if (query?.deliveryMethod && query.deliveryMethod !== 'ALL') params.append('deliveryMethod', query.deliveryMethod);
    if (query?.page) params.append('page', String(query.page));
    if (query?.limit) params.append('limit', String(query.limit));
    return fetchApi<{
      orders: any[];
      kpis: {
        readyForDispatch: number;
        inTransit: number;
        storePickupReady: number;
        delivered: number;
      };
      pagination: {
        total: number;
        page: number;
        limit: number;
        totalPages: number;
      };
    }>(`/dispatch/manifest-queue?${params.toString()}`);
  },
  manualCourierUpdate: (
    orderId: string,
    data: {
      deliveryMethod?: 'COURIER' | 'STORE_PICKUP' | 'LOCAL_EXPRESS_BIKE';
      courierName?: string;
      awbNumber?: string;
      trackingUrl?: string;
      manifestReference?: string;
      packageCount?: number;
      grossWeightGrams?: number;
      lengthCm?: number;
      widthCm?: number;
      heightCm?: number;
      targetStatus: 'READY_FOR_DISPATCH' | 'OUT_FOR_DELIVERY' | 'DELIVERED';
      receiverName?: string;
      receiverPhone?: string;
      dispatchNotes?: string;
      manualChecks?: {
        packageSealedAndLabeled?: boolean;
        addressAndPincodeVerified?: boolean;
        awbMatchedWithParcel?: boolean;
        paymentClearanceVerified?: boolean;
        podOrReceiverVerified?: boolean;
      };
    },
  ) =>
    fetchApi<any>(`/dispatch/${orderId}/manual-courier-update`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  confirmDelivery: (orderId: string, receiverName?: string) =>
    fetchApi<any>(`/dispatch/${orderId}/confirm-delivery`, {
      method: 'POST',
      body: JSON.stringify({ receiverName }),
    }),
  getOrderDispatchDetails: (orderId: string) =>
    fetchApi<any>(`/dispatch/${orderId}/weight-details`),
  adjustDispatchWeight: (orderId: string, data: { measuredWeightGrams: number; reason?: string }) =>
    fetchApi<any>(`/dispatch/${orderId}/adjust-weight`, { method: 'POST', body: JSON.stringify(data) }),

  // Payments & Finance Board
  getFinanceBoard: (query?: {
    search?: string;
    paymentStatus?: string;
    method?: string;
    priority?: string;
  }) => {
    const params = new URLSearchParams();
    if (query?.search) params.append('search', query.search);
    if (query?.paymentStatus && query.paymentStatus !== 'ALL') params.append('paymentStatus', query.paymentStatus);
    if (query?.method && query.method !== 'ALL') params.append('method', query.method);
    if (query?.priority && query.priority !== 'ALL') params.append('priority', query.priority);
    return fetchApi<{
      metrics: {
        totalGrossBilling: number;
        gstCollected: number;
        settledAmount: number;
        pendingAmount: number;
        corporateCreditAmount: number;
        overdueAmount: number;
        collectionRate: number;
        pendingCount: number;
        corporateCount: number;
        settledCount: number;
        overdueCount: number;
      };
      cards: any[];
    }>(`/payments/board?${params.toString()}`);
  },
  recordManualPayment: (data: {
    orderId: string;
    amount: number;
    method: string;
    referenceNumber: string;
    notes?: string;
  }) => fetchApi<any>('/payments/manual', { method: 'POST', body: JSON.stringify(data) }),
  createPaymentIntent: (orderId: string) =>
    fetchApi('/payments/create-intent', { method: 'POST', body: JSON.stringify({ orderId }) }),
  verifyPayment: (data: unknown) =>
    fetchApi('/payments/verify', { method: 'POST', body: JSON.stringify(data) }),

  // SLA
  getSlaOverview: () => fetchApi('/sla/overview'),

  // Design Team & Artwork Studio Workflow
  getDesignQueue: (search?: string, tab?: 'active' | 'passed' | 'all', scope?: 'mine' | 'all') => {
    const params = new URLSearchParams();
    if (search) params.append('search', search);
    if (tab) params.append('tab', tab);
    if (scope) params.append('scope', scope);
    return fetchApi<any[]>(`/artwork/design-queue?${params.toString()}`);
  },
  getPassedDesignQueue: (search?: string, scope?: 'mine' | 'all') => {
    const params = new URLSearchParams();
    if (search) params.append('search', search);
    if (scope) params.append('scope', scope);
    return fetchApi<any[]>(`/artwork/passed-queue?${params.toString()}`);
  },
  claimDesignJob: (orderId: string) =>
    fetchApi<any>(`/artwork/design/${orderId}/claim`, { method: 'POST' }),
  updateDesignKanbanStage: (orderId: string, data: { stage: 'ARTWORK_CHECK' | 'DESIGNING' | 'WAITING_FOR_APPROVAL' | 'READY_TO_PRINT'; notes?: string }) =>
    fetchApi<any>(`/artwork/design/${orderId}/kanban-stage`, { method: 'POST', body: JSON.stringify(data) }),
  completeDesignJob: (orderId: string, data: {
    storageKey: string;
    originalFileName: string;
    mimeType?: string;
    fileSize?: number;
    prepressNotes?: string;
    resolutionDpi?: number;
  }) => fetchApi<any>(`/artwork/design/${orderId}/complete`, { method: 'POST', body: JSON.stringify(data) }),
  submitMultipleDesignWorks: (orderId: string, data: {
    files: Array<{
      storageKey: string;
      originalFileName: string;
      mimeType?: string;
      fileSize?: number;
      label?: string;
      resolutionDpi?: number;
    }>;
    prepressNotes?: string;
    resolutionDpi?: number;
  }) => fetchApi<any>(`/artwork/design/${orderId}/submit-multiple`, { method: 'POST', body: JSON.stringify(data) }),
  confirmArtworkWork: (data: {
    orderItemId: string;
    artworkVersionId?: string;
    artworkVersionIds?: string[];
    oeNotes?: string;
  }) => fetchApi<any>('/artwork/confirm-work', { method: 'POST', body: JSON.stringify(data) }),
  returnArtworkToDesigner: (data: {
    orderItemId: string;
    revisionFeedback?: string;
  }) => fetchApi<any>('/artwork/return-to-designer', { method: 'POST', body: JSON.stringify(data) }),
  getArtworkVersions: (orderItemId: string) =>
    fetchApi<any[]>(`/artwork/item/${orderItemId}`),
  registerArtwork: (data: any) =>
    fetchApi<any>('/artwork/register', { method: 'POST', body: JSON.stringify(data) }),
  submitProofForApproval: (artworkVersionId: string, prepressNotes: string) =>
    fetchApi<any>(`/artwork/submit-proof/${artworkVersionId}`, { method: 'POST', body: JSON.stringify({ prepressNotes }) }),
  approveProof: (data: { orderItemId: string; artworkVersionId: string }) =>
    fetchApi<any>('/artwork/approve-proof', { method: 'POST', body: JSON.stringify(data) }),
  requestRevision: (data: {
    orderItemId: string;
    artworkVersionId?: string;
    revisionFeedback?: string;
    reason?: string;
    customerNotes?: string;
  }) => fetchApi<any>('/artwork/request-revision', { method: 'POST', body: JSON.stringify(data) }),

  // Operations Coordinator (OE) Module
  getOperationsDashboard: () =>
    fetchApi<any>('/operations/dashboard'),
  getExecutiveTelemetry: (days = 7) =>
    fetchApi<{
      periodDays: number;
      totalRevenue: number;
      priorRevenue: number;
      orderCount: number;
      priorOrderCount: number;
      revenueGrowthPercent: number | null;
      machines: Array<{
        id: string;
        name: string;
        code: string;
        type: string;
        hourlyCapacity: number;
        activeJobs: number;
        runningJobs: number;
        loadPercent: number;
        status: 'RUNNING' | 'QUEUED' | 'IDLE';
      }>;
      benchmarks: {
        preflightPassRate: number | null;
        preflightTotal: number;
        dispatchSlaCompliance: number | null;
        slaOrderTotal: number;
        avgTurnaroundHours: number | null;
        dispatchedTotal: number;
        finalQcPassRate: number | null;
        finalQcTotal: number;
      };
    }>(`/operations/executive-telemetry?days=${days}`),
  getOperationsOrders: (query?: {
    search?: string;
    statusGroup?: string;
    assignedDesignerId?: string;
    assignedOperatorId?: string;
    priority?: string;
    page?: number;
    limit?: number;
  }) => {
    const params = new URLSearchParams();
    if (query?.search) params.append('search', query.search);
    if (query?.statusGroup && query.statusGroup !== 'ALL') params.append('statusGroup', query.statusGroup);
    if (query?.assignedDesignerId && query.assignedDesignerId !== 'ALL') params.append('assignedDesignerId', query.assignedDesignerId);
    if (query?.assignedOperatorId && query.assignedOperatorId !== 'ALL') params.append('assignedOperatorId', query.assignedOperatorId);
    if (query?.priority && query.priority !== 'ALL') params.append('priority', query.priority);
    if (query?.page) params.append('page', query.page.toString());
    if (query?.limit) params.append('limit', query.limit.toString());
    return fetchApi<any>(`/operations/orders?${params.toString()}`);
  },
  getOperationsIntakeOrders: () =>
    fetchApi<any[]>('/operations/orders/intake'),
  getOperationsUnassignedDesignOrders: () =>
    fetchApi<any[]>('/operations/orders/unassigned/design'),
  getOperationsUnassignedProductionOrders: () =>
    fetchApi<any[]>('/operations/orders/unassigned/production'),
  getOperationsBlockedOrders: () =>
    fetchApi<any[]>('/operations/orders/blocked'),
  getOperationsOrderDetail: (orderId: string) =>
    fetchApi<any>(`/operations/orders/${orderId}`),
  getOperationsOrderTimeline: (orderId: string) =>
    fetchApi<any[]>(`/operations/orders/${orderId}/timeline`),
  assignDesigner: (orderId: string, data: { designerId: string; reason?: string; assignmentNotes?: string; notes?: string }) =>
    fetchApi<any>(`/operations/orders/${orderId}/design-assignment`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  assignProductionOperator: (orderId: string, data: { operatorId: string; reason?: string }) =>
    fetchApi<any>(`/operations/orders/${orderId}/production-assignment`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  addOperationalNote: (orderId: string, data: { content: string }) =>
    fetchApi<any>(`/operations/orders/${orderId}/notes`, {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateOrderPriority: (orderId: string, data: { priority: string; reason?: string }) =>
    fetchApi<any>(`/operations/orders/${orderId}/priority`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
  getEligibleDesigners: () =>
    fetchApi<any[]>('/operations/assignees/designers'),
  getEligibleProductionOperators: () =>
    fetchApi<any[]>('/operations/assignees/operators'),
  getEligibleProductionHeads: () =>
    fetchApi<any[]>('/operations/assignees/production-heads'),
  getOrderReadiness: (orderId: string) =>
    fetchApi<any>(`/operations/orders/${orderId}/readiness`),
  releaseOrderToProduction: (orderId: string, data?: { managerOverrideReason?: string; notes?: string; assignedOperatorId?: string }) =>
    fetchApi<any>(`/operations/orders/${orderId}/release-to-production`, {
      method: 'POST',
      body: JSON.stringify(data || {}),
    }),

  // ==========================================
  // SHIPPING & GST API METHODS (LEGACY & ENTERPRISE)
  // ==========================================
  getShippingOverview: () =>
    fetchApi<any>('/shipping/overview'),
  getShippingConfiguration: () =>
    fetchApi<any>('/shipping/configuration'),
  getShippingConfig: () =>
    fetchApi<any>('/shipping/configuration'),
  updateShippingConfiguration: (data: any) =>
    fetchApi<any>('/shipping/configuration', {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  updateShippingConfig: (data: any) =>
    fetchApi<any>('/shipping/configuration', {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  listEnterpriseShippingZones: (search?: string, isActive?: boolean) => {
    const q = new URLSearchParams();
    if (search) q.set('search', search);
    if (isActive !== undefined) q.set('isActive', String(isActive));
    return fetchApi<any[]>(`/shipping/zones?${q.toString()}`);
  },
  getEnterpriseShippingZone: (id: string) =>
    fetchApi<any>(`/shipping/zones/${id}`),
  createEnterpriseShippingZone: (data: any) =>
    fetchApi<any>('/shipping/zones', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateEnterpriseShippingZone: (id: string, data: any) =>
    fetchApi<any>(`/shipping/zones/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
  deleteEnterpriseShippingZone: (id: string) =>
    fetchApi<{ success: boolean; message: string }>(`/shipping/zones/${id}`, {
      method: 'DELETE',
    }),
  listShippingPincodes: (params?: {
    search?: string;
    pincode?: string;
    city?: string;
    state?: string;
    zoneId?: string;
    isServiceable?: boolean;
    page?: number;
    limit?: number;
  }) => {
    const q = new URLSearchParams();
    if (params?.search) q.set('search', params.search);
    if (params?.pincode) q.set('pincode', params.pincode);
    if (params?.city) q.set('city', params.city);
    if (params?.state) q.set('state', params.state);
    if (params?.zoneId) q.set('zoneId', params.zoneId);
    if (params?.isServiceable !== undefined) q.set('isServiceable', String(params.isServiceable));
    if (params?.page) q.set('page', String(params.page));
    if (params?.limit) q.set('limit', String(params.limit));
    return fetchApi<{ pincodes: any[]; pagination: any }>(`/shipping/pincodes?${q.toString()}`);
  },
  getShippingPincode: (pin: string) =>
    fetchApi<any>(`/shipping/pincodes/${pin}`),
  createShippingPincode: (data: any) =>
    fetchApi<any>('/shipping/pincodes', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateShippingPincode: (id: string, data: any) =>
    fetchApi<any>(`/shipping/pincodes/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
  deleteShippingPincode: (id: string) =>
    fetchApi<{ success: boolean; message: string }>(`/shipping/pincodes/${id}`, {
      method: 'DELETE',
    }),
  bulkImportShippingPincodes: (data: any[] | { pincodes: any[] }) =>
    fetchApi<any>('/shipping/pincodes/import', {
      method: 'POST',
      body: JSON.stringify(Array.isArray(data) ? { pincodes: data } : data),
    }),
  exportShippingPincodes: () =>
    fetchApi<any[]>('/shipping/pincodes/export'),
  listShippingRateCards: (zoneId?: string, isActive?: boolean) => {
    const q = new URLSearchParams();
    if (zoneId) q.set('zoneId', zoneId);
    if (isActive !== undefined) q.set('isActive', String(isActive));
    return fetchApi<any[]>(`/shipping/rates?${q.toString()}`);
  },
  getShippingRateCard: (id: string) =>
    fetchApi<any>(`/shipping/rates/${id}`),
  createShippingRateCard: (data: any) =>
    fetchApi<any>('/shipping/rates', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateShippingRateCard: (id: string, data: any) =>
    fetchApi<any>(`/shipping/rates/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
  deleteShippingRateCard: (id: string) =>
    fetchApi<{ success: boolean; message: string }>(`/shipping/rates/${id}`, {
      method: 'DELETE',
    }),
  listPackagingProfiles: (isActive?: boolean) => {
    const q = new URLSearchParams();
    if (isActive !== undefined) q.set('isActive', String(isActive));
    return fetchApi<any[]>(`/shipping/packaging?${q.toString()}`);
  },
  createPackagingProfile: (data: any) =>
    fetchApi<any>('/shipping/packaging', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updatePackagingProfile: (id: string, data: any) =>
    fetchApi<any>(`/shipping/packaging/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
  deletePackagingProfile: (id: string) =>
    fetchApi<{ success: boolean; message: string }>(`/shipping/packaging/${id}`, {
      method: 'DELETE',
    }),
  calculateShipping: (data: any) =>
    fetchApi<any>('/shipping/calculate', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  calculateEnterpriseShipping: (data: {
    productId?: string;
    quantity: number;
    destinationPincode?: string;
    packagingProfileId?: string;
    customUnitWeightGrams?: number;
    orderSubtotal?: number;
    deliveryMethod?: 'COURIER' | 'STORE_PICKUP';
    items?: any[];
  }) =>
    fetchApi<any>('/shipping/calculate', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  checkPincodeServiceability: (pincode: string) =>
    fetchApi<any>('/shipping/check-serviceability', {
      method: 'POST',
      body: JSON.stringify({ pincode }),
    }),
  listShippingOrders: (params?: any) => {
    const q = new URLSearchParams();
    if (params?.search) q.set('search', params.search);
    if (params?.pincode) q.set('pincode', params.pincode);
    if (params?.status) q.set('status', params.status);
    if (params?.page) q.set('page', String(params.page));
    if (params?.limit) q.set('limit', String(params.limit));
    return fetchApi<any>(`/shipping/orders?${q.toString()}`);
  },
  getShippingOrders: (params?: {
    search?: string;
    pincode?: string;
    status?: string;
    page?: number;
    limit?: number;
  }) => {
    const q = new URLSearchParams();
    if (params?.search) q.set('search', params.search);
    if (params?.pincode) q.set('pincode', params.pincode);
    if (params?.status) q.set('status', params.status);
    if (params?.page) q.set('page', String(params.page));
    if (params?.limit) q.set('limit', String(params.limit));
    return fetchApi<any>(`/shipping/orders?${q.toString()}`);
  },
  updateShippingOrderStatus: (id: string, data: any) =>
    fetchApi<any>(`/shipping/orders/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
  getShippingReports: () =>
    fetchApi<any>('/shipping/reports'),
  getShippingGstSettings: () =>
    fetchApi<ShippingGstSettings>('/shipping-gst/settings'),
  updateShippingGstSettings: (data: Partial<ShippingGstSettings>) =>
    fetchApi<ShippingGstSettings>('/shipping-gst/settings', {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  listShippingZones: () =>
    fetchApi<any[]>('/shipping/zones'),
  createShippingZone: (data: any) =>
    fetchApi<any>('/shipping/zones', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  updateShippingZone: (id: string, data: any) =>
    fetchApi<any>(`/shipping/zones/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    }),
  deleteShippingZone: (id: string) =>
    fetchApi<{ success: boolean; message: string }>(`/shipping/zones/${id}`, {
      method: 'DELETE',
    }),
  calculateShippingAndTax: (data: {
    subtotal: number;
    postalCode?: string;
    deliveryMethod?: 'COURIER' | 'STORE_PICKUP';
    isInterState?: boolean;
    items?: Array<{
      productId?: string;
      productName?: string;
      quantity: number;
      unitPrice?: number;
      totalPrice?: number;
      weightGrams?: number;
    }>;
    totalQuantity?: number;
    totalWeightKg?: number;
  }) =>
    fetchApi<ShippingTaxCalculationResult>('/shipping-gst/calculate', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  listProductShippingSettings: () =>
    fetchApi<any[]>('/shipping-gst/products'),
  updateProductShippingSettings: (productId: string, data: any) =>
    fetchApi<any>(`/shipping-gst/products/${productId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  batchUpdateCategoryShippingSettings: (data: {
    categoryId?: string;
    productIds?: string[];
    shippingChargeType?: string;
    unitWeightGrams?: number;
    courierCharge?: number;
    perAdditionalQtyRate?: number;
    freeShippingThreshold?: number;
    quantityCourierSlabs?: Array<{ minQty: number; maxQty?: number; charge: number }>;
  }) =>
    fetchApi<{ updatedCount: number; message: string }>('/shipping-gst/products/batch', {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  getInvoice: (idOrNumber: string) =>
    fetchApi<any>(`/invoices/${idOrNumber}`),

  // ==========================================
  // PERSONALIZATION TEMPLATES API
  // ==========================================
  adminListPersonalizationTemplates: (params?: { search?: string; category?: string; isActive?: boolean }) => {
    const q = new URLSearchParams();
    if (params?.search) q.set('search', params.search);
    if (params?.category) q.set('category', params.category);
    if (params?.isActive !== undefined) q.set('isActive', String(params.isActive));
    const qs = q.toString();
    return fetchApi<PersonalizationTemplate[]>(`/admin/personalization-templates${qs ? `?${qs}` : ''}`);
  },
  adminGetPersonalizationTemplate: (id: string) =>
    fetchApi<PersonalizationTemplate>(`/admin/personalization-templates/${id}`),
  adminCreatePersonalizationTemplate: (data: Partial<PersonalizationTemplate>) =>
    fetchApi<PersonalizationTemplate>('/admin/personalization-templates', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  adminUpdatePersonalizationTemplate: (id: string, data: Partial<PersonalizationTemplate>) =>
    fetchApi<PersonalizationTemplate>(`/admin/personalization-templates/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  adminDeletePersonalizationTemplate: (id: string) =>
    fetchApi<{ success: boolean; message: string }>(`/admin/personalization-templates/${id}`, {
      method: 'DELETE',
    }),
  adminDuplicatePersonalizationTemplate: (id: string, newName?: string) =>
    fetchApi<PersonalizationTemplate>(`/admin/personalization-templates/${id}/duplicate`, {
      method: 'POST',
      body: JSON.stringify({ name: newName }),
    }),
  getPublicPersonalizationTemplate: (id: string) =>
    fetchApi<PersonalizationTemplate>(`/catalogue/personalization-templates/${id}`),
  validatePersonalizationPayload: (
    id: string,
    quantity: number,
    payload: PersonalizationPayload,
    productConfigOverride?: any,
  ) =>
    fetchApi<{ isValid: boolean; errors: string[]; sanitized: any }>(
      `/catalogue/personalization-templates/${id}/validate`,
      {
        method: 'POST',
        body: JSON.stringify({ quantity, payload, productConfigOverride }),
      },
    ),
  getItemPersonalizationRecords: (orderId: string, itemId: string) =>
    fetchApi<{
      orderId: string;
      itemId: string;
      productName: string;
      sku: string;
      quantity: number;
      personalizationData: any;
      records: OrderItemPersonalizationRecord[];
    }>(`/admin/orders/${orderId}/items/${itemId}/personalization/records`),

  // Dynamic Header Navigation & Mega Menu
  getPublicNavigation: () =>
    fetchApi<{ menus: ResolvedNavMenu[]; updatedAt?: string }>('/products/navigation'),
  adminGetNavigation: () =>
    fetchApi<AdminNavigationResponse>('/admin/navigation'),
  adminUpdateNavigation: (menus: NavMainMenuConfig[]) =>
    fetchApi<{ menus: NavMainMenuConfig[]; updatedAt?: string }>('/admin/navigation', {
      method: 'PUT',
      body: JSON.stringify({ menus }),
    }),
  adminGetProductNavigation: (productId: string) =>
    fetchApi<ProductNavigationResponse>(`/admin/navigation/product/${productId}`),
  adminSaveProductNavigation: (
    productId: string,
    data: { enabledInNavigation: boolean; assignments: ProductNavAssignmentDto[] },
  ) =>
    fetchApi<ProductNavigationResponse>(`/admin/navigation/product/${productId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),

  // Watch & Buy Video Showcase
  getPublicWatchAndBuy: () =>
    fetchApi<{ enabled: boolean; heading: string; videos: PublicWatchAndBuyVideo[] }>(
      '/products/watch-and-buy',
    ),
  adminGetWatchAndBuy: () =>
    fetchApi<{ enabled: boolean; heading: string; videos: AdminWatchAndBuyVideo[] }>(
      '/admin/watch-and-buy',
    ),
  adminSearchWatchAndBuyProducts: (search?: string, categoryId?: string) => {
    const params = new URLSearchParams();
    if (search) params.set('search', search);
    if (categoryId) params.set('categoryId', categoryId);
    const qs = params.toString();
    return fetchApi<WatchAndBuyProductSummary[]>(
      `/admin/watch-and-buy/products${qs ? `?${qs}` : ''}`,
    );
  },
  adminCreateWatchAndBuyVideo: (data: WatchAndBuyUpsertPayload) =>
    fetchApi<AdminWatchAndBuyVideo>('/admin/watch-and-buy', {
      method: 'POST',
      body: JSON.stringify(data),
    }),
  adminUpdateWatchAndBuyVideo: (id: string, data: WatchAndBuyUpsertPayload) =>
    fetchApi<AdminWatchAndBuyVideo>(`/admin/watch-and-buy/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    }),
  adminDeleteWatchAndBuyVideo: (id: string) =>
    fetchApi<{ success: boolean; id: string }>(`/admin/watch-and-buy/${id}`, {
      method: 'DELETE',
    }),
  adminReorderWatchAndBuyVideos: (orderedIds: string[]) =>
    fetchApi<{ success: boolean }>('/admin/watch-and-buy/reorder', {
      method: 'PATCH',
      body: JSON.stringify({ orderedIds }),
    }),
};

// Types for Personalization System
export type PersonalizationInputType =
  | 'TEXT'
  | 'TEXTAREA'
  | 'NUMBER'
  | 'DATE'
  | 'EMAIL'
  | 'PHONE'
  | 'SELECT';

export type PersonalizationScope = 'PER_ORDER' | 'PER_ITEM';

export interface PersonalizationValidationRules {
  minLength?: number;
  maxLength?: number;
  minValue?: number;
  maxValue?: number;
  pattern?: string;
  allowedExtensions?: string[];
  customMessage?: string;
}

export interface PersonalizationField {
  id?: string;
  templateId?: string;
  name: string;
  code: string;
  inputType: PersonalizationInputType;
  scope: PersonalizationScope;
  isRequired: boolean;
  placeholder?: string | null;
  helperText?: string | null;
  defaultValue?: string | null;
  validationRules?: PersonalizationValidationRules | null;
  options?: Array<{ label: string; value: string }> | null;
  sortOrder?: number;
}

export interface PersonalizationTemplate {
  id: string;
  name: string;
  code: string;
  description?: string | null;
  category?: string | null;
  isActive: boolean;
  fields: PersonalizationField[];
  createdAt: string;
  updatedAt: string;
}

export interface PersonalizationItemEntry {
  itemIndex: number;
  variantCombination?: Record<string, string>;
  values: Record<string, any>;
}

export interface PersonalizationPayload {
  templateId: string;
  templateCode?: string;
  sharedValues: Record<string, any>;
  perItemEntries: PersonalizationItemEntry[];
}

export interface OrderItemPersonalizationRecord {
  id: string;
  orderItemId: string;
  itemIndex: number;
  variantCombination?: Record<string, string> | null;
  fieldValues: Record<string, any>;
  sharedValues?: Record<string, any> | null;
  status: string;
  createdAt: string;
}

// Dynamic Header Navigation & Mega Menu Types
export type NavMenuType = 'ALL_PRODUCTS' | 'MEGA_MENU' | 'CATEGORY_LINK' | 'CUSTOM_LINK';
export type NavBadgePreset =
  | 'NONE'
  | 'POPULAR'
  | 'RECOMMENDED'
  | 'NEW_ARRIVAL'
  | 'BEST_SELLER'
  | 'CUSTOM';

export interface NavMenuItemConfig {
  id: string;
  itemType: 'CATEGORY' | 'PRODUCT' | 'CUSTOM';
  categoryId?: string;
  productId?: string;
  customLabel?: string;
  customHref?: string;
  badgePreset?: NavBadgePreset;
  badgeText?: string;
  badgeBgColor?: string;
  badgeTextColor?: string;
  order: number;
  isActive: boolean;
}

export interface NavMenuGroupConfig {
  id: string;
  title: string;
  column: number;
  order: number;
  isActive: boolean;
  items: NavMenuItemConfig[];
}

export interface NavMainMenuConfig {
  id: string;
  name: string;
  type: NavMenuType;
  categoryId?: string;
  url?: string;
  isActive: boolean;
  order: number;
  groups: NavMenuGroupConfig[];
}

export interface ResolvedNavItem {
  id: string;
  itemType: 'CATEGORY' | 'PRODUCT' | 'CUSTOM';
  label: string;
  href: string;
  productId?: string;
  categoryId?: string;
  badgeText?: string;
  badgeBgColor?: string;
  badgeTextColor?: string;
}

export interface ResolvedNavGroup {
  id: string;
  title: string;
  column: number;
  order: number;
  items: ResolvedNavItem[];
}

export interface ResolvedNavMenu {
  id: string;
  name: string;
  type: NavMenuType;
  href: string;
  categoryId?: string;
  categorySlug?: string;
  groups: ResolvedNavGroup[];
}

export interface AdminNavCategoryOption {
  id: string;
  name: string;
  slug: string;
  parentId?: string | null;
  isActive: boolean;
}

export interface AdminNavProductOption {
  id: string;
  name: string;
  slug: string;
  sku: string;
  categoryId: string;
  status: string;
  isActive: boolean;
}

export interface AdminNavigationResponse {
  menus: NavMainMenuConfig[];
  updatedAt?: string;
  categories: AdminNavCategoryOption[];
  products: AdminNavProductOption[];
}

export interface ProductNavAssignmentDto {
  menuId: string;
  groupId: string;
  order: number;
  customLabel?: string;
  badgePreset?: NavBadgePreset;
  badgeText?: string;
  badgeBgColor?: string;
  badgeTextColor?: string;
  isActive?: boolean;
}

export interface ProductNavigationResponse {
  productId: string;
  enabledInNavigation: boolean;
  assignments: ProductNavAssignmentDto[];
}

// Watch & Buy Types
export type WatchAndBuyPlatform = 'YOUTUBE' | 'INSTAGRAM';

export interface WatchAndBuyProductSummary {
  id: string;
  name: string;
  slug: string;
  sku?: string;
  status?: string;
  isActive?: boolean;
  categoryId?: string;
  categoryName?: string | null;
  imageUrl?: string | null;
  sellingPrice: number;
  originalPrice?: number | null;
  discountPercent?: number | null;
  minQuantity?: number;
}

export interface PublicWatchAndBuyVideo {
  id: string;
  platform: WatchAndBuyPlatform;
  videoUrl: string;
  embedUrl?: string | null;
  externalId?: string | null;
  title?: string | null;
  thumbnailUrl?: string | null;
  displayOrder: number;
  product?: WatchAndBuyProductSummary | null;
}

export interface AdminWatchAndBuyVideo extends PublicWatchAndBuyVideo {
  productId?: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface WatchAndBuyUpsertPayload {
  platform?: WatchAndBuyPlatform;
  videoUrl: string;
  title?: string | null;
  thumbnailUrl?: string | null;
  productId?: string | null;
  displayOrder?: number;
  isActive?: boolean;
}

