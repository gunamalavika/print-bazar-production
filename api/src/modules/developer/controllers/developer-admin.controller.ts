import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation } from '@nestjs/swagger';
import { JwtAuthGuard, RolesGuard } from '../../../common/guards/auth.guard';
import { Roles, CurrentUser } from '../../../common/decorators/auth.decorator';
import { UserRole, JwtPayload } from '../../../common/types/roles';
import { DeveloperAdminService } from '../services/developer-admin.service';
import { DeveloperCatalogService } from '../services/developer-catalog.service';
import { DeveloperPricingService } from '../services/developer-pricing.service';
import { DeveloperShippingService } from '../services/developer-shipping.service';
import { DeveloperStoreService } from '../services/developer-store.service';
import { DeveloperDocsService } from '../services/developer-docs.service';
import { DeveloperWebhookService } from '../services/developer-webhook.service';
import { DeveloperArtworkService } from '../services/developer-artwork.service';
import {
  CreateDeveloperApplicationDto,
  UpdateDeveloperApplicationDto,
  GenerateDeveloperCredentialDto,
  RotateDeveloperCredentialDto,
  UpdateDeveloperSettingsDto,
  ExplorerExecuteRequestDto,
} from '../dto/developer-admin.dto';
import {
  DeveloperCreateWebhookDto,
  DeveloperUpdateWebhookDto,
} from '../dto/developer-v11.dto';
import {
  DEVELOPER_CAPABILITIES,
  DEVELOPER_SCOPE_GROUPS,
  DEVELOPER_SCOPE_METADATA,
  DEVELOPER_WEBHOOK_EVENTS,
} from '../constants/developer-scopes';

@ApiTags('developer-admin')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN_MANAGER)
@Controller('admin/developers')
export class DeveloperAdminController {
  constructor(
    private readonly adminService: DeveloperAdminService,
    private readonly catalogService: DeveloperCatalogService,
    private readonly pricingService: DeveloperPricingService,
    private readonly shippingService: DeveloperShippingService,
    private readonly storeService: DeveloperStoreService,
    private readonly docsService: DeveloperDocsService,
    private readonly webhookService: DeveloperWebhookService,
    private readonly artworkService: DeveloperArtworkService,
  ) {}

  @Get('scopes')
  getScopeCatalog() {
    return {
      groups: DEVELOPER_SCOPE_GROUPS,
      scopes: DEVELOPER_SCOPE_METADATA,
      webhookEvents: DEVELOPER_WEBHOOK_EVENTS,
    };
  }

  @Get('overview')
  @ApiOperation({ summary: 'Developer Platform overview metrics, availability, and recent activity' })
  async getOverview() {
    return this.adminService.getOverview();
  }

  // ==========================================
  // APPLICATIONS
  // ==========================================

  @Get('applications')
  async listApplications() {
    return this.adminService.listApplications();
  }

  @Get('applications/:id')
  async getApplication(@Param('id') id: string) {
    return this.adminService.getApplication(id);
  }

  @Post('applications')
  async createApplication(
    @Body() dto: CreateDeveloperApplicationDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.adminService.createApplication(dto, user.sub);
  }

  @Put('applications/:id')
  async updateApplication(
    @Param('id') id: string,
    @Body() dto: UpdateDeveloperApplicationDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.adminService.updateApplication(id, dto, user.sub);
  }

  @Post('applications/:id/suspend')
  async suspendApplication(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.adminService.suspendApplication(id, user.sub);
  }

  @Post('applications/:id/activate')
  async activateApplication(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.adminService.activateApplication(id, user.sub);
  }

  @Post('applications/:id/revoke')
  async revokeApplication(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.adminService.revokeApplication(id, user.sub);
  }

  // ==========================================
  // CREDENTIALS
  // ==========================================

  @Get('credentials')
  async listCredentials(@Query('applicationId') applicationId?: string) {
    return this.adminService.listCredentials(applicationId);
  }

  @Post('applications/:applicationId/credentials')
  async generateCredential(
    @Param('applicationId') applicationId: string,
    @Body() dto: GenerateDeveloperCredentialDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.adminService.generateCredential(applicationId, dto, user.sub);
  }

  @Post('credentials/:credentialId/rotate')
  async rotateCredential(
    @Param('credentialId') credentialId: string,
    @Body() dto: RotateDeveloperCredentialDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.adminService.rotateCredential(credentialId, dto, user.sub);
  }

  @Delete('credentials/:credentialId')
  async revokeCredential(
    @Param('credentialId') credentialId: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.adminService.revokeCredential(credentialId, user.sub);
  }

  // ==========================================
  // BACKEND-MEDIATED API EXPLORER (ZERO BROWSER SECRETS)
  // ==========================================

