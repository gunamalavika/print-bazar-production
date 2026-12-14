export type DeveloperScopeClassification = 'READ_ONLY' | 'TRANSACTIONAL' | 'CUSTOMER_SENSITIVE';

export type DeveloperScopeGroupId =
  | 'CATALOGUE_PRICING'
  | 'CUSTOMER_MANAGEMENT'
  | 'ARTWORK_DESIGN'
  | 'CART_ORDERS'
  | 'PAYMENTS_INVOICES'
  | 'WORKFLOW_DELIVERY'
  | 'AUTOMATION_WEBHOOKS';

export const DEVELOPER_API_SCOPES = [
  // 1. Catalogue & Pricing (V1.0 preserved)
  'categories:read',
  'products:read',
  'pricing:calculate',
  'shipping:calculate',
  'inventory:read',
  'store:read',
  // 2. Customer Management
  'customers:verify',
  'customers:register',
  'customers:profile:read',
  'customers:profile:write',
  'customers:addresses:read',
  'customers:addresses:write',
  // 3. Artwork & Design
  'artwork:upload',
  'artwork:read',
  'design:request',
  'design:approve',
  // 4. Cart & Orders
  'cart:write',
  'orders:read',
  'orders:preview',
  'orders:create',
  'orders:cancel',
  // 5. Payments & Invoices
  'payments:create',
  'payments:read',
  'invoices:read',
  // 6. Workflow & Delivery
  'workflow:read',
  'shipments:read',
  // 7. Automation & Webhooks
  'webhooks:manage',
] as const;

export type DeveloperApiScopeName = (typeof DEVELOPER_API_SCOPES)[number];

export interface DeveloperScopeMetadata {
  scope: DeveloperApiScopeName;
  group: DeveloperScopeGroupId;
  groupLabel: string;
  label: string;
  description: string;
  classification: DeveloperScopeClassification;
  defaultEnabledForNewApps: boolean;
}

export const DEVELOPER_SCOPE_GROUPS: Array<{ id: DeveloperScopeGroupId; label: string; description: string }> = [
  { id: 'CATALOGUE_PRICING', label: 'Catalogue and Pricing', description: 'Read-only product discovery, option validation, pricing, shipping, inventory, and store info' },
  { id: 'CUSTOMER_MANAGEMENT', label: 'Customer Management', description: 'Customer registration, verification, self-profile, and address book' },
  { id: 'ARTWORK_DESIGN', label: 'Artwork and Design', description: 'Private S3 artwork uploads, verification, design briefs, and proof approval' },
  { id: 'CART_ORDERS', label: 'Cart and Orders', description: 'Shopping cart, order preview, confirmed idempotent order creation, and cancellation' },
  { id: 'PAYMENTS_INVOICES', label: 'Payments and Invoices', description: 'Gateway checkout sessions, payment status, balances, and tax invoices' },
  { id: 'WORKFLOW_DELIVERY', label: 'Workflow and Delivery', description: 'Customer-safe production milestones, courier tracking, and delivery estimates' },
  { id: 'AUTOMATION_WEBHOOKS', label: 'Automation and Webhooks', description: 'Signed webhook subscriptions and delivery logs' },
];

