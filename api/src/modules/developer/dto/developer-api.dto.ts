import {
  IsString,
  IsOptional,
  IsInt,
  Min,
  Max,
  IsBoolean,
  IsIn,
  IsObject,
  IsArray,
  ValidateNested,
  Matches,
  IsNumber,
  IsISO8601,
  Length,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class DeveloperProductListQueryDto {
  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;

  @ApiPropertyOptional({ description: 'Search by product name, description, SKU, or tags' })
  @IsOptional()
  @IsString()
  search?: string;

  @ApiPropertyOptional({ description: 'Filter by category ID' })
  @IsOptional()
  @IsString()
  categoryId?: string;

  @ApiPropertyOptional({ description: 'Filter by category slug' })
  @IsOptional()
  @IsString()
  categorySlug?: string;

  @ApiPropertyOptional({ description: 'Filter products updated after this ISO-8601 timestamp' })
  @IsOptional()
  @IsISO8601()
  updatedSince?: string;

  @ApiPropertyOptional({ description: 'Filter featured products only ("true")' })
  @IsOptional()
  @IsString()
  featured?: string;
}

export class DeveloperValidateOptionsDto {
  @ApiProperty({ example: 'seed-premium-business-cards', description: 'Product UUID, slug, or SKU' })
  @IsString()
  productId: string;

  @ApiProperty({
    type: Object,
    example: { paper_stock: '350_gsm_art_card', lamination: 'matte_lamination' },
  })
  @IsObject()
  fieldValues: Record<string, any>;
}

export class DeveloperVariantLineDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  id?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  sku?: string;

  @ApiProperty({ type: Object, example: { size: 'M', color: 'black' } })
  @IsObject()
  combination: Record<string, string>;

  @ApiProperty({ minimum: 1, example: 50 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  quantity: number;
}

export class DeveloperQuoteRequestDto {
  @ApiProperty({ example: 'seed-premium-business-cards', description: 'Product UUID, slug, or SKU' })
  @IsString()
  productId: string;

  @ApiProperty({ minimum: 1, example: 1000 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  quantity: number;

  @ApiPropertyOptional({
    type: Object,
    example: { paper_stock: '350_gsm_art_card', lamination: 'matte_lamination' },
  })
  @IsOptional()
  @IsObject()
  fieldValues?: Record<string, any>;

  @ApiPropertyOptional({ type: [DeveloperVariantLineDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DeveloperVariantLineDto)
  variantLines?: DeveloperVariantLineDto[];

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  hasArtwork?: boolean;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  hasDesignService?: boolean;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  hasReferenceImage?: boolean;

  @ApiPropertyOptional({ example: '560001', description: '6-digit Indian PIN code' })
  @IsOptional()
  @IsString()
  @Matches(/^[1-9][0-9]{5}$/, { message: 'shippingPincode must be a valid 6-digit Indian PIN code' })
  shippingPincode?: string;

  @ApiPropertyOptional({ enum: ['COURIER', 'STORE_PICKUP'], default: 'COURIER' })
  @IsOptional()
  @IsIn(['COURIER', 'STORE_PICKUP'])
  deliveryMethod?: 'COURIER' | 'STORE_PICKUP';

  @ApiPropertyOptional({ description: 'Explicit interstate tax override; derived automatically when pincode is matched' })
  @IsOptional()
  @IsBoolean()
  isInterState?: boolean;
}

export class DeveloperServiceabilityRequestDto {
  @ApiProperty({ example: '560001', description: '6-digit Indian PIN code' })
  @IsString()
  @Matches(/^[1-9][0-9]{5}$/, { message: 'pincode must be a valid 6-digit Indian PIN code' })
  pincode: string;
}

export class DeveloperShippingEstimateItemDto {
  @ApiProperty({ example: 'prod-uuid-001' })
  @IsString()
  productId: string;

  @ApiProperty({ minimum: 1, example: 500 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  quantity: number;
}

export class DeveloperShippingEstimateRequestDto {
  @ApiPropertyOptional({ example: 'prod-uuid-001' })
  @IsOptional()
  @IsString()
  productId?: string;

  @ApiProperty({ minimum: 1, example: 1000 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  quantity: number;

  @ApiPropertyOptional({ example: '560001' })
  @IsOptional()
  @IsString()
  @Matches(/^[1-9][0-9]{5}$/, { message: 'destinationPincode must be a valid 6-digit Indian PIN code' })
  destinationPincode?: string;

  @ApiPropertyOptional({ minimum: 0, example: 1150 })
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  orderSubtotal?: number;

  @ApiPropertyOptional({ enum: ['COURIER', 'STORE_PICKUP'], default: 'COURIER' })
  @IsOptional()
  @IsIn(['COURIER', 'STORE_PICKUP'])
  deliveryMethod?: 'COURIER' | 'STORE_PICKUP';

  @ApiPropertyOptional({ type: [DeveloperShippingEstimateItemDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DeveloperShippingEstimateItemDto)
  items?: DeveloperShippingEstimateItemDto[];
}

export class DeveloperOtpRequestDto {
  @ApiProperty({ example: '+919876543210', description: 'Customer registered mobile number or email' })
  @IsString()
  @Length(5, 160)
  identifier: string;

  @ApiPropertyOptional({ enum: ['SMS', 'WHATSAPP'], default: 'SMS' })
  @IsOptional()
  @IsIn(['SMS', 'WHATSAPP'])
  channel?: 'SMS' | 'WHATSAPP';
}

export class DeveloperOtpVerifyDto {
  @ApiProperty({ example: 'chal-uuid-001' })
  @IsString()
  challengeId: string;

  @ApiProperty({ example: '482910', description: '6-digit OTP entered by customer via secure channel' })
  @IsString()
  @Matches(/^[0-9]{6}$/, { message: 'otp must be a 6-digit numeric code' })
  otp: string;
}

export class DeveloperOrderListQueryDto {
  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @ApiPropertyOptional({ default: 10, minimum: 1, maximum: 50 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number = 10;
}
