import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  Headers,
  HttpCode,
  HttpStatus,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiHeader } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { DeveloperAuthGuard } from '../security/developer-auth.guard';
import { DeveloperLoggingInterceptor } from '../security/developer-logging.interceptor';
import {
  RequireDeveloperScopes,
  DeveloperOperation,
  DeveloperContext,
  AuthenticatedDeveloperContext,
} from '../security/developer-decorators';
import { DeveloperCatalogService } from '../services/developer-catalog.service';
import { DeveloperPricingService } from '../services/developer-pricing.service';
import { DeveloperShippingService } from '../services/developer-shipping.service';
import { DeveloperStoreService } from '../services/developer-store.service';
import { DeveloperOrdersService } from '../services/developer-orders.service';
import { DeveloperDocsService } from '../services/developer-docs.service';
import { DeveloperCustomerService } from '../services/developer-customer.service';
import { DeveloperArtworkService } from '../services/developer-artwork.service';
import { DeveloperCartService } from '../services/developer-cart.service';
import { DeveloperCheckoutService } from '../services/developer-checkout.service';
import { DeveloperLifecycleService } from '../services/developer-lifecycle.service';
import { DeveloperWebhookService } from '../services/developer-webhook.service';
import {
  DeveloperProductListQueryDto,
  DeveloperValidateOptionsDto,
  DeveloperQuoteRequestDto,
  DeveloperServiceabilityRequestDto,
  DeveloperShippingEstimateRequestDto,
  DeveloperOtpRequestDto,
  DeveloperOtpVerifyDto,
  DeveloperOrderListQueryDto,
} from '../dto/developer-api.dto';
import {
  DeveloperRegisterCustomerDto,
  DeveloperCustomerLoginDto,
  DeveloperUpdateCustomerProfileDto,
  DeveloperCreateAddressDto,
  DeveloperUpdateAddressDto,
  DeveloperPresignUploadDto,
  DeveloperCompleteUploadDto,
  DeveloperAddCartItemDto,
  DeveloperUpdateCartItemDto,
  DeveloperOrderPreviewRequestDto,
  DeveloperCreateOrderRequestDto,
  DeveloperCancelOrderDto,
  DeveloperDesignBriefDto,
  DeveloperApproveProofDto,
  DeveloperRequestRevisionDto,
  DeveloperCreatePaymentSessionDto,
  DeveloperCreateWebhookDto,
  DeveloperUpdateWebhookDto,
} from '../dto/developer-v11.dto';
import { resolveDeveloperApiBaseUrl } from '../constants/developer-scopes';

@ApiTags('developer')
@ApiHeader({ name: 'X-API-Key', required: true })
@ApiHeader({ name: 'X-Timestamp', required: true })
@ApiHeader({ name: 'X-Nonce', required: true })
@ApiHeader({ name: 'X-Signature', required: true })
@UseGuards(DeveloperAuthGuard)
@UseInterceptors(DeveloperLoggingInterceptor)
@Controller('developer')
export class DeveloperApiController {
  constructor(
    private readonly catalogService: DeveloperCatalogService,
    private readonly pricingService: DeveloperPricingService,
    private readonly shippingService: DeveloperShippingService,
    private readonly storeService: DeveloperStoreService,
    private readonly ordersService: DeveloperOrdersService,
    private readonly docsService: DeveloperDocsService,
    private readonly customerService: DeveloperCustomerService,
    private readonly artworkService: DeveloperArtworkService,
    private readonly cartService: DeveloperCartService,
    private readonly checkoutService: DeveloperCheckoutService,
    private readonly lifecycleService: DeveloperLifecycleService,
    private readonly webhookService: DeveloperWebhookService,
  ) {}

  // ==========================================
  // CONNECTION & CAPABILITY DISCOVERY (V1.0 + V1.1)
  // ==========================================

