import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { ProductsService } from '../../products/products.service';
import { ShippingConfigService } from '../../shipping/shipping-config.service';

@Injectable()
export class DeveloperStoreService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly productsService: ProductsService,
    private readonly shippingConfigService: ShippingConfigService,
  ) {}

  async getProductInventory(productIdOrSlug: string) {
    const product = await this.prisma.product.findFirst({
      where: {
        OR: [{ id: productIdOrSlug }, { slug: productIdOrSlug }, { sku: productIdOrSlug }],
      },
      select: {
        id: true,
        sku: true,
        slug: true,
        name: true,
        status: true,
        isActive: true,
        trackInventory: true,
        stockQuantity: true,
        lowStockAlert: true,
        productionDays: true,
        minQuantity: true,
        maxQuantity: true,
      },
    });

    if (!product) {
      throw new NotFoundException(`Product '${productIdOrSlug}' not found.`);
    }

    if (!product.isActive || product.status !== 'PUBLISHED') {
      return {
        productId: product.id,
        sku: product.sku,
        name: product.name,
        availabilityType: 'UNAVAILABLE',
        availabilityStatus: 'UNAVAILABLE',
        isOrderable: false,
        productionDays: null,
        message: 'This product is currently unavailable for ordering.',
      };
    }

    if (!product.trackInventory) {
      return {
        productId: product.id,
        sku: product.sku,
        name: product.name,
        availabilityType: 'MADE_TO_ORDER',
        availabilityStatus: 'AVAILABLE',
        isOrderable: true,
        minQuantity: product.minQuantity,
        maxQuantity: product.maxQuantity,
        productionDays: product.productionDays,
        message: `Made to order. Standard production turnaround is ${product.productionDays} business day(s).`,
      };
    }

    const stock = Number(product.stockQuantity ?? 0);
    const lowThreshold = Number(product.lowStockAlert ?? 10);
    const status = stock <= 0 ? 'OUT_OF_STOCK' : stock <= lowThreshold ? 'LOW_STOCK' : 'IN_STOCK';

    return {
      productId: product.id,
      sku: product.sku,
      name: product.name,
      availabilityType: 'TRACKED_INVENTORY',
      availabilityStatus: status,
      isOrderable: stock > 0,
      minQuantity: product.minQuantity,
      maxQuantity: stock > 0 ? Math.min(product.maxQuantity, stock) : 0,
      productionDays: product.productionDays,
      message:
        status === 'OUT_OF_STOCK'
          ? 'Currently out of stock.'
          : status === 'LOW_STOCK'
            ? 'Limited stock currently available.'
            : 'In stock and available for ordering.',
    };
  }

  async getStoreInfo() {
    const [siteSettings, shippingConfig] = await Promise.all([
      this.productsService.getSiteSettings(),
      this.shippingConfigService.getConfiguration().catch(() => null),
    ]);

    return {
      storeName: siteSettings.siteName || 'Print Bazzar',
      businessHours: siteSettings.contactHours || null,
      supportChannels: {
        phone: siteSettings.contactPhone || siteSettings.headerSupportPhone || null,
        email: siteSettings.contactEmail || null,
        whatsapp: siteSettings.contactWhatsapp || null,
      },
      pickupLocation: shippingConfig
        ? {
            available: true,
            businessName: shippingConfig.businessName || siteSettings.siteName || 'Print Bazzar',
            city: shippingConfig.originCity || null,
            state: shippingConfig.originState || null,
            pincode: shippingConfig.originPincode || null,
            address: shippingConfig.originAddress || siteSettings.contactAddress || null,
          }
        : {
            available: false,
            status: 'UNAVAILABLE',
          },
      shippingHighlights: shippingConfig
        ? {
            isFreeShippingEnabled: Boolean(shippingConfig.isFreeShippingEnabled),
            freeShippingThreshold: Number(shippingConfig.freeShippingThreshold || 0),
            currency: 'INR',
          }
        : null,
      socialLinks: siteSettings.socialLinks || {},
    };
  }

  async getStorePolicies() {
    const [siteSettings, shippingConfig] = await Promise.all([
      this.productsService.getSiteSettings(),
      this.shippingConfigService.getConfiguration().catch(() => null),
    ]);

    const footerLinks = (siteSettings.footerColumns || []).flatMap((col) => col.links || []);
    const findLink = (needle: string) =>
      footerLinks.find((l) => l.href?.toLowerCase().includes(needle) || l.label?.toLowerCase().includes(needle))?.href ||
      null;

    return {
      cancellationPolicy: {
        status: 'VERIFIED',
        summary:
          'Orders can be cancelled only before they enter production (PRODUCTION_QUEUE or later stages). Once printing/production starts, cancellation is locked.',
        policyPath: findLink('return') || '/return-policy',
      },
      shippingPolicy: {
        status: shippingConfig ? 'VERIFIED' : 'UNAVAILABLE',
        summary: shippingConfig
          ? shippingConfig.isFreeShippingEnabled
            ? `Standard courier shipping across serviceable Indian PIN codes. Free shipping applies on eligible orders of ₹${Number(shippingConfig.freeShippingThreshold)} or more. Plant store pickup is ₹0.`
            : 'Standard courier shipping across serviceable Indian PIN codes based on weight and zone. Plant store pickup is ₹0.'
          : 'Authoritative shipping policy details are currently unavailable.',
        policyPath: findLink('shipping') || '/shipping-policy',
      },
      artworkAndProofPolicy: {
        status: 'VERIFIED',
        summary:
          'Accepted artwork formats default to PDF, AI, PSD, TIFF, and JPG (up to 100 MB). Resolution verification checks product-specific minimum megapixels before prepress approval.',
        policyPath: null,
      },
      returnAndRefundPolicy: {
        status: findLink('return') ? 'LINK_ONLY' : 'UNAVAILABLE',
        summary: null,
        policyPath: findLink('return') || null,
        note: 'Detailed return/refund policy text is maintained on the storefront policy page and not structured in the backend database.',
      },
      privacyPolicy: {
        status: findLink('privacy') ? 'LINK_ONLY' : 'UNAVAILABLE',
        summary: null,
        policyPath: findLink('privacy') || null,
      },
      termsAndConditions: {
        status: findLink('terms') ? 'LINK_ONLY' : 'UNAVAILABLE',
        summary: null,
        policyPath: findLink('terms') || null,
      },
    };
  }
}
