/**
 * READ-ONLY Historical Razorpay & Order Payment Reconciliation Script (Phase 4)
 *
 * Usage:
 *   npx ts-node api/scripts/reconcile-payments.ts [--check-gateway] [--json]
 *
 * Guarantees:
 * - Strictly READ-ONLY: zero INSERT, UPDATE, DELETE, refund, or status mutations.
 * - Never prints RAZORPAY_KEY_SECRET or raw database credentials.
 */
import * as fs from 'fs';
import * as path from 'path';
import * as dotenv from 'dotenv';
import { PrismaClient } from '@prisma/client';

dotenv.config({ path: path.resolve(__dirname, '../.env') });

async function fetchRazorpayPayment(paymentId: string, keyId: string, keySecret: string) {
  const auth = Buffer.from(`${keyId}:${keySecret}`, 'utf8').toString('base64');
  const res = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(paymentId)}`, {
    method: 'GET',
    headers: { Authorization: `Basic ${auth}` },
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) {
    return { error: `HTTP ${res.status}` };
  }
  return res.json();
}

async function main() {
  const checkGateway = process.argv.includes('--check-gateway');
  const jsonOutput = process.argv.includes('--json');

  const prisma = new PrismaClient();
  const keyId = process.env.RAZORPAY_KEY_ID || '';
  const keySecret = process.env.RAZORPAY_KEY_SECRET || '';
  const canQueryGateway =
    checkGateway &&
    keyId.length > 0 &&
    keySecret.length > 0 &&
    !keyId.includes('placeholder') &&
    !keySecret.includes('placeholder');

  try {
    const orders = await prisma.order.findMany({
      include: {
        payments: true,
        invoices: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    const findings: Array<{
      orderNumber: string;
      orderId: string;
      paymentId?: string;
      issueType: string;
      severity: 'CRITICAL' | 'HIGH' | 'MEDIUM';
      details: Record<string, any>;
    }> = [];

    for (const order of orders) {
      const totalAmount = Number(order.totalAmount || 0);
      const paidAmount = Number(order.paidAmount || 0);
      const paidPayments = (order.payments || []).filter((p) => p.status === 'PAID');
      const sumPaid = paidPayments.reduce((s, p) => s + Number(p.amount || 0), 0);

      // 1. Multiple PAID payments exceeding order total or duplicate Razorpay payment IDs
      const seenRzpPayIds = new Set<string>();
      for (const p of order.payments || []) {
        if (p.razorpayOrderId?.startsWith('order_mock_') || p.razorpayPaymentId?.startsWith('pay_mock_')) {
          findings.push({
            orderNumber: order.orderNumber,
            orderId: order.id,
            paymentId: p.id,
            issueType: 'LEGACY_MOCK_GATEWAY_IDENTIFIER',
            severity: 'CRITICAL',
            details: {
              recordedAmount: Number(p.amount),
              status: p.status,
              razorpayOrderId: p.razorpayOrderId,
              razorpayPaymentId: p.razorpayPaymentId,
            },
          });
        }

        if (p.razorpaySignature?.startsWith('test_sig_')) {
          findings.push({
            orderNumber: order.orderNumber,
            orderId: order.id,
            paymentId: p.id,
            issueType: 'LEGACY_TEST_SIGNATURE_BYPASS',
            severity: 'CRITICAL',
            details: {
              recordedAmount: Number(p.amount),
              status: p.status,
            },
          });
        }

        if (p.method === 'RAZORPAY' && p.status === 'PAID' && (!p.razorpayOrderId || !p.razorpayPaymentId)) {
          findings.push({
            orderNumber: order.orderNumber,
            orderId: order.id,
            paymentId: p.id,
            issueType: 'MISSING_GATEWAY_REFERENCE',
            severity: 'HIGH',
            details: {
              recordedAmount: Number(p.amount),
              hasRazorpayOrderId: Boolean(p.razorpayOrderId),
              hasRazorpayPaymentId: Boolean(p.razorpayPaymentId),
            },
          });
        }

        if (p.razorpayPaymentId) {
          if (seenRzpPayIds.has(p.razorpayPaymentId)) {
            findings.push({
              orderNumber: order.orderNumber,
              orderId: order.id,
              paymentId: p.id,
              issueType: 'DUPLICATE_RAZORPAY_PAYMENT_ID',
              severity: 'HIGH',
              details: { razorpayPaymentId: p.razorpayPaymentId },
            });
          }
          seenRzpPayIds.add(p.razorpayPaymentId);
        }

        if (canQueryGateway && p.razorpayPaymentId && !p.razorpayPaymentId.startsWith('pay_mock_')) {
          const gw = await fetchRazorpayPayment(p.razorpayPaymentId, keyId, keySecret);
          if (gw.error) {
            findings.push({
              orderNumber: order.orderNumber,
              orderId: order.id,
              paymentId: p.id,
              issueType: 'GATEWAY_LOOKUP_FAILED',
              severity: 'HIGH',
              details: { error: gw.error, razorpayPaymentId: p.razorpayPaymentId },
            });
          } else {
            const expectedPaise = Math.round(Number(p.amount) * 100);
            if (gw.amount !== expectedPaise || gw.currency !== p.currency || !['captured', 'authorized'].includes(gw.status)) {
              findings.push({
                orderNumber: order.orderNumber,
                orderId: order.id,
                paymentId: p.id,
                issueType: 'GATEWAY_MISMATCH',
                severity: 'CRITICAL',
                details: {
                  expectedPaise,
                  gatewayAmountPaise: gw.amount,
                  expectedCurrency: p.currency,
                  gatewayCurrency: gw.currency,
                  gatewayStatus: gw.status,
                },
              });
            }
          }
        }
      }

      // 2. Duplicate invoices per order
      if ((order.invoices || []).length > 1) {
        findings.push({
          orderNumber: order.orderNumber,
          orderId: order.id,
          issueType: 'DUPLICATE_INVOICES',
          severity: 'MEDIUM',
          details: { invoiceNumbers: order.invoices.map((i) => i.invoiceNumber) },
        });
      }

      // 3. Order paidAmount mismatch against sum of PAID payment records (beyond 1 INR rounding)
      if (Math.abs(sumPaid - paidAmount) > 1.0 && paidAmount > 0 && paidPayments.length > 0) {
        findings.push({
          orderNumber: order.orderNumber,
          orderId: order.id,
          issueType: 'PAID_AMOUNT_LEDGER_MISMATCH',
          severity: 'HIGH',
          details: { orderTotal: totalAmount, recordedOrderPaidAmount: paidAmount, sumPaidPayments: sumPaid },
        });
      }
    }

    const summary = {
      checkedAt: new Date().toISOString(),
      mode: 'READ_ONLY',
      gatewayChecked: canQueryGateway,
      ordersInspected: orders.length,
      anomaliesFound: findings.length,
      findings,
    };

    if (jsonOutput) {
      console.log(JSON.stringify(summary, null, 2));
    } else {
      console.log(`=== Print Bazaar Read-Only Payment Reconciliation ===`);
      console.log(`Orders inspected : ${summary.ordersInspected}`);
      console.log(`Gateway checked  : ${summary.gatewayChecked}`);
      console.log(`Anomalies found  : ${summary.anomaliesFound}`);
      for (const f of findings) {
        console.log(`[${f.severity}] ${f.orderNumber} (${f.issueType}): ${JSON.stringify(f.details)}`);
      }
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error('Reconciliation script error:', err?.message || err);
  process.exit(1);
});
