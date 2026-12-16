import {
  Injectable,
  BadRequestException,
  NotFoundException,
  ForbiddenException,
  Logger,
  OnModuleInit,
  OnModuleDestroy,
} from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import * as crypto from 'crypto';
import * as dns from 'dns';
import * as http from 'http';
import * as https from 'https';
import * as net from 'net';
import { PrismaService } from '../../prisma/prisma.service';
import { DeveloperCryptoService } from '../security/developer-crypto.service';
import { DeveloperCreateWebhookDto, DeveloperUpdateWebhookDto } from '../dto/developer-v11.dto';
import { DeveloperWebhookEventName } from '../constants/developer-scopes';

export interface ResolvedWebhookTarget {
  url: string;
  parsed: URL;
  hostname: string;
  resolvedIp: string;
  family: 4 | 6;
}

const RETRY_DELAYS_SECONDS = [30, 120, 600, 1800, 3600];
const MAX_WEBHOOK_RESPONSE_BYTES = 64 * 1024;
const WEBHOOK_TIMEOUT_MS = 10000;

export function isPrivateOrReservedIp(ip: string): boolean {
  const clean = ip.replace(/^::ffff:/i, '').trim().toLowerCase();
  if (clean === '::1' || clean === '::' || clean.startsWith('fe80:') || clean.startsWith('fc') || clean.startsWith('fd')) {
    return true;
  }
  if (!net.isIPv4(clean)) {
    return net.isIPv6(clean) ? false : true;
  }
  const parts = clean.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return true;
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true;
  if (a === 169 && b === 254) return true; // Link-local & AWS IMDS 169.254.169.254
  if (a === 172 && b >= 16 && b <= 31) return true;
  if (a === 192 && b === 168) return true;
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
  if (a >= 224) return true; // Multicast & reserved
  return false;
}