  @Get('connection')
  @DeveloperOperation('getConnectionStatus')
  @ApiOperation({ summary: 'Verify Developer API connection, scopes, and server timestamp' })
  getConnection(@DeveloperContext() ctx: AuthenticatedDeveloperContext) {
    const { apiBaseUrl } = resolveDeveloperApiBaseUrl();
    return {
      status: 'CONNECTED',
      applicationId: ctx.applicationId,
      applicationName: ctx.applicationName,
      environment: ctx.environment,
      apiVersion: '1.1.0',
      apiBaseUrl: `${apiBaseUrl}/developer`,
      assignedScopes: ctx.scopes,
      rateLimits: {
        perMinute: ctx.rateLimitPerMinute,
        perDay: ctx.rateLimitPerDay,
      },
      serverTimestamp: new Date().toISOString(),
      requestId: ctx.requestId,
    };
  }

  @Get('capabilities')
  @DeveloperOperation('getCapabilities')
  @ApiOperation({ summary: 'Discover authorized operations and schemas for this application' })
  getCapabilities(@DeveloperContext() ctx: AuthenticatedDeveloperContext) {
    const { apiBaseUrl } = resolveDeveloperApiBaseUrl();
    return {
      applicationId: ctx.applicationId,
      applicationName: ctx.applicationName,
      environment: ctx.environment,
      apiVersion: '1.1.0',
      assignedScopes: ctx.scopes,
      openApiSpecUrl: `${apiBaseUrl}/developer/openapi.json`,
      aiToolsUrl: `${apiBaseUrl}/developer/ai-tools.json`,
      capabilities: this.docsService.getScopedCapabilities(ctx.scopes),
      serverTimestamp: new Date().toISOString(),
    };
  }

  @Get('openapi.json')
  @DeveloperOperation('getScopedOpenApi')
  @ApiOperation({ summary: 'Scoped OpenAPI 3.0 specification for this application' })
  getScopedOpenApi(@DeveloperContext() ctx: AuthenticatedDeveloperContext) {
    return this.docsService.buildOpenApiSpec(ctx.scopes);
  }

  @Get('ai-tools.json')
  @DeveloperOperation('getScopedAiTools')
  @ApiOperation({ summary: 'Machine-readable AI function/tool definitions for authorized operations' })
  getScopedAiTools(@DeveloperContext() ctx: AuthenticatedDeveloperContext) {
    return this.docsService.buildAiToolDefinitions(ctx.scopes);
  }

  // ==========================================
  // CATALOGUE, PRICING, SHIPPING, INVENTORY & STORE (V1.0 PRESERVED)
  // ==========================================

  @Get('catalog/categories')
  @RequireDeveloperScopes('categories:read')
  @DeveloperOperation('listCatalogCategories')
  async listCategories() {
    return this.catalogService.listCategories();
  }

  @Get('catalog/products')
  @RequireDeveloperScopes('products:read')
  @DeveloperOperation('listCatalogProducts')
  async listProducts(@Query() query: DeveloperProductListQueryDto) {
    return this.catalogService.listProducts(query);
  }

  @Get('catalog/products/:id')
  @RequireDeveloperScopes('products:read')
  @DeveloperOperation('getCatalogProductDetail')
  async getProductDetail(@Param('id') id: string) {
    return this.catalogService.getProductDetail(id);
  }

  @Post('catalog/validate-options')
  @HttpCode(HttpStatus.OK)
  @RequireDeveloperScopes('products:read')
  @DeveloperOperation('validateCatalogOptions')
  async validateOptions(@Body() dto: DeveloperValidateOptionsDto) {
    return this.catalogService.validateOptions(dto);
  }

  @Post('pricing/quote')
  @HttpCode(HttpStatus.OK)
  @RequireDeveloperScopes('pricing:calculate')
  @DeveloperOperation('calculateDynamicQuote')
  async calculateQuote(@Body() dto: DeveloperQuoteRequestDto) {
    return this.pricingService.calculateQuote(dto);
  }

  @Post('shipping/serviceability')
  @HttpCode(HttpStatus.OK)
  @RequireDeveloperScopes('shipping:calculate')
  @DeveloperOperation('checkShippingServiceability')
  async checkServiceability(@Body() dto: DeveloperServiceabilityRequestDto) {
    return this.shippingService.checkServiceability(dto);
  }