export const DEVELOPER_SCOPE_METADATA: DeveloperScopeMetadata[] = [
  // 1. Catalogue & Pricing
  { scope: 'categories:read', group: 'CATALOGUE_PRICING', groupLabel: 'Catalogue and Pricing', label: 'Categories Read', description: 'Read active storefront product categories and category hierarchy', classification: 'READ_ONLY', defaultEnabledForNewApps: true },
  { scope: 'products:read', group: 'CATALOGUE_PRICING', groupLabel: 'Catalogue and Pricing', label: 'Products Read', description: 'Read published product catalogue, option groups, artwork/design requirements, and validate option combinations', classification: 'READ_ONLY', defaultEnabledForNewApps: true },
  { scope: 'pricing:calculate', group: 'CATALOGUE_PRICING', groupLabel: 'Catalogue and Pricing', label: 'Pricing Calculate', description: 'Calculate authoritative non-mutating server-side price quotes including bulk tiers, add-ons, shipping, and GST', classification: 'READ_ONLY', defaultEnabledForNewApps: true },
  { scope: 'shipping:calculate', group: 'CATALOGUE_PRICING', groupLabel: 'Catalogue and Pricing', label: 'Shipping Calculate', description: 'Check pincode courier serviceability and estimate shipping charges and transit times', classification: 'READ_ONLY', defaultEnabledForNewApps: true },
  { scope: 'inventory:read', group: 'CATALOGUE_PRICING', groupLabel: 'Catalogue and Pricing', label: 'Inventory Read', description: 'Check customer-safe product availability (made-to-order vs tracked stock status)', classification: 'READ_ONLY', defaultEnabledForNewApps: true },
  { scope: 'store:read', group: 'CATALOGUE_PRICING', groupLabel: 'Catalogue and Pricing', label: 'Store Info & Policies', description: 'Read verified store business hours, support channels, pickup info, and customer-facing policies', classification: 'READ_ONLY', defaultEnabledForNewApps: true },
  // 2. Customer Management
  { scope: 'customers:verify', group: 'CUSTOMER_MANAGEMENT', groupLabel: 'Customer Management', label: 'Customer Verification', description: 'Authenticate existing customers or verify OTP challenges to issue short-lived customer tokens', classification: 'CUSTOMER_SENSITIVE', defaultEnabledForNewApps: false },
  { scope: 'customers:register', group: 'CUSTOMER_MANAGEMENT', groupLabel: 'Customer Management', label: 'Customer Registration', description: 'Register new customer accounts and issue verified customer sessions', classification: 'TRANSACTIONAL', defaultEnabledForNewApps: false },
  { scope: 'customers:profile:read', group: 'CUSTOMER_MANAGEMENT', groupLabel: 'Customer Management', label: 'Customer Profile Read', description: 'Read verified customer self-profile details', classification: 'CUSTOMER_SENSITIVE', defaultEnabledForNewApps: false },
  { scope: 'customers:profile:write', group: 'CUSTOMER_MANAGEMENT', groupLabel: 'Customer Management', label: 'Customer Profile Write', description: 'Update verified customer self-profile fields', classification: 'TRANSACTIONAL', defaultEnabledForNewApps: false },
  { scope: 'customers:addresses:read', group: 'CUSTOMER_MANAGEMENT', groupLabel: 'Customer Management', label: 'Addresses Read', description: 'List verified customer shipping and billing addresses', classification: 'CUSTOMER_SENSITIVE', defaultEnabledForNewApps: false },
  { scope: 'customers:addresses:write', group: 'CUSTOMER_MANAGEMENT', groupLabel: 'Customer Management', label: 'Addresses Write', description: 'Create and update verified customer shipping and billing addresses', classification: 'TRANSACTIONAL', defaultEnabledForNewApps: false },
  // 3. Artwork & Design
  { scope: 'artwork:upload', group: 'ARTWORK_DESIGN', groupLabel: 'Artwork and Design', label: 'Artwork Upload & Verify', description: 'Generate presigned S3 upload URLs, verify binary file content/resolution, and attach artwork', classification: 'TRANSACTIONAL', defaultEnabledForNewApps: false },
  { scope: 'artwork:read', group: 'ARTWORK_DESIGN', groupLabel: 'Artwork and Design', label: 'Artwork & Proof Read', description: 'Read customer artwork review status and authorized temporary download URLs', classification: 'CUSTOMER_SENSITIVE', defaultEnabledForNewApps: false },
  { scope: 'design:request', group: 'ARTWORK_DESIGN', groupLabel: 'Artwork and Design', label: 'Design Service Request', description: 'Submit customer design briefs and attach reference images', classification: 'TRANSACTIONAL', defaultEnabledForNewApps: false },
  { scope: 'design:approve', group: 'ARTWORK_DESIGN', groupLabel: 'Artwork and Design', label: 'Design Proof Approval', description: 'Approve specific proof versions or request design revisions with explicit customer authorization', classification: 'TRANSACTIONAL', defaultEnabledForNewApps: false },
  // 4. Cart & Orders
  { scope: 'cart:write', group: 'CART_ORDERS', groupLabel: 'Cart and Orders', label: 'Shopping Cart Management', description: 'Create, update, validate, and calculate totals for customer shopping carts', classification: 'TRANSACTIONAL', defaultEnabledForNewApps: false },
  { scope: 'orders:read', group: 'CART_ORDERS', groupLabel: 'Cart and Orders', label: 'Orders Read', description: 'Read ownership-verified, customer-safe order history and order status', classification: 'CUSTOMER_SENSITIVE', defaultEnabledForNewApps: false },
  { scope: 'orders:preview', group: 'CART_ORDERS', groupLabel: 'Cart and Orders', label: 'Order Preview', description: 'Generate server-authoritative order preview with confirmation hash', classification: 'READ_ONLY', defaultEnabledForNewApps: false },
  { scope: 'orders:create', group: 'CART_ORDERS', groupLabel: 'Cart and Orders', label: 'Order Create', description: 'Commit confirmed order previews into ERP orders with atomic idempotency', classification: 'TRANSACTIONAL', defaultEnabledForNewApps: false },
  { scope: 'orders:cancel', group: 'CART_ORDERS', groupLabel: 'Cart and Orders', label: 'Order Cancel Request', description: 'Request pre-production order cancellation following store cancellation policy', classification: 'TRANSACTIONAL', defaultEnabledForNewApps: false },
  // 5. Payments & Invoices
  { scope: 'payments:create', group: 'PAYMENTS_INVOICES', groupLabel: 'Payments and Invoices', label: 'Payment Session Create', description: 'Create Razorpay checkout/payment sessions (never marks orders paid directly)', classification: 'TRANSACTIONAL', defaultEnabledForNewApps: false },
  { scope: 'payments:read', group: 'PAYMENTS_INVOICES', groupLabel: 'Payments and Invoices', label: 'Payment Status Read', description: 'Retrieve payment status, paid amounts, and outstanding balances', classification: 'CUSTOMER_SENSITIVE', defaultEnabledForNewApps: false },
  { scope: 'invoices:read', group: 'PAYMENTS_INVOICES', groupLabel: 'Payments and Invoices', label: 'Invoices Read', description: 'Retrieve and download authorized GST tax invoices', classification: 'CUSTOMER_SENSITIVE', defaultEnabledForNewApps: false },
  // 6. Workflow & Delivery
  { scope: 'workflow:read', group: 'WORKFLOW_DELIVERY', groupLabel: 'Workflow and Delivery', label: 'Production Progress Read', description: 'Read customer-safe production milestones and artwork approval progress', classification: 'CUSTOMER_SENSITIVE', defaultEnabledForNewApps: false },
  { scope: 'shipments:read', group: 'WORKFLOW_DELIVERY', groupLabel: 'Workflow and Delivery', label: 'Shipment Tracking Read', description: 'Read courier details, AWB numbers, tracking URLs, and delivery estimates', classification: 'CUSTOMER_SENSITIVE', defaultEnabledForNewApps: false },
  // 7. Automation & Webhooks
  { scope: 'webhooks:manage', group: 'AUTOMATION_WEBHOOKS', groupLabel: 'Automation and Webhooks', label: 'Webhook Management', description: 'Register, update, and inspect signed webhook subscriptions and delivery logs', classification: 'TRANSACTIONAL', defaultEnabledForNewApps: false },
];

