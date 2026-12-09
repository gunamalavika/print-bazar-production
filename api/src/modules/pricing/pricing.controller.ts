import { Controller, Get, Post, Body, HttpCode, HttpStatus, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { PricingService, QuoteCalculationRequestDto } from './pricing.service';
import { JwtAuthGuard, RolesGuard } from '../../common/guards/auth.guard';
import { Roles } from '../../common/decorators/auth.decorator';
import { UserRole } from '../../common/types/roles';

@ApiTags('pricing')
@Controller('pricing')
export class PricingController {
  constructor(private readonly pricingService: PricingService) {}

  @Post('calculate-quote')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Calculate authoritative server-side quote for a product configuration' })
  @ApiResponse({ status: 200, description: 'Authoritative price quote calculated' })
  async calculateQuote(@Body() body: QuoteCalculationRequestDto) {
    return this.pricingService.calculateQuote(body);
  }

  @Get('catalog-rates')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(
    UserRole.ADMIN_MANAGER,
    UserRole.OPERATIONAL_MANAGER,
    UserRole.SALES_OFFICE,
    UserRole.ACCOUNTS,
  )
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get real database pricing configurations, option modifiers, and press work centers' })
  async getCatalogRates() {
    return this.pricingService.getCatalogRates();
  }
}