  @Post('shipping/estimate')
  @HttpCode(HttpStatus.OK)
  @RequireDeveloperScopes('shipping:calculate')
  @DeveloperOperation('estimateShipping')
  async estimateShipping(@Body() dto: DeveloperShippingEstimateRequestDto) {
    return this.shippingService.estimateShipping(dto);
  }

  @Get('inventory/:productId')
  @RequireDeveloperScopes('inventory:read')
  @DeveloperOperation('getProductInventoryAvailability')
  async getInventory(@Param('productId') productId: string) {
    return this.storeService.getProductInventory(productId);
  }

  @Get('store/info')
  @RequireDeveloperScopes('store:read')
  @DeveloperOperation('getStoreInfo')
  async getStoreInfo() {
    return this.storeService.getStoreInfo();
  }

  @Get('store/policies')
  @RequireDeveloperScopes('store:read')
  @DeveloperOperation('getStorePolicies')
  async getStorePolicies() {
    return this.storeService.getStorePolicies();
  }

  // ==========================================
  // CUSTOMER AUTH, PROFILE & ADDRESSES (V1.0 OTP + V1.1)
  // ==========================================

  @Post('auth/otp/request')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @RequireDeveloperScopes('customers:verify')
  @DeveloperOperation('requestCustomerOtp')
  async requestOtp(
    @Body() dto: DeveloperOtpRequestDto,
    @DeveloperContext() ctx: AuthenticatedDeveloperContext,
  ) {
    return this.ordersService.requestOtp(dto, ctx);
  }