export const DEVELOPER_SCOPE_DESCRIPTIONS: Record<DeveloperApiScopeName, string> = DEVELOPER_SCOPE_METADATA.reduce(
  (acc, item) => {
    acc[item.scope] = item.description;
    return acc;
  },
  {} as Record<DeveloperApiScopeName, string>,
);

export const DEVELOPER_WEBHOOK_EVENTS = [
  'order.created',
  'payment.confirmed',
  'artwork.received',
  'artwork.rejected',
  'design.proof_ready',
  'order.in_production',
  'order.dispatched',
  'order.delivered',
  'order.on_hold',
  'product.updated',
] as const;

export type DeveloperWebhookEventName = (typeof DEVELOPER_WEBHOOK_EVENTS)[number];

export interface DeveloperCapabilityDefinition {
  operationId: string;
  name: string;
  description: string;
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  path: string;
  requiredScopes: DeveloperApiScopeName[];
  requiresCustomerSession?: boolean;
  requiresConfirmation?: boolean;
  requiresIdempotencyKey?: boolean;
  mutatesBusinessState: boolean;
  schemaRef: string;
}

export const DEVELOPER_CAPABILITIES: DeveloperCapabilityDefinition[] = [
  // Discovery
  { operationId: 'getConnectionStatus', name: 'Connection Status', description: 'Verify API credentials, environment, assigned scopes, and server timestamp', method: 'GET', path: '/api/v1/developer/connection', requiredScopes: [], mutatesBusinessState: false, schemaRef: '#/components/schemas/DeveloperConnectionResponseDto' },
  { operationId: 'getCapabilities', name: 'Capability Discovery', description: 'List authorized operations, endpoints, required scopes, and schema references for this application', method: 'GET', path: '/api/v1/developer/capabilities', requiredScopes: [], mutatesBusinessState: false, schemaRef: '#/components/schemas/DeveloperCapabilitiesResponseDto' },
  // Catalogue & Pricing (V1.0)
  { operationId: 'listCatalogCategories', name: 'List Product Categories', description: 'Retrieve active storefront product categories and published product counts', method: 'GET', path: '/api/v1/developer/catalog/categories', requiredScopes: ['categories:read'], mutatesBusinessState: false, schemaRef: '#/components/schemas/DeveloperCategoryListResponseDto' },
  { operationId: 'listCatalogProducts', name: 'Search & List Products', description: 'Retrieve paginated customer-visible published products with search, category, and updatedSince filters', method: 'GET', path: '/api/v1/developer/catalog/products', requiredScopes: ['products:read'], mutatesBusinessState: false, schemaRef: '#/components/schemas/DeveloperProductListResponseDto' },
  { operationId: 'getCatalogProductDetail', name: 'Get Product Details & Option Schema', description: 'Retrieve full customer-visible product specification, option groups, artwork/design requirements, and configuration rules', method: 'GET', path: '/api/v1/developer/catalog/products/{id}', requiredScopes: ['products:read'], mutatesBusinessState: false, schemaRef: '#/components/schemas/DeveloperProductDetailDto' },
  { operationId: 'validateCatalogOptions', name: 'Validate Product Option Configuration', description: 'Evaluate product configuration rules to verify option compatibility, defaults, and conditional charges', method: 'POST', path: '/api/v1/developer/catalog/validate-options', requiredScopes: ['products:read'], mutatesBusinessState: false, schemaRef: '#/components/schemas/DeveloperValidateOptionsResponseDto' },
  { operationId: 'calculateDynamicQuote', name: 'Calculate Authoritative Price Quote', description: 'Calculate server-side pricing for single or multi-variant configurations with bulk tiers, add-ons, shipping estimate, and GST', method: 'POST', path: '/api/v1/developer/pricing/quote', requiredScopes: ['pricing:calculate'], mutatesBusinessState: false, schemaRef: '#/components/schemas/DeveloperQuoteResponseDto' },
  { operationId: 'checkShippingServiceability', name: 'Check Pincode Serviceability', description: 'Verify 6-digit Indian PIN code courier serviceability and estimated transit days', method: 'POST', path: '/api/v1/developer/shipping/serviceability', requiredScopes: ['shipping:calculate'], mutatesBusinessState: false, schemaRef: '#/components/schemas/DeveloperServiceabilityResponseDto' },
  { operationId: 'estimateShipping', name: 'Estimate Shipping Charges & Transit Time', description: 'Calculate weight/volumetric shipping cost, free shipping eligibility, and transit estimate', method: 'POST', path: '/api/v1/developer/shipping/estimate', requiredScopes: ['shipping:calculate'], mutatesBusinessState: false, schemaRef: '#/components/schemas/DeveloperShippingEstimateResponseDto' },
  { operationId: 'getProductInventoryAvailability', name: 'Check Product Availability', description: 'Retrieve customer-safe availability status (made-to-order, in-stock, low-stock, out-of-stock, unavailable)', method: 'GET', path: '/api/v1/developer/inventory/{productId}', requiredScopes: ['inventory:read'], mutatesBusinessState: false, schemaRef: '#/components/schemas/DeveloperInventoryResponseDto' },
  { operationId: 'getStoreInfo', name: 'Get Store & Support Information', description: 'Retrieve verified business hours, support channels, and factory/store pickup information', method: 'GET', path: '/api/v1/developer/store/info', requiredScopes: ['store:read'], mutatesBusinessState: false, schemaRef: '#/components/schemas/DeveloperStoreInfoResponseDto' },
  { operationId: 'getStorePolicies', name: 'Get Store Policies', description: 'Retrieve verified customer-facing policies (returns, shipping, cancellation, artwork) or explicit unavailable status', method: 'GET', path: '/api/v1/developer/store/policies', requiredScopes: ['store:read'], mutatesBusinessState: false, schemaRef: '#/components/schemas/DeveloperStorePoliciesResponseDto' },
  // Customer Auth & Management
  { operationId: 'requestCustomerOtp', name: 'Request Customer Verification OTP', description: 'Initiate an enumeration-resistant OTP challenge via approved SMS/WhatsApp provider', method: 'POST', path: '/api/v1/developer/auth/otp/request', requiredScopes: ['customers:verify'], mutatesBusinessState: false, schemaRef: '#/components/schemas/DeveloperOtpRequestResponseDto' },
  { operationId: 'verifyCustomerOtp', name: 'Verify Customer OTP', description: 'Verify OTP challenge and issue a short-lived, application-bound customer session token', method: 'POST', path: '/api/v1/developer/auth/otp/verify', requiredScopes: ['customers:verify'], mutatesBusinessState: false, schemaRef: '#/components/schemas/DeveloperOtpVerifyResponseDto' },
  { operationId: 'registerCustomer', name: 'Register Customer', description: 'Register a new customer account and obtain a verified short-lived customer session token', method: 'POST', path: '/api/v1/developer/customers/register', requiredScopes: ['customers:register'], mutatesBusinessState: true, schemaRef: '#/components/schemas/DeveloperCustomerSessionResponseDto' },
  { operationId: 'loginCustomer', name: 'Authenticate Existing Customer', description: 'Authenticate an existing customer with email/phone and password to issue a short-lived application-bound customer token', method: 'POST', path: '/api/v1/developer/auth/customer/login', requiredScopes: ['customers:verify'], mutatesBusinessState: false, schemaRef: '#/components/schemas/DeveloperCustomerSessionResponseDto' },
  { operationId: 'logoutCustomer', name: 'Revoke Customer Session', description: 'Revoke the active customer session token', method: 'POST', path: '/api/v1/developer/auth/customer/logout', requiredScopes: ['customers:verify'], requiresCustomerSession: true, mutatesBusinessState: true, schemaRef: '#/components/schemas/DeveloperGenericSuccessDto' },
  { operationId: 'getCustomerProfile', name: 'Get Customer Profile', description: 'Retrieve verified customer self-profile', method: 'GET', path: '/api/v1/developer/customers/me', requiredScopes: ['customers:profile:read'], requiresCustomerSession: true, mutatesBusinessState: false, schemaRef: '#/components/schemas/DeveloperCustomerProfileDto' },
  { operationId: 'updateCustomerProfile', name: 'Update Customer Profile', description: 'Update verified customer self-profile', method: 'PATCH', path: '/api/v1/developer/customers/me', requiredScopes: ['customers:profile:write'], requiresCustomerSession: true, mutatesBusinessState: true, schemaRef: '#/components/schemas/DeveloperCustomerProfileDto' },
  { operationId: 'listCustomerAddresses', name: 'List Customer Addresses', description: 'List verified customer shipping and billing addresses', method: 'GET', path: '/api/v1/developer/customers/me/addresses', requiredScopes: ['customers:addresses:read'], requiresCustomerSession: true, mutatesBusinessState: false, schemaRef: '#/components/schemas/DeveloperAddressListDto' },
  { operationId: 'createCustomerAddress', name: 'Create Customer Address', description: 'Add a shipping or billing address for the verified customer', method: 'POST', path: '/api/v1/developer/customers/me/addresses', requiredScopes: ['customers:addresses:write'], requiresCustomerSession: true, mutatesBusinessState: true, schemaRef: '#/components/schemas/DeveloperAddressDto' },
  { operationId: 'updateCustomerAddress', name: 'Update Customer Address', description: 'Update an existing owned shipping or billing address', method: 'PATCH', path: '/api/v1/developer/customers/me/addresses/{addressId}', requiredScopes: ['customers:addresses:write'], requiresCustomerSession: true, mutatesBusinessState: true, schemaRef: '#/components/schemas/DeveloperAddressDto' },
  // Artwork & File Quarantine
  { operationId: 'presignArtworkUpload', name: 'Presign Private S3 Artwork Upload', description: 'Create quarantined upload record and obtain short-lived presigned S3 PUT URL', method: 'POST', path: '/api/v1/developer/artwork/uploads/presign', requiredScopes: ['artwork:upload'], requiresCustomerSession: true, mutatesBusinessState: true, schemaRef: '#/components/schemas/DeveloperUploadPresignResponseDto' },
  { operationId: 'completeArtworkUpload', name: 'Verify & Complete Artwork Upload', description: 'Validate binary magic bytes, file size, and megapixel resolution before promoting quarantined upload to VERIFIED', method: 'POST', path: '/api/v1/developer/artwork/uploads/{uploadId}/complete', requiredScopes: ['artwork:upload'], requiresCustomerSession: true, mutatesBusinessState: true, schemaRef: '#/components/schemas/DeveloperUploadAssetDto' },
  { operationId: 'getArtworkUploadDownloadUrl', name: 'Get Temporary Artwork Download URL', description: 'Generate ownership-verified short-lived S3 GET URL for a verified upload', method: 'GET', path: '/api/v1/developer/artwork/uploads/{uploadId}/download-url', requiredScopes: ['artwork:read'], requiresCustomerSession: true, mutatesBusinessState: false, schemaRef: '#/components/schemas/DeveloperSignedUrlResponseDto' },
  // Shopping Cart
  { operationId: 'getCart', name: 'Get Customer Cart', description: 'Retrieve or initialize active customer cart with authoritative totals', method: 'GET', path: '/api/v1/developer/cart', requiredScopes: ['cart:write'], requiresCustomerSession: true, mutatesBusinessState: false, schemaRef: '#/components/schemas/DeveloperCartResponseDto' },
  { operationId: 'addCartItem', name: 'Add Item to Cart', description: 'Add configured product, variants, verified artwork uploads, and design service selections to cart', method: 'POST', path: '/api/v1/developer/cart/items', requiredScopes: ['cart:write'], requiresCustomerSession: true, mutatesBusinessState: true, schemaRef: '#/components/schemas/DeveloperCartResponseDto' },
  { operationId: 'updateCartItem', name: 'Update Cart Item', description: 'Update quantity, options, variants, artwork, or design brief for a cart item', method: 'PATCH', path: '/api/v1/developer/cart/items/{itemId}', requiredScopes: ['cart:write'], requiresCustomerSession: true, mutatesBusinessState: true, schemaRef: '#/components/schemas/DeveloperCartResponseDto' },
  { operationId: 'removeCartItem', name: 'Remove Cart Item', description: 'Remove an item from the customer cart', method: 'DELETE', path: '/api/v1/developer/cart/items/{itemId}', requiredScopes: ['cart:write'], requiresCustomerSession: true, mutatesBusinessState: true, schemaRef: '#/components/schemas/DeveloperCartResponseDto' },
  { operationId: 'validateCart', name: 'Validate Cart & Calculate Totals', description: 'Validate all cart items, options, artwork completeness, inventory, and authoritative totals', method: 'POST', path: '/api/v1/developer/cart/validate', requiredScopes: ['cart:write'], requiresCustomerSession: true, mutatesBusinessState: false, schemaRef: '#/components/schemas/DeveloperCartValidationResponseDto' },
  // Order Preview, Creation & Lifecycle
  { operationId: 'previewOrder', name: 'Generate Server-Authoritative Order Preview', description: 'Generate immutable order preview with final payable amount and confirmationHash (valid 15 minutes)', method: 'POST', path: '/api/v1/developer/orders/preview', requiredScopes: ['orders:preview'], requiresCustomerSession: true, mutatesBusinessState: false, schemaRef: '#/components/schemas/DeveloperOrderPreviewResponseDto' },
  { operationId: 'createConfirmedOrder', name: 'Create Confirmed Order (Idempotent)', description: 'Commit a customer-confirmed preview into a real ERP order via OrdersService. Requires Idempotency-Key header and explicit customer confirmation bound to confirmationHash.', method: 'POST', path: '/api/v1/developer/orders', requiredScopes: ['orders:create'], requiresCustomerSession: true, requiresConfirmation: true, requiresIdempotencyKey: true, mutatesBusinessState: true, schemaRef: '#/components/schemas/DeveloperOrderDetailResponseDto' },
  { operationId: 'listVerifiedCustomerOrders', name: 'List Verified Customer Orders', description: 'List customer-safe order summaries for the customer bound to X-Customer-Token', method: 'GET', path: '/api/v1/developer/orders', requiredScopes: ['orders:read'], requiresCustomerSession: true, mutatesBusinessState: false, schemaRef: '#/components/schemas/DeveloperOrderListResponseDto' },
  { operationId: 'getVerifiedCustomerOrder', name: 'Get Verified Customer Order Status', description: 'Retrieve ownership-verified, customer-safe order status, artwork status, payment summary, and shipment tracking', method: 'GET', path: '/api/v1/developer/orders/{orderNumber}', requiredScopes: ['orders:read'], requiresCustomerSession: true, mutatesBusinessState: false, schemaRef: '#/components/schemas/DeveloperOrderDetailResponseDto' },
  { operationId: 'getOrderProductionProgress', name: 'Get Order Production Progress', description: 'Retrieve customer-safe production stage, workflow timeline, and artwork status', method: 'GET', path: '/api/v1/developer/orders/{orderNumber}/progress', requiredScopes: ['workflow:read'], requiresCustomerSession: true, mutatesBusinessState: false, schemaRef: '#/components/schemas/DeveloperOrderProgressDto' },
  { operationId: 'getOrderShipmentTracking', name: 'Get Shipment & Courier Tracking', description: 'Retrieve courier details, AWB number, tracking URL, and delivery estimates', method: 'GET', path: '/api/v1/developer/orders/{orderNumber}/shipment', requiredScopes: ['shipments:read'], requiresCustomerSession: true, mutatesBusinessState: false, schemaRef: '#/components/schemas/DeveloperShipmentTrackingDto' },
  { operationId: 'cancelOrder', name: 'Request Pre-Production Order Cancellation', description: 'Cancel an owned order before production begins (enforces existing cancellation policy)', method: 'POST', path: '/api/v1/developer/orders/{orderNumber}/cancel', requiredScopes: ['orders:cancel'], requiresCustomerSession: true, requiresConfirmation: true, mutatesBusinessState: true, schemaRef: '#/components/schemas/DeveloperOrderDetailResponseDto' },
  // Design & Proof Approval
  { operationId: 'submitDesignBrief', name: 'Submit Design Brief & References', description: 'Attach customer design brief and verified reference files to an owned order', method: 'POST', path: '/api/v1/developer/orders/{orderNumber}/design-brief', requiredScopes: ['design:request'], requiresCustomerSession: true, mutatesBusinessState: true, schemaRef: '#/components/schemas/DeveloperGenericSuccessDto' },
  { operationId: 'getOrderArtworkStatus', name: 'Get Order Artwork & Proofs', description: 'Retrieve artwork review status, proof versions, and authorized proof URLs', method: 'GET', path: '/api/v1/developer/orders/{orderNumber}/artwork', requiredScopes: ['artwork:read'], requiresCustomerSession: true, mutatesBusinessState: false, schemaRef: '#/components/schemas/DeveloperOrderArtworkResponseDto' },
  { operationId: 'approveDesignProof', name: 'Approve Design Proof Version', description: 'Digitally sign off a specific proof version with explicit customer authorization', method: 'POST', path: '/api/v1/developer/orders/{orderNumber}/proofs/{artworkVersionId}/approve', requiredScopes: ['design:approve'], requiresCustomerSession: true, requiresConfirmation: true, mutatesBusinessState: true, schemaRef: '#/components/schemas/DeveloperGenericSuccessDto' },
  { operationId: 'requestDesignRevision', name: 'Request Design Revision', description: 'Request changes to a specific proof version with revision feedback', method: 'POST', path: '/api/v1/developer/orders/{orderNumber}/proofs/{artworkVersionId}/revision', requiredScopes: ['design:approve'], requiresCustomerSession: true, mutatesBusinessState: true, schemaRef: '#/components/schemas/DeveloperGenericSuccessDto' },
  // Payments & Invoices
  { operationId: 'createPaymentSession', name: 'Create Payment Checkout Session', description: 'Initialize Razorpay checkout order/session via PaymentsService (never exposes gateway secret)', method: 'POST', path: '/api/v1/developer/orders/{orderNumber}/payments/session', requiredScopes: ['payments:create'], requiresCustomerSession: true, mutatesBusinessState: true, schemaRef: '#/components/schemas/DeveloperPaymentSessionResponseDto' },
  { operationId: 'getOrderPayments', name: 'Get Payment Status & Balance', description: 'Retrieve payment status, paid amount, outstanding balance, and sanitized transactions', method: 'GET', path: '/api/v1/developer/orders/{orderNumber}/payments', requiredScopes: ['payments:read'], requiresCustomerSession: true, mutatesBusinessState: false, schemaRef: '#/components/schemas/DeveloperPaymentStatusResponseDto' },
  { operationId: 'listOrderInvoices', name: 'List Order Tax Invoices', description: 'List authorized GST tax invoices for an owned order', method: 'GET', path: '/api/v1/developer/orders/{orderNumber}/invoices', requiredScopes: ['invoices:read'], requiresCustomerSession: true, mutatesBusinessState: false, schemaRef: '#/components/schemas/DeveloperInvoiceListDto' },
  { operationId: 'getInvoiceDetail', name: 'Get Authorized Tax Invoice', description: 'Retrieve ownership-verified GST tax invoice details and download reference', method: 'GET', path: '/api/v1/developer/invoices/{invoiceNumber}', requiredScopes: ['invoices:read'], requiresCustomerSession: true, mutatesBusinessState: false, schemaRef: '#/components/schemas/DeveloperInvoiceDetailDto' },
  // Webhooks
  { operationId: 'listWebhooks', name: 'List Webhook Subscriptions', description: 'List webhook endpoints configured for this application', method: 'GET', path: '/api/v1/developer/webhooks', requiredScopes: ['webhooks:manage'], mutatesBusinessState: false, schemaRef: '#/components/schemas/DeveloperWebhookListDto' },
  { operationId: 'createWebhook', name: 'Create Webhook Subscription', description: 'Register an SSRF-validated HTTPS webhook endpoint and receive a one-time HMAC signing secret', method: 'POST', path: '/api/v1/developer/webhooks', requiredScopes: ['webhooks:manage'], mutatesBusinessState: true, schemaRef: '#/components/schemas/DeveloperWebhookCreateResponseDto' },
  { operationId: 'updateWebhook', name: 'Update Webhook Subscription', description: 'Update webhook URL, subscribed events, or active state', method: 'PATCH', path: '/api/v1/developer/webhooks/{webhookId}', requiredScopes: ['webhooks:manage'], mutatesBusinessState: true, schemaRef: '#/components/schemas/DeveloperWebhookDto' },
  { operationId: 'deleteWebhook', name: 'Delete Webhook Subscription', description: 'Delete a webhook subscription', method: 'DELETE', path: '/api/v1/developer/webhooks/{webhookId}', requiredScopes: ['webhooks:manage'], mutatesBusinessState: true, schemaRef: '#/components/schemas/DeveloperGenericSuccessDto' },
  { operationId: 'listWebhookDeliveries', name: 'List Webhook Deliveries', description: 'Inspect durable webhook delivery attempts, HTTP statuses, and retries', method: 'GET', path: '/api/v1/developer/webhooks/{webhookId}/deliveries', requiredScopes: ['webhooks:manage'], mutatesBusinessState: false, schemaRef: '#/components/schemas/DeveloperWebhookDeliveryListDto' },
];

