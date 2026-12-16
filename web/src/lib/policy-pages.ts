export type PolicyKey = 'privacy' | 'terms' | 'shipping';

export interface PolicyDocumentConfig {
  title: string;
  lastUpdated: string;
  contentHtml: string;
}

export type PolicyPagesMap = Record<PolicyKey, PolicyDocumentConfig>;

export const DEFAULT_POLICY_PAGES: PolicyPagesMap = {
  privacy: {
    title: 'Privacy Policy',
    lastUpdated: '2026-01-01',
    contentHtml: `<h2>1. Information We Collect</h2>
<p>Print Bazzar collects information you provide directly when creating an account, configuring print orders, uploading artwork files, or contacting our support team. This includes your name, email address, phone number, billing and shipping addresses, and GSTIN (if provided).</p>
<h2>2. How We Use Your Information</h2>
<p>We use your information to process and manufacture your print orders, coordinate courier dispatch or store pickup, generate tax invoices, and communicate order status updates.</p>
<h2>3. Artwork &amp; File Confidentiality</h2>
<p>Customer-uploaded artwork, design briefs, and reference files are stored securely and accessed only by authorized prepress, quality control, and production personnel.</p>
<h2>4. Contact Us</h2>
<p>If you have any questions about this Privacy Policy, please reach out through our About Us enquiry form or customer support channels.</p>`,
  },
  terms: {
    title: 'Terms & Conditions',
    lastUpdated: '2026-01-01',
    contentHtml: `<h2>1. Acceptance of Terms</h2>
<p>By accessing or placing an order on Print Bazzar, you agree to be bound by these Terms &amp; Conditions and all applicable commercial print production policies.</p>
<h2>2. Artwork &amp; Proof Approval</h2>
<p>Customers are responsible for verifying spelling, layout, dimensions, and colour specifications prior to submitting print-ready artwork or approving digital proofs.</p>
<h2>3. Pricing &amp; Payment</h2>
<p>All product prices, option charges, GST, and shipping fees are calculated dynamically at checkout. Production begins once payment is confirmed.</p>
<h2>4. Cancellations &amp; Returns</h2>
<p>Because custom print jobs are manufactured to your exact specifications, orders cannot be cancelled once they enter active production.</p>`,
  },
  shipping: {
    title: 'Shipping & Delivery Policy',
    lastUpdated: '2026-01-01',
    contentHtml: `<h2>1. Production &amp; Dispatch Timelines</h2>
<p>Estimated turnaround times depend on the selected product specifications and quantity. Orders are dispatched once final quality control is completed.</p>
<h2>2. Doorstep Courier Delivery</h2>
<p>We ship across India through our logistics partners. Applicable shipping charges and estimated delivery dates are displayed at checkout based on your PIN code.</p>
<h2>3. Self Store Pickup</h2>
<p>Customers may choose Self Store Pickup at checkout for zero shipping cost. You will be notified when your order is ready for collection at our configured pickup location.</p>`,
  },
};

export function sanitizePolicyHtml(html: string): string {
  if (!html) return '';
  return html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, '')
    .replace(/\son\w+="[^"]*"/gi, '')
    .replace(/\son\w+='[^']*'/gi, '')
    .replace(/javascript:/gi, '');
}

export function resolvePolicyDocument(
  rawPolicies: Partial<PolicyPagesMap> | null | undefined,
  key: PolicyKey,
): PolicyDocumentConfig {
  const def = DEFAULT_POLICY_PAGES[key];
  const custom = rawPolicies?.[key];
  if (!custom) return def;
  return {
    title: custom.title?.trim() || def.title,
    lastUpdated: custom.lastUpdated?.trim() || def.lastUpdated,
    contentHtml: custom.contentHtml?.trim() || def.contentHtml,
  };
}
