import { buildApiUrl } from './api';

async function adminDevFetch<T = any>(path: string, init: RequestInit = {}): Promise<T> {
  const token =
    typeof window !== 'undefined'
      ? localStorage.getItem('pb2_token') || localStorage.getItem('pb_auth_token')
      : null;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...((init.headers as Record<string, string>) || {}),
  };

  const url = buildApiUrl(path);
  const res = await fetch(url, { ...init, headers });
  const text = await res.text();
  let json: any = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    json = { message: text };
  }

  if (!res.ok) {
    const msg =
      (Array.isArray(json?.message) ? json.message.join(', ') : json?.message) ||
      json?.error?.message ||
      json?.error ||
      `Request failed (${res.status})`;
    throw new Error(msg);
  }
  return json as T;
}

export type ScopeClassification = 'READ_ONLY' | 'TRANSACTIONAL' | 'CUSTOMER_SENSITIVE';

export interface DeveloperScopeGroup {
  id: string;
  label: string;
  scopes: Array<{
    scope: string;
    label: string;
    desc: string;
    classification: ScopeClassification;
  }>;
}

export const DEVELOPER_SCOPE_GROUPS: DeveloperScopeGroup[] = [
  {
    id: 'CATALOGUE_PRICING',
    label: 'Catalogue and Pricing',
    scopes: [
      { scope: 'categories:read', label: 'Categories Read', desc: 'List active storefront categories', classification: 'READ_ONLY' },
      { scope: 'products:read', label: 'Products Read', desc: 'Search products, option schemas & validate combinations', classification: 'READ_ONLY' },
      { scope: 'pricing:calculate', label: 'Pricing Calculate', desc: 'Authoritative non-mutating server-side price quotes', classification: 'READ_ONLY' },
      { scope: 'shipping:calculate', label: 'Shipping Calculate', desc: 'Pincode serviceability & shipping estimates', classification: 'READ_ONLY' },
      { scope: 'inventory:read', label: 'Inventory Read', desc: 'Customer-safe stock & made-to-order availability', classification: 'READ_ONLY' },
      { scope: 'store:read', label: 'Store Info & Policies', desc: 'Business hours, support channels, pickup & policies', classification: 'READ_ONLY' },
    ],
  },
  {
    id: 'CUSTOMER_MANAGEMENT',
    label: 'Customer Management',
    scopes: [
      { scope: 'customers:verify', label: 'Customer Verification', desc: 'OTP verification & customer login session tokens', classification: 'CUSTOMER_SENSITIVE' },
      { scope: 'customers:register', label: 'Customer Registration', desc: 'Register new customer accounts', classification: 'TRANSACTIONAL' },
      { scope: 'customers:profile:read', label: 'Customer Profile Read', desc: 'Read verified customer self-profile', classification: 'CUSTOMER_SENSITIVE' },
      { scope: 'customers:profile:write', label: 'Customer Profile Write', desc: 'Update verified customer self-profile', classification: 'TRANSACTIONAL' },
      { scope: 'customers:addresses:read', label: 'Addresses Read', desc: 'List verified customer addresses', classification: 'CUSTOMER_SENSITIVE' },
      { scope: 'customers:addresses:write', label: 'Addresses Write', desc: 'Create & update verified customer addresses', classification: 'TRANSACTIONAL' },
    ],
  },
  {
    id: 'ARTWORK_DESIGN',
    label: 'Artwork and Design',
    scopes: [
      { scope: 'artwork:upload', label: 'Artwork Upload & Verify', desc: 'Presign S3 upload, magic-byte verify & attach artwork', classification: 'TRANSACTIONAL' },
      { scope: 'artwork:read', label: 'Artwork & Proof Read', desc: 'Read artwork status & temporary signed download URLs', classification: 'CUSTOMER_SENSITIVE' },
      { scope: 'design:request', label: 'Design Service Request', desc: 'Submit design briefs & attach reference images', classification: 'TRANSACTIONAL' },
      { scope: 'design:approve', label: 'Design Proof Approval', desc: 'Approve proof versions or request design revisions', classification: 'TRANSACTIONAL' },
    ],
  },
  {
    id: 'CART_ORDERS',
    label: 'Cart and Orders',
    scopes: [
      { scope: 'cart:write', label: 'Shopping Cart Management', desc: 'Create, update, validate & total customer carts', classification: 'TRANSACTIONAL' },
      { scope: 'orders:read', label: 'Orders Read', desc: 'Read ownership-verified order history & status', classification: 'CUSTOMER_SENSITIVE' },
      { scope: 'orders:preview', label: 'Order Preview', desc: 'Generate server-authoritative order preview & hash', classification: 'READ_ONLY' },
      { scope: 'orders:create', label: 'Order Create', desc: 'Commit confirmed previews into ERP orders (idempotent)', classification: 'TRANSACTIONAL' },
      { scope: 'orders:cancel', label: 'Order Cancel Request', desc: 'Request pre-production cancellation', classification: 'TRANSACTIONAL' },
    ],
  },
  {
    id: 'PAYMENTS_INVOICES',
    label: 'Payments and Invoices',
    scopes: [
      { scope: 'payments:create', label: 'Payment Session Create', desc: 'Create Razorpay checkout session (no manual mark-paid)', classification: 'TRANSACTIONAL' },
      { scope: 'payments:read', label: 'Payment Status Read', desc: 'Read payment status & outstanding balance', classification: 'CUSTOMER_SENSITIVE' },
      { scope: 'invoices:read', label: 'Invoices Read', desc: 'Retrieve & download authorized GST tax invoices', classification: 'CUSTOMER_SENSITIVE' },
    ],
  },
  {
    id: 'WORKFLOW_DELIVERY',
    label: 'Workflow and Delivery',
    scopes: [
      { scope: 'workflow:read', label: 'Production Progress Read', desc: 'Read customer-safe production milestones', classification: 'CUSTOMER_SENSITIVE' },
      { scope: 'shipments:read', label: 'Shipment Tracking Read', desc: 'Read courier AWB, tracking URL & delivery estimates', classification: 'CUSTOMER_SENSITIVE' },
    ],
  },
  {
    id: 'AUTOMATION_WEBHOOKS',
    label: 'Automation and Webhooks',
    scopes: [
      { scope: 'webhooks:manage', label: 'Webhook Management', desc: 'Manage signed webhook subscriptions & delivery logs', classification: 'TRANSACTIONAL' },
    ],
  },
];