export function resolveDeveloperApiBaseUrl(): {
  apiBaseUrl: string;
  origin: string;
  isConfigured: boolean;
  isLegacyRailwayBlocked: boolean;
} {
  const candidates = [
    process.env.DEVELOPER_PUBLIC_API_BASE_URL,
    process.env.PUBLIC_API_BASE_URL,
    process.env.API_PUBLIC_URL,
  ]
    .map((v) => (v || '').trim())
    .filter(Boolean);

  for (const raw of candidates) {
    if (/railway\.app/i.test(raw)) {
      continue;
    }
    const clean = raw.replace(/\/+$/, '');
    const apiBaseUrl = clean.endsWith('/api/v1') ? clean : `${clean}/api/v1`;
    const origin = apiBaseUrl.replace(/\/api\/v1$/, '');
    return { apiBaseUrl, origin, isConfigured: true, isLegacyRailwayBlocked: true };
  }

  const port = Number(process.env.PORT) || 4000;
  const fallbackOrigin =
    process.env.NODE_ENV === 'production'
      ? 'https://api.printbazaar.com'
      : `http://localhost:${port}`;
  return {
    apiBaseUrl: `${fallbackOrigin}/api/v1`,
    origin: fallbackOrigin,
    isConfigured: process.env.NODE_ENV !== 'production',
    isLegacyRailwayBlocked: true,
  };
}