  @Post('explorer/execute')
  @ApiOperation({ summary: 'Execute a sanitized read-only Developer API test server-side without exposing secrets to browser' })
  async executeExplorer(@Body() dto: ExplorerExecuteRequestDto) {
    const start = Date.now();
    const cap = DEVELOPER_CAPABILITIES.find((c) => c.operationId === dto.operationId);
    if (!cap) {
      throw new BadRequestException(`Unknown operationId '${dto.operationId}'`);
    }

    if (dto.applicationId) {
      const app = await this.adminService.getApplication(dto.applicationId);
      const missing = cap.requiredScopes.filter((s) => !app.scopes.includes(s));
      if (missing.length > 0) {
        throw new ForbiddenException(
          `Selected application '${app.name}' lacks required scope(s): ${missing.join(', ')}`,
        );
      }
    }

    let result: any;
    switch (dto.operationId) {
      case 'getConnectionStatus':
        result = {
          status: 'CONNECTED',
          mode: 'ADMIN_EXPLORER_MEDIATED',
          apiVersion: '1.0.0',
          serverTimestamp: new Date().toISOString(),
        };
        break;
      case 'getCapabilities':
        result = { capabilities: DEVELOPER_CAPABILITIES };
        break;
      case 'listCatalogCategories':
        result = await this.catalogService.listCategories();
        break;
      case 'listCatalogProducts':
        result = await this.catalogService.listProducts((dto.queryParams || {}) as any);
        break;
      case 'getCatalogProductDetail': {
        const id = dto.pathParams?.id;
        if (!id) throw new BadRequestException('pathParams.id is required');
        result = await this.catalogService.getProductDetail(id);
        break;
      }
      case 'validateCatalogOptions':
        result = await this.catalogService.validateOptions((dto.body || {}) as any);
        break;
      case 'calculateDynamicQuote':
        result = await this.pricingService.calculateQuote((dto.body || {}) as any);
        break;
      case 'checkShippingServiceability':
        result = await this.shippingService.checkServiceability((dto.body || {}) as any);
        break;
      case 'estimateShipping':
        result = await this.shippingService.estimateShipping((dto.body || {}) as any);
        break;
      case 'getProductInventoryAvailability': {
        const productId = dto.pathParams?.productId;
        if (!productId) throw new BadRequestException('pathParams.productId is required');
        result = await this.storeService.getProductInventory(productId);
        break;
      }
      case 'getStoreInfo':
        result = await this.storeService.getStoreInfo();
        break;
      case 'getStorePolicies':
        result = await this.storeService.getStorePolicies();
        break;
      case 'requestCustomerOtp':
      case 'verifyCustomerOtp':
      case 'listVerifiedCustomerOrders':
      case 'getVerifiedCustomerOrder':
        result = {
          notice:
            'Customer verification & order tracking endpoints require a live customer OTP session and are disabled in the unverified Admin Explorer to protect customer privacy.',
          requiredScopes: cap.requiredScopes,
        };
        break;
      default:
        throw new BadRequestException(`Unsupported Explorer operation '${dto.operationId}'`);
    }

    return {
      operationId: cap.operationId,
      method: cap.method,
      path: cap.path,
      httpStatus: 200,
      latencyMs: Math.max(0, Date.now() - start),
      executedAt: new Date().toISOString(),
      response: result,
    };
  }

  // ==========================================
  // DOCUMENTATION, OPENAPI, POSTMAN & AI TOOLS
  // ==========================================

  @Get('docs')
  getDocsBundle() {
    return this.docsService.getDocumentationBundle();
  }

  @Get('docs/openapi')
  getOpenApiSpec() {
    return this.docsService.buildOpenApiSpec();
  }

  @Get('docs/postman')
  getPostmanCollection() {
    return this.docsService.buildPostmanCollection();
  }

  @Get('docs/ai-tools')
  getAiTools() {
    return this.docsService.buildAiToolDefinitions();
  }

  // ==========================================
  // REQUEST LOGS & SETTINGS & CLEANUP
  // ==========================================

  @Get('logs')
  async listLogs(
    @Query('applicationId') applicationId?: string,
    @Query('endpoint') endpoint?: string,
    @Query('httpStatus') httpStatus?: string,
    @Query('requestId') requestId?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.adminService.listRequestLogs({
      applicationId,
      endpoint,
      httpStatus: httpStatus ? Number(httpStatus) : undefined,
      requestId,
      from,
      to,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 25,
    });
  }

  @Get('settings')
  async getSettings() {
    return this.adminService.getSettings();
  }

  @Put('settings')
  async updateSettings(
    @Body() dto: UpdateDeveloperSettingsDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.adminService.updateSettings(dto, user.sub);
  }

  // ==========================================
  // WEBHOOKS MANAGEMENT & DELIVERY LOGS (ADMIN)
  // ==========================================

  @Get('webhooks')
  async listAdminWebhooks(@Query('applicationId') applicationId?: string) {
    return {
      data: await this.webhookService.listSubscriptions(applicationId),
      supportedEvents: DEVELOPER_WEBHOOK_EVENTS,
    };
  }

  @Post('applications/:applicationId/webhooks')
  async createAdminWebhook(
    @Param('applicationId') applicationId: string,
    @Body() dto: DeveloperCreateWebhookDto,
  ) {
    return this.webhookService.createSubscription(applicationId, dto);
  }

  @Patch('webhooks/:webhookId')
  async updateAdminWebhook(
    @Param('webhookId') webhookId: string,
    @Body() dto: DeveloperUpdateWebhookDto,
  ) {
    return this.webhookService.updateSubscription(webhookId, undefined, dto);
  }

  @Delete('webhooks/:webhookId')
  async deleteAdminWebhook(@Param('webhookId') webhookId: string) {
    return this.webhookService.deleteSubscription(webhookId, undefined);
  }

  @Get('webhooks/deliveries')
  async listAdminWebhookDeliveries(
    @Query('subscriptionId') subscriptionId?: string,
    @Query('applicationId') applicationId?: string,
    @Query('eventType') eventType?: string,
    @Query('status') status?: string,
    @Query('page') page?: string,
    @Query('limit') limit?: string,
  ) {
    return this.webhookService.listDeliveries({
      subscriptionId,
      applicationId,
      eventType,
      status,
      page: page ? Number(page) : 1,
      limit: limit ? Number(limit) : 25,
    });
  }

  @Post('maintenance/cleanup')
  async runCleanup() {
    const [baseCleanup, uploadCleanup] = await Promise.all([
      this.adminService.runBoundedCleanup(),
      this.artworkService.cleanupExpiredUploads(),
    ]);
    return { ...baseCleanup, ...uploadCleanup };
  }
}