@Injectable()
export class DeveloperWebhookService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(DeveloperWebhookService.name);
  private retryTimer: NodeJS.Timeout | null = null;
  private isProcessingDue = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly cryptoService: DeveloperCryptoService,
  ) {}

  onModuleInit() {
    if (process.env.NODE_ENV !== 'test') {
      this.retryTimer = setInterval(() => {
        if (this.isProcessingDue) return;
        void this.processDueDeliveries().catch(() => {});
      }, 15000);
      this.retryTimer.unref?.();
    }
  }

  onModuleDestroy() {
    if (this.retryTimer) {
      clearInterval(this.retryTimer);
      this.retryTimer = null;
    }
  }

  /**
   * Strict SSRF, private-network, and scheme validation for webhook destination URLs.
   * Resolves DNS once and returns pinned IP metadata so delivery never re-resolves DNS independently.
   */
  async validateAndResolveWebhookTarget(rawUrl: string): Promise<ResolvedWebhookTarget> {
    let parsed: URL;
    try {
      parsed = new URL(rawUrl.trim());
    } catch {
      throw new BadRequestException({ code: 'INVALID_WEBHOOK_URL', message: 'Webhook URL is malformed.' });
    }

    const allowHttpTest =
      process.env.NODE_ENV !== 'production' && process.env.ALLOW_LOCAL_WEBHOOK_TESTING === 'true';

    if (parsed.protocol !== 'https:' && !(allowHttpTest && parsed.protocol === 'http:')) {
      throw new BadRequestException({
        code: 'WEBHOOK_HTTPS_REQUIRED',
        message: 'Webhook destination URL must use HTTPS.',
      });
    }

    if (parsed.username || parsed.password) {
      throw new BadRequestException({
        code: 'WEBHOOK_CREDENTIALS_FORBIDDEN',
        message: 'Webhook URL must not contain embedded credentials.',
      });
    }

    const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
    let resolvedIp = '';
    let family: 4 | 6 = 4;

    if (!allowHttpTest) {
      if (
        hostname === 'localhost' ||
        hostname.endsWith('.local') ||
        hostname.endsWith('.internal') ||
        hostname === 'metadata.google.internal'
      ) {
        throw new BadRequestException({
          code: 'WEBHOOK_SSRF_BLOCKED',
          message: 'Webhook URL targeting localhost or internal networks is prohibited.',
        });
      }

      if (net.isIP(hostname)) {
        if (isPrivateOrReservedIp(hostname)) {
          throw new BadRequestException({
            code: 'WEBHOOK_SSRF_BLOCKED',
            message: 'Webhook URL targeting private, loopback, or link-local IP ranges is prohibited.',
          });
        }
        resolvedIp = hostname;
        family = net.isIP(hostname) === 6 ? 6 : 4;
      } else {
        try {
          const addresses = await dns.promises.lookup(hostname, { all: true });
          if (!addresses.length || addresses.some((addr) => isPrivateOrReservedIp(addr.address))) {
            throw new BadRequestException({
              code: 'WEBHOOK_SSRF_BLOCKED',
              message: 'Webhook hostname resolves to a private or restricted IP address.',
            });
          }
          resolvedIp = addresses[0].address;
          family = addresses[0].family === 6 ? 6 : 4;
        } catch (err: any) {
          if (err instanceof BadRequestException) throw err;
          throw new BadRequestException({
            code: 'WEBHOOK_DNS_UNRESOLVABLE',
            message: `Webhook hostname '${hostname}' could not be resolved.`,
          });
        }
      }
    } else if (net.isIP(hostname)) {
      resolvedIp = hostname;
      family = net.isIP(hostname) === 6 ? 6 : 4;
    } else if (hostname === 'localhost') {
      resolvedIp = '127.0.0.1';
      family = 4;
    } else {
      try {
        const addresses = await dns.promises.lookup(hostname, { all: true });
        if (!addresses.length) {
          throw new BadRequestException({
            code: 'WEBHOOK_DNS_UNRESOLVABLE',
            message: `Webhook hostname '${hostname}' could not be resolved.`,
          });
        }
        resolvedIp = addresses[0].address;
        family = addresses[0].family === 6 ? 6 : 4;
      } catch (err: any) {
        if (err instanceof BadRequestException) throw err;
        throw new BadRequestException({
          code: 'WEBHOOK_DNS_UNRESOLVABLE',
          message: `Webhook hostname '${hostname}' could not be resolved.`,
        });
      }
    }

    return {
      url: parsed.toString(),
      parsed,
      hostname,
      resolvedIp,
      family,
    };
  }

  /**
   * Strict SSRF, private-network, and scheme validation for webhook destination URLs.
   */
  async validateWebhookUrl(rawUrl: string): Promise<string> {
    const target = await this.validateAndResolveWebhookTarget(rawUrl);
    return target.url;
  }

  /**
   * Executes a signed HTTP/HTTPS POST directly against the pre-validated IP address
   * (eliminating DNS rebinding TOCTOU windows), blocks redirects, bounds response bodies,
   * and enforces a strict socket timeout.
   */
  private async sendPinnedWebhookPost(
    target: ResolvedWebhookTarget,
    headers: Record<string, string>,
    rawBody: string,
  ): Promise<{ ok: boolean; status: number }> {
    const isHttps = target.parsed.protocol === 'https:';
    const transport = isHttps ? https : http;
    const port = target.parsed.port ? Number(target.parsed.port) : isHttps ? 443 : 80;
    const path = `${target.parsed.pathname || '/'}${target.parsed.search || ''}`;

    return new Promise((resolve, reject) => {
      let settled = false;
      const finish = (err: Error | null, res?: { ok: boolean; status: number }) => {
        if (settled) return;
        settled = true;
        if (err) reject(err);
        else resolve(res!);
      };

      const req = transport.request(
        {
          hostname: target.hostname,
          port,
          path,
          method: 'POST',
          headers: {
            ...headers,
            Host: target.parsed.host,
            'Content-Length': String(Buffer.byteLength(rawBody, 'utf8')),
          },
          ...(isHttps ? { servername: target.hostname } : {}),
          // Pin socket connection strictly to the validated IP (no second DNS lookup)
          lookup: ((_host: string, opts: any, cb: any) => {
            const callback = typeof opts === 'function' ? opts : cb;
            if (typeof opts === 'object' && opts?.all) {
              callback(null, [{ address: target.resolvedIp, family: target.family }]);
            } else {
              callback(null, target.resolvedIp, target.family);
            }
          }) as any,
        },
        (res) => {
          const status = res.statusCode || 0;
          if (status >= 300 && status < 400) {
            res.destroy();
            req.destroy();
            finish(new Error(`Webhook redirect (${status}) blocked for SSRF protection.`));
            return;
          }

          let receivedBytes = 0;
          res.on('data', (chunk: Buffer) => {
            receivedBytes += chunk.length;
            if (receivedBytes > MAX_WEBHOOK_RESPONSE_BYTES) {
              res.destroy();
              req.destroy();
              finish(new Error('Webhook response body exceeded maximum allowed limit (64 KB).'));
            }
          });
          res.on('end', () => {
            finish(null, { ok: status >= 200 && status < 300, status });
          });
          res.on('error', (err) => finish(err));
        },
      );

      req.on('socket', (socket) => {
        const remote = socket.remoteAddress;
        const allowHttpTest =
          process.env.NODE_ENV !== 'production' && process.env.ALLOW_LOCAL_WEBHOOK_TESTING === 'true';
        if (remote && !allowHttpTest && isPrivateOrReservedIp(remote)) {
          req.destroy(new Error(`Blocked socket connection to private/reserved IP ${remote}.`));
        }
      });

      req.setTimeout(WEBHOOK_TIMEOUT_MS, () => {
        req.destroy(new Error(`Webhook request timed out after ${WEBHOOK_TIMEOUT_MS}ms.`));
      });
      req.on('error', (err) => finish(err));
      req.write(rawBody, 'utf8');
      req.end();
    });
  }

  private sanitizeSubscription(sub: any) {
    return {
      id: sub.id,
      applicationId: sub.applicationId,
      url: sub.url,
      description: sub.description || null,
      events: sub.events || [],
      isActive: Boolean(sub.isActive),
      createdAt: sub.createdAt ? new Date(sub.createdAt).toISOString() : null,
      updatedAt: sub.updatedAt ? new Date(sub.updatedAt).toISOString() : null,
    };
  }

  async listSubscriptions(applicationId?: string) {
    const subs = await this.prisma.developerWebhookSubscription.findMany({
      where: applicationId ? { applicationId } : {},
      orderBy: { createdAt: 'desc' },
      include: {
        application: { select: { id: true, name: true, environment: true } },
        _count: { select: { deliveries: true } },
      },
    });
    return subs.map((s) => ({
      ...this.sanitizeSubscription(s),
      application: s.application,
      totalDeliveries: s._count?.deliveries ?? 0,
    }));
  }

  async createSubscription(applicationId: string, dto: DeveloperCreateWebhookDto) {
    const validatedUrl = await this.validateWebhookUrl(dto.url);
    const signingSecret = `whsec_${crypto.randomBytes(24).toString('base64url')}`;
    const encrypted = this.cryptoService.encryptSecret(signingSecret);

    const created = await this.prisma.developerWebhookSubscription.create({
      data: {
        applicationId,
        url: validatedUrl,
        description: dto.description?.trim() || null,
        events: dto.events,
        secretCiphertext: encrypted.ciphertext,
        secretIv: encrypted.iv,
        secretAuthTag: encrypted.authTag,
        isActive: true,
      },
    });

    return {
      webhook: this.sanitizeSubscription(created),
      oneTimeSigningSecret: signingSecret,
      signatureHeader: 'X-PB-Webhook-Signature',
      signatureFormat: 'sha256=HMAC_SHA256(secret, `${X-PB-Timestamp}.${rawJsonBody}`)',
      notice: 'Store this webhook signing secret now. It will never be returned again.',
    };
  }

  async updateSubscription(webhookId: string, applicationId: string | undefined, dto: DeveloperUpdateWebhookDto) {
    const existing = await this.prisma.developerWebhookSubscription.findUnique({ where: { id: webhookId } });
    if (!existing) throw new NotFoundException(`Webhook '${webhookId}' not found.`);
    if (applicationId && existing.applicationId !== applicationId) {
      throw new ForbiddenException('Webhook does not belong to this application.');
    }

    const nextUrl = dto.url ? await this.validateWebhookUrl(dto.url) : undefined;
    const updated = await this.prisma.developerWebhookSubscription.update({
      where: { id: webhookId },
      data: {
        ...(nextUrl ? { url: nextUrl } : {}),
        ...(dto.description !== undefined ? { description: dto.description?.trim() || null } : {}),
        ...(dto.events !== undefined ? { events: dto.events } : {}),
        ...(dto.isActive !== undefined ? { isActive: dto.isActive } : {}),
      },
    });

    return this.sanitizeSubscription(updated);
  }

  async deleteSubscription(webhookId: string, applicationId?: string) {
    const existing = await this.prisma.developerWebhookSubscription.findUnique({ where: { id: webhookId } });
    if (!existing) throw new NotFoundException(`Webhook '${webhookId}' not found.`);
    if (applicationId && existing.applicationId !== applicationId) {
      throw new ForbiddenException('Webhook does not belong to this application.');
    }
    await this.prisma.developerWebhookSubscription.delete({ where: { id: webhookId } });
    return { deleted: true, webhookId };
  }

  async listDeliveries(filters: {
    subscriptionId?: string;
    applicationId?: string;
    eventType?: string;
    status?: string;
    page?: number;
    limit?: number;
  }) {
    const page = Math.max(1, Number(filters.page) || 1);
    const limit = Math.min(100, Math.max(1, Number(filters.limit) || 25));
    const skip = (page - 1) * limit;

    const where: any = {};
    if (filters.subscriptionId) where.subscriptionId = filters.subscriptionId;
    if (filters.applicationId) where.applicationId = filters.applicationId;
    if (filters.eventType) where.eventType = filters.eventType;
    if (filters.status) where.status = filters.status;

    const [data, total] = await Promise.all([
      this.prisma.developerWebhookDelivery.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        include: {
          subscription: { select: { id: true, url: true } },
        },
      }),
      this.prisma.developerWebhookDelivery.count({ where }),
    ]);

    return {
      data,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  /**
   * Durable outbox enqueue + immediate delivery attempt.
   * Restricts webhook dispatch to ACTIVE applications with required domain scope.
   */
  async enqueueEvent(
    eventType: DeveloperWebhookEventName,
    sanitizedData: Record<string, any>,
    meta: { eventId?: string; orderId?: string; customerId?: string } = {},
  ) {
    const eventId = meta.eventId || `evt_${crypto.randomUUID().replace(/-/g, '')}`;
    const requiredScope = eventType === 'product.updated' ? 'products:read' : 'orders:read';

    let subs: any[] = [];
    try {
      subs = await this.prisma.developerWebhookSubscription.findMany({
        where: {
          isActive: true,
          events: { has: eventType },
          application: {
            status: 'ACTIVE',
            scopes: { some: { scope: requiredScope } },
          },
        },
        include: {
          application: { select: { id: true, status: true } },
        },
      });
    } catch (err: any) {
      if (err?.code === 'P2021') {
        this.logger.warn(
          'DeveloperWebhookSubscription table not found; skipping webhook dispatch.',
        );
        return { enqueued: 0, eventId };
      }
      throw err;
    }

    if (subs.length === 0) return { enqueued: 0, eventId };

    const envelope = {
      eventId,
      eventType,
      occurredAt: new Date().toISOString(),
      data: sanitizedData,
    };

    const deliveries: string[] = [];
    for (const sub of subs) {
      try {
        const del = await this.prisma.developerWebhookDelivery.create({
          data: {
            subscriptionId: sub.id,
            applicationId: sub.applicationId,
            eventId,
            eventType,
            orderId: meta.orderId || null,
            customerId: meta.customerId || null,
            payload: envelope as any,
            status: 'PENDING',
            attempts: 0,
            maxAttempts: 5,
            nextRetryAt: new Date(),
          },
        });
        deliveries.push(del.id);
      } catch (err: any) {
        if (err?.code === 'P2002') {
          // Duplicate eventId for subscription ignored idempotently
          continue;
        }
        this.logger.warn(`Failed to persist webhook outbox row for sub ${sub.id}: ${err?.message}`);
      }
    }

    // Fire immediate delivery asynchronously (durable DB row guarantees retry if server restarts)
    for (const deliveryId of deliveries) {
      void this.attemptDelivery(deliveryId).catch(() => {});
    }

    return { enqueued: deliveries.length, eventId };
  }

  async attemptDelivery(deliveryId: string): Promise<{ status: string; httpStatus?: number }> {
    const delivery = await this.prisma.developerWebhookDelivery.findUnique({
      where: { id: deliveryId },
      include: { subscription: true },
    });
    if (!delivery || !delivery.subscription || !delivery.subscription.isActive) {
      return { status: 'SKIPPED' };
    }
    if (delivery.status === 'DELIVERED' || delivery.status === 'FAILED') {
      return { status: delivery.status };
    }

    const secret = this.cryptoService.decryptSecret({
      ciphertext: delivery.subscription.secretCiphertext,
      iv: delivery.subscription.secretIv,
      authTag: delivery.subscription.secretAuthTag,
    });

    const timestamp = String(Math.floor(Date.now() / 1000));
    const rawBody = JSON.stringify(delivery.payload);
    const sigHex = crypto.createHmac('sha256', secret).update(`${timestamp}.${rawBody}`, 'utf8').digest('hex');

    const nextAttempt = delivery.attempts + 1;

    try {
      const target = await this.validateAndResolveWebhookTarget(delivery.subscription.url);
      const res = await this.sendPinnedWebhookPost(
        target,
        {
          'Content-Type': 'application/json',
          'User-Agent': 'PrintBazaar-Webhooks/1.1',
          'X-PB-Event-Id': delivery.eventId,
          'X-PB-Event-Type': delivery.eventType,
          'X-PB-Timestamp': timestamp,
          'X-PB-Webhook-Signature': `sha256=${sigHex}`,
        },
        rawBody,
      );

      if (res.ok) {
        await this.prisma.developerWebhookDelivery.update({
          where: { id: delivery.id },
          data: {
            status: 'DELIVERED',
            attempts: nextAttempt,
            lastHttpStatus: res.status,
            lastError: null,
            deliveredAt: new Date(),
            nextRetryAt: null,
          },
        });
        return { status: 'DELIVERED', httpStatus: res.status };
      }

      const exhausted = nextAttempt >= delivery.maxAttempts;
      const delaySec = RETRY_DELAYS_SECONDS[Math.min(nextAttempt - 1, RETRY_DELAYS_SECONDS.length - 1)];
      await this.prisma.developerWebhookDelivery.update({
        where: { id: delivery.id },
        data: {
          status: exhausted ? 'FAILED' : 'RETRYING',
          attempts: nextAttempt,
          lastHttpStatus: res.status,
          lastError: `HTTP ${res.status}`,
          nextRetryAt: exhausted ? null : new Date(Date.now() + delaySec * 1000),
        },
      });
      return { status: exhausted ? 'FAILED' : 'RETRYING', httpStatus: res.status };
    } catch (err: any) {
      const exhausted = nextAttempt >= delivery.maxAttempts;
      const delaySec = RETRY_DELAYS_SECONDS[Math.min(nextAttempt - 1, RETRY_DELAYS_SECONDS.length - 1)];
      await this.prisma.developerWebhookDelivery.update({
        where: { id: delivery.id },
        data: {
          status: exhausted ? 'FAILED' : 'RETRYING',
          attempts: nextAttempt,
          lastError: String(err?.message || 'Network delivery error').slice(0, 300),
          nextRetryAt: exhausted ? null : new Date(Date.now() + delaySec * 1000),
        },
      });
      return { status: exhausted ? 'FAILED' : 'RETRYING' };
    }
  }

  async processDueDeliveries() {
    if (this.isProcessingDue) {
      return { processed: 0, skippedOverlap: true };
    }
    this.isProcessingDue = true;
    try {
      const due = await this.prisma.developerWebhookDelivery.findMany({
        where: {
          status: { in: ['PENDING', 'RETRYING'] },
          nextRetryAt: { lte: new Date() },
        },
        take: 25,
        orderBy: { nextRetryAt: 'asc' },
        select: { id: true },
      });

      for (const row of due) {
        await this.attemptDelivery(row.id);
      }
      return { processed: due.length };
    } finally {
      this.isProcessingDue = false;
    }
  }

  // ==========================================
  // DOMAIN EVENT LISTENERS (REUSES EXISTING EVENT EMITTER)
  // ==========================================

  @OnEvent('order.created')
  handleOrderCreated(evt: { orderId: string; orderNumber: string; totalAmount: number }) {
    void this.enqueueEvent(
      'order.created',
      { orderNumber: evt.orderNumber, totalAmount: evt.totalAmount, currency: 'INR' },
      { orderId: evt.orderId },
    );
  }

  @OnEvent('payment.confirmed')
  handlePaymentConfirmed(evt: { orderId: string; transactionId: string; amount: number }) {
    void this.enqueueEvent(
      'payment.confirmed',
      { orderId: evt.orderId, transactionId: evt.transactionId, amount: evt.amount, currency: 'INR' },
      { orderId: evt.orderId },
    );
  }

  @OnEvent('artwork.uploaded')
  handleArtworkUploaded(evt: { orderItemId: string; versionNumber: number; artworkId: string }) {
    void this.enqueueEvent('artwork.received', {
      orderItemId: evt.orderItemId,
      artworkVersionId: evt.artworkId,
      versionNumber: evt.versionNumber,
    });
  }

  @OnEvent('design.returned_for_corrections')
  handleArtworkRejected(evt: { orderId?: string; orderItemId?: string; reason?: string }) {
    void this.enqueueEvent(
      'artwork.rejected',
      { orderItemId: evt.orderItemId, reason: evt.reason || 'Artwork requires revision' },
      { orderId: evt.orderId },
    );
  }

  @OnEvent('proof.ready')
  handleProofReady(evt: { orderId: string; artworkVersionId: string }) {
    void this.enqueueEvent(
      'design.proof_ready',
      { orderId: evt.orderId, artworkVersionId: evt.artworkVersionId },
      { orderId: evt.orderId },
    );
  }

  @OnEvent('order.status.printing')
  handleOrderInProduction(evt: { orderId: string; orderNumber?: string }) {
    void this.enqueueEvent(
      'order.in_production',
      { orderId: evt.orderId, orderNumber: evt.orderNumber || null },
      { orderId: evt.orderId },
    );
  }

  @OnEvent('order.status.on_hold')
  handleOrderOnHold(evt: { orderId: string; orderNumber?: string; reason?: string }) {
    void this.enqueueEvent(
      'order.on_hold',
      { orderId: evt.orderId, orderNumber: evt.orderNumber || null, reason: evt.reason || null },
      { orderId: evt.orderId },
    );
  }

  @OnEvent('dispatch.manual.updated')
  handleOrderDispatched(evt: { orderId: string; courierName?: string; awbNumber?: string }) {
    void this.enqueueEvent(
      'order.dispatched',
      { orderId: evt.orderId, courierName: evt.courierName || null, awbNumber: evt.awbNumber || null },
      { orderId: evt.orderId },
    );
  }

  @OnEvent('delivery.confirmed')
  handleOrderDelivered(evt: { orderId: string; method?: string }) {
    void this.enqueueEvent(
      'order.delivered',
      { orderId: evt.orderId, deliveryMethod: evt.method || null },
      { orderId: evt.orderId },
    );
  }

  @OnEvent('product.updated')
  handleProductUpdated(evt: { productId: string; slug?: string; sku?: string }) {
    void this.enqueueEvent('product.updated', {
      productId: evt.productId,
      slug: evt.slug || null,
      sku: evt.sku || null,
    });
  }
}