  @Post('auth/otp/verify')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 15, ttl: 60000 } })
  @RequireDeveloperScopes('customers:verify')
  @DeveloperOperation('verifyCustomerOtp')
  async verifyOtp(
    @Body() dto: DeveloperOtpVerifyDto,
    @DeveloperContext() ctx: AuthenticatedDeveloperContext,
  ) {
    return this.ordersService.verifyOtp(dto, ctx);
  }

  @Post('customers/register')
  @Throttle({ default: { limit: 10, ttl: 60000 } })
  @RequireDeveloperScopes('customers:register')
  @DeveloperOperation('registerCustomer')
  async registerCustomer(
    @Body() dto: DeveloperRegisterCustomerDto,
    @DeveloperContext() ctx: AuthenticatedDeveloperContext,
  ) {
    return this.customerService.registerCustomer(dto, ctx);
  }

  @Post('auth/customer/login')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 15, ttl: 60000 } })
  @RequireDeveloperScopes('customers:verify')
  @DeveloperOperation('loginCustomer')
  async loginCustomer(
    @Body() dto: DeveloperCustomerLoginDto,
    @DeveloperContext() ctx: AuthenticatedDeveloperContext,
  ) {
    return this.customerService.loginCustomer(dto, ctx);
  }

  @Post('auth/customer/logout')
  @HttpCode(HttpStatus.OK)
  @RequireDeveloperScopes('customers:verify')
  @DeveloperOperation('logoutCustomer')
  async logoutCustomer(
    @Headers('x-customer-token') customerToken: string | undefined,
    @DeveloperContext() ctx: AuthenticatedDeveloperContext,
  ) {
    return this.customerService.logoutCustomer(customerToken, ctx);
  }

  @Get('customers/me')
  @RequireDeveloperScopes('customers:profile:read')
  @DeveloperOperation('getCustomerProfile')
  async getCustomerProfile(
    @Headers('x-customer-token') customerToken: string | undefined,
    @DeveloperContext() ctx: AuthenticatedDeveloperContext,
  ) {
    return this.customerService.getProfile(customerToken, ctx);
  }

  @Patch('customers/me')
  @RequireDeveloperScopes('customers:profile:write')
  @DeveloperOperation('updateCustomerProfile')
  async updateCustomerProfile(
    @Headers('x-customer-token') customerToken: string | undefined,
    @Body() dto: DeveloperUpdateCustomerProfileDto,
    @DeveloperContext() ctx: AuthenticatedDeveloperContext,
  ) {
    return this.customerService.updateProfile(customerToken, dto, ctx);
  }

  @Get('customers/me/addresses')
  @RequireDeveloperScopes('customers:addresses:read')
  @DeveloperOperation('listCustomerAddresses')
  async listCustomerAddresses(
    @Headers('x-customer-token') customerToken: string | undefined,
    @DeveloperContext() ctx: AuthenticatedDeveloperContext,
  ) {
    return this.customerService.listAddresses(customerToken, ctx);
  }

  @Post('customers/me/addresses')
  @RequireDeveloperScopes('customers:addresses:write')
  @DeveloperOperation('createCustomerAddress')
  async createCustomerAddress(
    @Headers('x-customer-token') customerToken: string | undefined,
    @Body() dto: DeveloperCreateAddressDto,
    @DeveloperContext() ctx: AuthenticatedDeveloperContext,
  ) {
    return this.customerService.createAddress(customerToken, dto, ctx);
  }

  @Patch('customers/me/addresses/:addressId')
  @RequireDeveloperScopes('customers:addresses:write')
  @DeveloperOperation('updateCustomerAddress')
  async updateCustomerAddress(
    @Param('addressId') addressId: string,
    @Headers('x-customer-token') customerToken: string | undefined,
    @Body() dto: DeveloperUpdateAddressDto,
    @DeveloperContext() ctx: AuthenticatedDeveloperContext,
  ) {
    return this.customerService.updateAddress(addressId, customerToken, dto, ctx);
  }

  // ==========================================
  // ARTWORK UPLOAD QUARANTINE & PRIVATE S3 (V1.1)
  // ==========================================

  @Post('artwork/uploads/presign')
  @RequireDeveloperScopes('artwork:upload')
  @DeveloperOperation('presignArtworkUpload')
  async presignArtworkUpload(
    @Headers('x-customer-token') customerToken: string | undefined,
    @Body() dto: DeveloperPresignUploadDto,
    @DeveloperContext() ctx: AuthenticatedDeveloperContext,
  ) {
    return this.artworkService.presignUpload(customerToken, dto, ctx);
  }

  @Post('artwork/uploads/:uploadId/complete')
  @HttpCode(HttpStatus.OK)
  @RequireDeveloperScopes('artwork:upload')
  @DeveloperOperation('completeArtworkUpload')
  async completeArtworkUpload(
    @Param('uploadId') uploadId: string,
    @Headers('x-customer-token') customerToken: string | undefined,
    @Body() dto: DeveloperCompleteUploadDto,
    @DeveloperContext() ctx: AuthenticatedDeveloperContext,
  ) {
    return this.artworkService.completeUpload(uploadId, customerToken, dto, ctx);
  }

  @Get('artwork/uploads/:uploadId/download-url')
  @RequireDeveloperScopes('artwork:read')
  @DeveloperOperation('getArtworkUploadDownloadUrl')
  async getArtworkUploadDownloadUrl(
    @Param('uploadId') uploadId: string,
    @Headers('x-customer-token') customerToken: string | undefined,
    @DeveloperContext() ctx: AuthenticatedDeveloperContext,
  ) {
    return this.artworkService.getUploadDownloadUrl(uploadId, customerToken, ctx);
  }

  // ==========================================
  // SHOPPING CART (V1.1)
  // ==========================================

  @Get('cart')
  @RequireDeveloperScopes('cart:write')
  @DeveloperOperation('getCart')
  async getCart(
    @Headers('x-customer-token') customerToken: string | undefined,
    @DeveloperContext() ctx: AuthenticatedDeveloperContext,
  ) {
    return this.cartService.getCart(customerToken, ctx);
  }

  @Post('cart/items')
  @RequireDeveloperScopes('cart:write')
  @DeveloperOperation('addCartItem')
  async addCartItem(
    @Headers('x-customer-token') customerToken: string | undefined,
    @Body() dto: DeveloperAddCartItemDto,
    @DeveloperContext() ctx: AuthenticatedDeveloperContext,
  ) {
    return this.cartService.addItem(customerToken, dto, ctx);
  }

  @Patch('cart/items/:itemId')
  @RequireDeveloperScopes('cart:write')
  @DeveloperOperation('updateCartItem')
  async updateCartItem(
    @Param('itemId') itemId: string,
    @Headers('x-customer-token') customerToken: string | undefined,
    @Body() dto: DeveloperUpdateCartItemDto,
    @DeveloperContext() ctx: AuthenticatedDeveloperContext,
  ) {
    return this.cartService.updateItem(itemId, customerToken, dto, ctx);
  }

  @Delete('cart/items/:itemId')
  @RequireDeveloperScopes('cart:write')
  @DeveloperOperation('removeCartItem')
  async removeCartItem(
    @Param('itemId') itemId: string,
    @Headers('x-customer-token') customerToken: string | undefined,
    @DeveloperContext() ctx: AuthenticatedDeveloperContext,
  ) {
    return this.cartService.removeItem(itemId, customerToken, ctx);
  }

  @Post('cart/validate')
  @HttpCode(HttpStatus.OK)
  @RequireDeveloperScopes('cart:write')
  @DeveloperOperation('validateCart')
  async validateCart(
    @Headers('x-customer-token') customerToken: string | undefined,
    @DeveloperContext() ctx: AuthenticatedDeveloperContext,
  ) {
    return this.cartService.validateCart(customerToken, ctx);
  }

  // ==========================================
  // ORDER PREVIEW, CONFIRMED CREATION, TRACKING & CANCEL
  // ==========================================

  @Post('orders/preview')
  @HttpCode(HttpStatus.OK)
  @RequireDeveloperScopes('orders:preview')
  @DeveloperOperation('previewOrder')
  async previewOrder(
    @Headers('x-customer-token') customerToken: string | undefined,
    @Body() dto: DeveloperOrderPreviewRequestDto,
    @DeveloperContext() ctx: AuthenticatedDeveloperContext,
  ) {
    return this.checkoutService.previewOrder(customerToken, dto, ctx);
  }

  @Post('orders')
  @RequireDeveloperScopes('orders:create')
  @DeveloperOperation('createConfirmedOrder')
  async createOrder(
    @Headers('x-customer-token') customerToken: string | undefined,
    @Headers('idempotency-key') idempotencyKey: string | undefined,
    @Body() dto: DeveloperCreateOrderRequestDto,
    @DeveloperContext() ctx: AuthenticatedDeveloperContext,
  ) {
    return this.checkoutService.createConfirmedOrder(customerToken, idempotencyKey, dto, ctx);
  }

  @Get('orders')
  @RequireDeveloperScopes('orders:read')
  @DeveloperOperation('listVerifiedCustomerOrders')
  async listOrders(
    @Headers('x-customer-token') customerToken: string | undefined,
    @Query() query: DeveloperOrderListQueryDto,
    @DeveloperContext() ctx: AuthenticatedDeveloperContext,
  ) {
    return this.ordersService.listVerifiedOrders(customerToken, query, ctx);
  }

  @Get('orders/:orderNumber')
  @RequireDeveloperScopes('orders:read')
  @DeveloperOperation('getVerifiedCustomerOrder')
  async getOrder(
    @Param('orderNumber') orderNumber: string,
    @Headers('x-customer-token') customerToken: string | undefined,
    @DeveloperContext() ctx: AuthenticatedDeveloperContext,
  ) {
    return this.ordersService.getVerifiedOrderByNumber(orderNumber, customerToken, ctx);
  }

  @Get('orders/:orderNumber/progress')
  @RequireDeveloperScopes('workflow:read')
  @DeveloperOperation('getOrderProductionProgress')
  async getOrderProgress(
    @Param('orderNumber') orderNumber: string,
    @Headers('x-customer-token') customerToken: string | undefined,
    @DeveloperContext() ctx: AuthenticatedDeveloperContext,
  ) {
    return this.lifecycleService.getOrderProgress(orderNumber, customerToken, ctx);
  }

  @Get('orders/:orderNumber/shipment')
  @RequireDeveloperScopes('shipments:read')
  @DeveloperOperation('getOrderShipmentTracking')
  async getOrderShipment(
    @Param('orderNumber') orderNumber: string,
    @Headers('x-customer-token') customerToken: string | undefined,
    @DeveloperContext() ctx: AuthenticatedDeveloperContext,
  ) {
    return this.lifecycleService.getOrderShipmentTracking(orderNumber, customerToken, ctx);
  }

  @Post('orders/:orderNumber/cancel')
  @HttpCode(HttpStatus.OK)
  @RequireDeveloperScopes('orders:cancel')
  @DeveloperOperation('cancelOrder')
  async cancelOrder(
    @Param('orderNumber') orderNumber: string,
    @Headers('x-customer-token') customerToken: string | undefined,
    @Body() dto: DeveloperCancelOrderDto,
    @DeveloperContext() ctx: AuthenticatedDeveloperContext,
  ) {
    return this.checkoutService.cancelOrder(orderNumber, customerToken, dto, ctx);
  }

  // ==========================================
  // DESIGN BRIEF & PROOF APPROVAL (V1.1)
  // ==========================================

  @Post('orders/:orderNumber/design-brief')
  @HttpCode(HttpStatus.OK)
  @RequireDeveloperScopes('design:request')
  @DeveloperOperation('submitDesignBrief')
  async submitDesignBrief(
    @Param('orderNumber') orderNumber: string,
    @Headers('x-customer-token') customerToken: string | undefined,
    @Body() dto: DeveloperDesignBriefDto,
    @DeveloperContext() ctx: AuthenticatedDeveloperContext,
  ) {
    return this.lifecycleService.submitDesignBrief(orderNumber, customerToken, dto, ctx);
  }

  @Get('orders/:orderNumber/artwork')
  @RequireDeveloperScopes('artwork:read')
  @DeveloperOperation('getOrderArtworkStatus')
  async getOrderArtworkStatus(
    @Param('orderNumber') orderNumber: string,
    @Headers('x-customer-token') customerToken: string | undefined,
    @DeveloperContext() ctx: AuthenticatedDeveloperContext,
  ) {
    return this.lifecycleService.getOrderArtworkStatus(orderNumber, customerToken, ctx);
  }

  @Post('orders/:orderNumber/proofs/:artworkVersionId/approve')
  @HttpCode(HttpStatus.OK)
  @RequireDeveloperScopes('design:approve')
  @DeveloperOperation('approveDesignProof')
  async approveProof(
    @Param('orderNumber') orderNumber: string,
    @Param('artworkVersionId') artworkVersionId: string,
    @Headers('x-customer-token') customerToken: string | undefined,
    @Body() dto: DeveloperApproveProofDto,
    @DeveloperContext() ctx: AuthenticatedDeveloperContext,
  ) {
    return this.lifecycleService.approveProof(orderNumber, artworkVersionId, customerToken, dto, ctx);
  }

  @Post('orders/:orderNumber/proofs/:artworkVersionId/revision')
  @HttpCode(HttpStatus.OK)
  @RequireDeveloperScopes('design:approve')
  @DeveloperOperation('requestDesignRevision')
  async requestRevision(
    @Param('orderNumber') orderNumber: string,
    @Param('artworkVersionId') artworkVersionId: string,
    @Headers('x-customer-token') customerToken: string | undefined,
    @Body() dto: DeveloperRequestRevisionDto,
    @DeveloperContext() ctx: AuthenticatedDeveloperContext,
  ) {
    return this.lifecycleService.requestRevision(orderNumber, artworkVersionId, customerToken, dto, ctx);
  }

  // ==========================================
  // PAYMENTS & INVOICES (V1.1)
  // ==========================================

  @Post('orders/:orderNumber/payments/session')
  @RequireDeveloperScopes('payments:create')
  @DeveloperOperation('createPaymentSession')
  async createPaymentSession(
    @Param('orderNumber') orderNumber: string,
    @Headers('x-customer-token') customerToken: string | undefined,
    @Body() dto: DeveloperCreatePaymentSessionDto,
    @DeveloperContext() ctx: AuthenticatedDeveloperContext,
  ) {
    return this.lifecycleService.createPaymentSession(orderNumber, customerToken, dto, ctx);
  }

  @Get('orders/:orderNumber/payments')
  @RequireDeveloperScopes('payments:read')
  @DeveloperOperation('getOrderPayments')
  async getOrderPayments(
    @Param('orderNumber') orderNumber: string,
    @Headers('x-customer-token') customerToken: string | undefined,
    @DeveloperContext() ctx: AuthenticatedDeveloperContext,
  ) {
    return this.lifecycleService.getOrderPayments(orderNumber, customerToken, ctx);
  }

  @Get('orders/:orderNumber/invoices')
  @RequireDeveloperScopes('invoices:read')
  @DeveloperOperation('listOrderInvoices')
  async listOrderInvoices(
    @Param('orderNumber') orderNumber: string,
    @Headers('x-customer-token') customerToken: string | undefined,
    @DeveloperContext() ctx: AuthenticatedDeveloperContext,
  ) {
    return this.lifecycleService.listOrderInvoices(orderNumber, customerToken, ctx);
  }

  @Get('invoices/:invoiceNumber')
  @RequireDeveloperScopes('invoices:read')
  @DeveloperOperation('getInvoiceDetail')
  async getInvoiceDetail(
    @Param('invoiceNumber') invoiceNumber: string,
    @Headers('x-customer-token') customerToken: string | undefined,
    @DeveloperContext() ctx: AuthenticatedDeveloperContext,
  ) {
    return this.lifecycleService.getInvoiceDetail(invoiceNumber, customerToken, ctx);
  }

  // ==========================================
  // WEBHOOK SUBSCRIPTIONS & DELIVERIES (V1.1)
  // ==========================================

  @Get('webhooks')
  @RequireDeveloperScopes('webhooks:manage')
  @DeveloperOperation('listWebhooks')
  async listWebhooks(@DeveloperContext() ctx: AuthenticatedDeveloperContext) {
    return { data: await this.webhookService.listSubscriptions(ctx.applicationId) };
  }

  @Post('webhooks')
  @RequireDeveloperScopes('webhooks:manage')
  @DeveloperOperation('createWebhook')
  async createWebhook(
    @Body() dto: DeveloperCreateWebhookDto,
    @DeveloperContext() ctx: AuthenticatedDeveloperContext,
  ) {
    return this.webhookService.createSubscription(ctx.applicationId, dto);
  }

  @Patch('webhooks/:webhookId')
  @RequireDeveloperScopes('webhooks:manage')
  @DeveloperOperation('updateWebhook')
  async updateWebhook(
    @Param('webhookId') webhookId: string,
    @Body() dto: DeveloperUpdateWebhookDto,
    @DeveloperContext() ctx: AuthenticatedDeveloperContext,
  ) {
    return this.webhookService.updateSubscription(webhookId, ctx.applicationId, dto);
  }

  @Delete('webhooks/:webhookId')
  @RequireDeveloperScopes('webhooks:manage')
  @DeveloperOperation('deleteWebhook')
  async deleteWebhook(
    @Param('webhookId') webhookId: string,
    @DeveloperContext() ctx: AuthenticatedDeveloperContext,
  ) {
    return this.webhookService.deleteSubscription(webhookId, ctx.applicationId);
  }

  @Get('webhooks/:webhookId/deliveries')
  @RequireDeveloperScopes('webhooks:manage')
  @DeveloperOperation('listWebhookDeliveries')
  async listWebhookDeliveries(
    @Param('webhookId') webhookId: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
    @DeveloperContext() ctx?: AuthenticatedDeveloperContext,
  ) {
    return this.webhookService.listDeliveries({
      subscriptionId: webhookId,
      applicationId: ctx?.applicationId,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 25,
    });
  }
}