export const DEVELOPER_SCOPES_LIST = DEVELOPER_SCOPE_GROUPS.flatMap((g) => g.scopes);

export const DEVELOPER_WEBHOOK_EVENTS_LIST = [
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

export const developerAdminApi = {
  getOverview: () => adminDevFetch('/admin/developers/overview'),
  getScopeCatalog: () => adminDevFetch('/admin/developers/scopes'),

  listApplications: () => adminDevFetch('/admin/developers/applications'),
  createApplication: (body: any) =>
    adminDevFetch('/admin/developers/applications', { method: 'POST', body: JSON.stringify(body) }),
  updateApplication: (id: string, body: any) =>
    adminDevFetch(`/admin/developers/applications/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  suspendApplication: (id: string) =>
    adminDevFetch(`/admin/developers/applications/${id}/suspend`, { method: 'POST' }),
  activateApplication: (id: string) =>
    adminDevFetch(`/admin/developers/applications/${id}/activate`, { method: 'POST' }),
  revokeApplication: (id: string) =>
    adminDevFetch(`/admin/developers/applications/${id}/revoke`, { method: 'POST' }),

  listCredentials: (applicationId?: string) =>
    adminDevFetch(`/admin/developers/credentials${applicationId ? `?applicationId=${encodeURIComponent(applicationId)}` : ''}`),
  generateCredential: (applicationId: string, body: { name?: string; expiresAt?: string }) =>
    adminDevFetch(`/admin/developers/applications/${applicationId}/credentials`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  rotateCredential: (credentialId: string, body: { expiresAt?: string; revokePrevious?: boolean }) =>
    adminDevFetch(`/admin/developers/credentials/${credentialId}/rotate`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  revokeCredential: (credentialId: string) =>
    adminDevFetch(`/admin/developers/credentials/${credentialId}`, { method: 'DELETE' }),

  listWebhooks: (applicationId?: string) =>
    adminDevFetch(`/admin/developers/webhooks${applicationId ? `?applicationId=${encodeURIComponent(applicationId)}` : ''}`),
  createWebhook: (applicationId: string, body: { url: string; description?: string; events: string[] }) =>
    adminDevFetch(`/admin/developers/applications/${applicationId}/webhooks`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updateWebhook: (webhookId: string, body: any) =>
    adminDevFetch(`/admin/developers/webhooks/${webhookId}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),
  deleteWebhook: (webhookId: string) =>
    adminDevFetch(`/admin/developers/webhooks/${webhookId}`, { method: 'DELETE' }),
  listWebhookDeliveries: (params: Record<string, string | number | undefined>) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '') qs.set(k, String(v));
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return adminDevFetch(`/admin/developers/webhooks/deliveries${suffix}`);
  },

  executeExplorer: (body: any) =>
    adminDevFetch('/admin/developers/explorer/execute', { method: 'POST', body: JSON.stringify(body) }),

  getDocsBundle: () => adminDevFetch('/admin/developers/docs'),
  getOpenApiSpec: () => adminDevFetch('/admin/developers/docs/openapi'),
  getPostmanCollection: () => adminDevFetch('/admin/developers/docs/postman'),
  getAiTools: () => adminDevFetch('/admin/developers/docs/ai-tools'),

  listLogs: (params: Record<string, string | number | undefined>) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '') qs.set(k, String(v));
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return adminDevFetch(`/admin/developers/logs${suffix}`);
  },

  getSettings: () => adminDevFetch('/admin/developers/settings'),
  updateSettings: (body: any) =>
    adminDevFetch('/admin/developers/settings', { method: 'PUT', body: JSON.stringify(body) }),
  runCleanup: () => adminDevFetch('/admin/developers/maintenance/cleanup', { method: 'POST' }),
};
