import { Controller, Get, Post, Body, Param, Query } from '@nestjs/common';
import { ApiTags, ApiOperation } from '@nestjs/swagger';
import { ProductsService } from './products.service';
import { NavigationService } from './navigation.service';
import { WatchAndBuyService } from './watch-and-buy.service';

@ApiTags('products')
@Controller('products')
export class ProductsController {
  constructor(
    private readonly productsService: ProductsService,
    private readonly navigationService: NavigationService,
    private readonly watchAndBuyService: WatchAndBuyService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'List all published products in catalog' })
  async listProducts(
    @Query('categoryId') categoryId?: string,
    @Query('search') search?: string,
    @Query('featured') featured?: string,
  ) {
    return this.productsService.listProducts(categoryId, search, featured === 'true' ? true : undefined);
  }

  @Get('categories')
  @ApiOperation({ summary: 'List published product categories' })
  async listCategories() {
    return this.productsService.listCategories();
  }

  @Get('site-settings')
  @ApiOperation({ summary: 'Get public storefront site settings (hero image & header marquee)' })
  async getSiteSettings() {
    return this.productsService.getSiteSettings();
  }

  @Post('about-enquiry')
  @ApiOperation({ summary: 'Submit an enquiry from the About Us page' })
  async submitAboutEnquiry(
    @Body() body: { name: string; email: string; category: string; message?: string },
  ) {
    return this.productsService.submitAboutEnquiry(body);
  }

  @Post('request-quote')
  @ApiOperation({ summary: 'Submit a Request a Quote enquiry from the storefront' })
  async submitRequestQuote(
    @Body()
    body: {
      name: string;
      phone: string;
      email: string;
      productName: string;
      size?: string;
      material?: string;
      quantity: number;
      instructions?: string;
    },
  ) {
    return this.productsService.submitRequestQuote(body);
  }

  @Get('navigation')
  @ApiOperation({ summary: 'Get resolved public header navigation & mega menu tree' })
  async getPublicNavigation() {
    return this.navigationService.getPublicNavigation();
  }

  @Get('watch-and-buy')
  @ApiOperation({ summary: 'Get active Watch & Buy video showcase items and linked products' })
  async getPublicWatchAndBuy() {
    return this.watchAndBuyService.getPublicWatchAndBuy();
  }

  @Get(':slug')
  @ApiOperation({ summary: 'Get published product configuration schema and dynamic fields by slug' })
  async getProductBySlug(@Param('slug') slug: string) {
    return this.productsService.getProductBySlug(slug);
  }
}
