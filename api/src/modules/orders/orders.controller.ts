import { Controller, Get, Post, Body, Param, Query, UseGuards, Req, Optional } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { JwtService } from '@nestjs/jwt';
import { OrdersService, CreateOrderDto, OrderQueryFilters } from './orders.service';
import { JwtAuthGuard, RolesGuard } from '../../common/guards/auth.guard';
import { CurrentUser, Roles } from '../../common/decorators/auth.decorator';
import { JwtPayload, UserRole } from '../../common/types/roles';

@ApiTags('orders')
@Controller('orders')
export class OrdersController {
  constructor(
    private readonly ordersService: OrdersService,
    @Optional() private readonly jwtService?: JwtService,
  ) {}

  private extractVerifiedUser(req: any): JwtPayload | undefined {
    const authHeader = req?.headers?.authorization || req?.headers?.Authorization;
    if (!authHeader || typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
      return undefined;
    }
    const token = authHeader.slice(7).trim();
    if (!token || !this.jwtService) return undefined;
    try {
      return this.jwtService.verify<JwtPayload>(token);
    } catch {
      return undefined;
    }
  }

  @Post()
  @ApiOperation({ summary: 'Create omnichannel order (recalculates server pricing)' })
  async createOrder(@Body() body: CreateOrderDto, @Req() req: any) {
    // Extract user ID if Bearer token present in request header
    let creatorUserId: string | undefined = undefined;
    const authHeader = req?.headers?.authorization || req?.headers?.Authorization;
    if (authHeader && typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
      const token = authHeader.split(' ')[1];
      try {
        const payloadBase64 = token.split('.')[1];
        if (payloadBase64) {
          const decoded = JSON.parse(Buffer.from(payloadBase64, 'base64').toString('utf8'));
          if (decoded?.sub) {
            creatorUserId = decoded.sub;
          }
        }
      } catch {
        // Continue with guest checkout if token decoding fails
      }
    }
    return this.ordersService.createOrder(body, creatorUserId);
  }

  @Get()
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List and filter orders for ERP control center or Customer Portal' })
  async listOrders(@Query() query: OrderQueryFilters, @CurrentUser() user: JwtPayload) {
    return this.ordersService.listOrders(query, user);
  }

  @Get('customers')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN_MANAGER, UserRole.OPERATIONAL_MANAGER, UserRole.SALES_OFFICE, UserRole.ACCOUNTS)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'List customers with aggregated PostgreSQL order and billing ledger metrics' })
  async listCustomers(@Query('search') search?: string, @Query('segment') segment?: string) {
    return this.ordersService.listCustomers({ search, segment });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get unified Order Master Record with all downstream relations' })
  async getOrderDetails(@Param('id') id: string, @Req() req: any) {
    const verifiedUser = this.extractVerifiedUser(req);
    return this.ordersService.getOrderDetails(id, verifiedUser);
  }

  @Post(':id/cancel')
  @UseGuards(JwtAuthGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Cancel an order before it moves to production' })
  async cancelOrder(
    @Param('id') id: string,
    @Body() body: { reason?: string },
    @CurrentUser() user: JwtPayload,
  ) {
    return this.ordersService.cancelOrder(id, body?.reason, user);
  }
}
