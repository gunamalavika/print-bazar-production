import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { AuditModule } from '../audit/audit.module';
import { AuthModule } from '../auth/auth.module';
import { ProductsModule } from '../products/products.module';
import { PricingModule } from '../pricing/pricing.module';
import { ShippingModule } from '../shipping/shipping.module';
import { ShippingGstModule } from '../shipping-gst/shipping-gst.module';
import { OrdersModule } from '../orders/orders.module';
import { ArtworkModule } from '../artwork/artwork.module';
import { PaymentsModule } from '../payments/payments.module';
import { InvoicesModule } from '../invoices/invoices.module';
import { StorageModule } from '../storage/storage.module';
import { DeveloperCryptoService } from './security/developer-crypto.service';
import { DeveloperAuthGuard } from './security/developer-auth.guard';
import { DeveloperLoggingInterceptor } from './security/developer-logging.interceptor';
import { DeveloperAdminService } from './services/developer-admin.service';
import { DeveloperCatalogService } from './services/developer-catalog.service';
import { DeveloperPricingService } from './services/developer-pricing.service';
import { DeveloperShippingService } from './services/developer-shipping.service';
import { DeveloperStoreService } from './services/developer-store.service';
import { DeveloperOrdersService } from './services/developer-orders.service';
import { DeveloperDocsService } from './services/developer-docs.service';
import { DeveloperCustomerService } from './services/developer-customer.service';
import { DeveloperArtworkService } from './services/developer-artwork.service';
import { DeveloperCartService } from './services/developer-cart.service';
import { DeveloperCheckoutService } from './services/developer-checkout.service';
import { DeveloperLifecycleService } from './services/developer-lifecycle.service';
import { DeveloperWebhookService } from './services/developer-webhook.service';
import { DeveloperApiController } from './controllers/developer-api.controller';
import { DeveloperAdminController } from './controllers/developer-admin.controller';

@Module({
  imports: [
    PrismaModule,
    AuditModule,
    AuthModule,
    StorageModule,
    ProductsModule,
    PricingModule,
    ShippingModule,
    ShippingGstModule,
    OrdersModule,
    ArtworkModule,
    PaymentsModule,
    InvoicesModule,
  ],
  controllers: [DeveloperApiController, DeveloperAdminController],
  providers: [
    DeveloperCryptoService,
    DeveloperAuthGuard,
    DeveloperLoggingInterceptor,
    DeveloperAdminService,
    DeveloperCatalogService,
    DeveloperPricingService,
    DeveloperShippingService,
    DeveloperStoreService,
    DeveloperOrdersService,
    DeveloperDocsService,
    DeveloperCustomerService,
    DeveloperArtworkService,
    DeveloperCartService,
    DeveloperCheckoutService,
    DeveloperLifecycleService,
    DeveloperWebhookService,
  ],
  exports: [
    DeveloperCryptoService,
    DeveloperAuthGuard,
    DeveloperAdminService,
    DeveloperOrdersService,
    DeveloperWebhookService,
  ],
})
export class DeveloperModule {}
