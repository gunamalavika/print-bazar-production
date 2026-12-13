import { resolveImageUrl } from '@/lib/api';
import { DesignBriefData } from '@/components/design/CommonDesignBriefForm';

export interface DesignBriefPdfParams {
  orderNumber?: string;
  orderDate?: string;
  itemId?: string;
  productName?: string;
  sku?: string;
  quantity?: number;
  specifications?: Record<string, any>;
  brief: Partial<DesignBriefData>;
}

function escapeHtml(val: unknown): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function downloadDesignBriefPdf(params: DesignBriefPdfParams) {
  const {
    orderNumber = 'ORDER',
    orderDate,
    itemId,
    productName,
    sku,
    quantity,
    specifications,
    brief,
  } = params;

  if (!brief || (!brief.designType && !brief.designRequirement)) return;

  const displayType =
    brief.designType === 'Others' && brief.customDesignType
      ? `Others (${brief.customDesignType})`
      : brief.designType || '';

  const specRows = specifications
    ? Object.entries(specifications)
        .filter(
          ([k, v]) =>
            v !== null &&
            v !== undefined &&
            v !== '' &&
            typeof v !== 'object' &&
            !k.startsWith('_') &&
            !['workflowRoute', 'artworkSource', 'artworkUrl', 'artworkStorageKey'].includes(k),
        )
        .map(([k, v]) => `<div><strong>${escapeHtml(k)}:</strong> ${escapeHtml(v)}</div>`)
        .join('')
    : '';

  const refFilesHtml =
    Array.isArray(brief.referenceFiles) && brief.referenceFiles.length > 0
      ? brief.referenceFiles
          .map((rf) => {
            const url = resolveImageUrl(rf.fileUrl);
            const isImg = (rf.mimeType || '').startsWith('image/');
            return `<div style="margin-bottom:8px;">
              <div>${escapeHtml(rf.originalFileName)}</div>
              ${isImg ? `<img src="${escapeHtml(url)}" style="max-width:140px;max-height:100px;object-fit:contain;margin-top:4px;border:1px solid #e2e8f0;padding:4px;" />` : ''}
            </div>`;
          })
          .join('')
      : '';

  const docTitle = `Design-Brief-${orderNumber}${itemId ? `-${itemId.slice(0, 6)}` : ''}`;
  const html = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(docTitle)}</title>
  <style>
    @page { size: A4; margin: 16mm; }
    body { font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0f172a; margin: 0; font-size: 12px; line-height: 1.5; }
    .header { display: flex; justify-content: space-between; align-items: center; border-bottom: 3px solid #F4C41C; padding-bottom: 10px; margin-bottom: 16px; }
    .title { font-size: 18px; font-weight: 700; margin: 0; }
    .meta { text-align: right; font-size: 11px; color: #475569; }
    .section { margin-bottom: 14px; page-break-inside: avoid; }
    .section-title { font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; background: #FFF9E0; border-left: 3px solid #F4C41C; padding: 5px 8px; margin-bottom: 8px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 16px; }
    .box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; padding: 8px 10px; white-space: pre-wrap; }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <img src="${window.location.origin}/brand-logo.png" alt="Print Bazar" style="height:28px;object-fit:contain;margin-bottom:4px;" onerror="this.style.display='none'" />
      <h1 class="title">Customer Design Brief</h1>
    </div>
    <div class="meta">
      <div><strong>Order ID:</strong> ${escapeHtml(orderNumber)}</div>
      ${orderDate ? `<div><strong>Date:</strong> ${escapeHtml(orderDate)}</div>` : ''}
      ${itemId ? `<div><strong>Item ID:</strong> ${escapeHtml(itemId.slice(0, 8))}</div>` : ''}
    </div>
  </div>

  <div class="section">
    <div class="section-title">Product Details</div>
    <div class="grid">
      ${productName ? `<div><strong>Product:</strong> ${escapeHtml(productName)}</div>` : ''}
      ${sku ? `<div><strong>SKU:</strong> ${escapeHtml(sku)}</div>` : ''}
      ${quantity ? `<div><strong>Quantity:</strong> ${escapeHtml(quantity)} units</div>` : ''}
    </div>
    ${specRows ? `<div class="grid" style="margin-top:6px;">${specRows}</div>` : ''}
  </div>

  <div class="section">
    <div class="section-title">Customer Details</div>
    <div class="grid">
      ${brief.customerName ? `<div><strong>Customer Name:</strong> ${escapeHtml(brief.customerName)}</div>` : ''}
      ${brief.mobileNumber ? `<div><strong>Mobile / WhatsApp:</strong> ${escapeHtml(brief.mobileNumber)}</div>` : ''}
    </div>
  </div>

  <div class="section">
    <div class="section-title">Design Requirements</div>
    <div class="grid" style="margin-bottom:8px;">
      ${displayType ? `<div><strong>Design Type:</strong> ${escapeHtml(displayType)}</div>` : ''}
      ${brief.designPurpose ? `<div><strong>Design Purpose:</strong> ${escapeHtml(brief.designPurpose)}</div>` : ''}
      ${brief.preferredStyle ? `<div><strong>Preferred Style:</strong> ${escapeHtml(brief.preferredStyle)}</div>` : ''}
      ${brief.preferredColor ? `<div><strong>Preferred Colour:</strong> ${escapeHtml(brief.preferredColor)}</div>` : ''}
      ${brief.requestedCompletionDate ? `<div><strong>Requested Completion Date:</strong> ${escapeHtml(brief.requestedCompletionDate)}</div>` : ''}
    </div>
    ${brief.designRequirement ? `<div class="box">${escapeHtml(brief.designRequirement)}</div>` : ''}
  </div>

  ${
    brief.agreedCompletionDate || brief.oeConfirmedRequirements || brief.designerNotes
      ? `<div class="section">
          <div class="section-title">Additional Staff Information</div>
          ${brief.agreedCompletionDate ? `<div><strong>Agreed Completion Date:</strong> ${escapeHtml(brief.agreedCompletionDate)}</div>` : ''}
          ${brief.oeConfirmedRequirements ? `<div style="margin-top:4px;"><strong>OE Confirmed Requirements:</strong><div class="box" style="margin-top:2px;">${escapeHtml(brief.oeConfirmedRequirements)}</div></div>` : ''}
          ${brief.designerNotes ? `<div style="margin-top:4px;"><strong>Designer Notes:</strong><div class="box" style="margin-top:2px;">${escapeHtml(brief.designerNotes)}</div></div>` : ''}
        </div>`
      : ''
  }

  ${
    refFilesHtml
      ? `<div class="section">
          <div class="section-title">Reference Files</div>
          ${refFilesHtml}
        </div>`
      : ''
  }

  <script>
    window.onload = function () { setTimeout(function () { window.print(); }, 250); };
  </script>
</body>
</html>`;

  const win = window.open('', '_blank', 'width=900,height=700');
  if (win) {
    win.document.open();
    win.document.write(html);
    win.document.close();
  }
}
