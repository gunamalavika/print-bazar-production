import {
  IsString,
  IsOptional,
  IsEmail,
  MinLength,
  MaxLength,
  IsBoolean,
  IsIn,
  IsInt,
  Min,
  Max,
  IsObject,
  IsArray,
  ValidateNested,
  Matches,
  ArrayNotEmpty,
  ArrayUnique,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { DeveloperVariantLineDto } from './developer-api.dto';
import { DEVELOPER_WEBHOOK_EVENTS, DeveloperWebhookEventName } from '../constants/developer-scopes';

// ==========================================
// 1. CUSTOMER MANAGEMENT DTOs
// ==========================================

export class DeveloperRegisterCustomerDto {
  @ApiProperty({ example: 'Aarav Sharma' })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  fullName: string;

  @ApiProperty({ example: 'aarav.sharma@example.com' })
  @IsEmail()
  email: string;

  @ApiProperty({ example: '+919876543210' })
  @IsString()
  @MinLength(8)
  @MaxLength(20)
  phone: string;

  @ApiProperty({ example: 'StrongPass!2026', minLength: 8 })
  @IsString()
  @MinLength(8)
  @MaxLength(128)
  password: string;

  @ApiPropertyOptional({ example: 'Acme Print Works Pvt Ltd' })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  companyName?: string;

  @ApiPropertyOptional({ example: '29ABCDE1234F1Z5' })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  gstin?: string;
}

export class DeveloperCustomerLoginDto {
  @ApiProperty({ example: 'aarav.sharma@example.com', description: 'Customer email or mobile number' })
  @IsString()
  @MinLength(3)
  @MaxLength(160)
  identifier: string;

  @ApiProperty({ example: 'StrongPass!2026' })
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  password: string;
}

export class DeveloperUpdateCustomerProfileDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  fullName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(8)
  @MaxLength(20)
  phone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(160)
  companyName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(20)
  gstin?: string;
}

export class DeveloperCreateAddressDto {
  @ApiPropertyOptional({ enum: ['SHIPPING', 'BILLING'], default: 'SHIPPING' })
  @IsOptional()
  @IsIn(['SHIPPING', 'BILLING'])
  type?: 'SHIPPING' | 'BILLING';

  @ApiProperty({ example: 'Aarav Sharma' })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  contactName: string;

  @ApiProperty({ example: '+919876543210' })
  @IsString()
  @MinLength(8)
  @MaxLength(20)
  phone: string;

  @ApiProperty({ example: '42 MG Road, Indiranagar' })
  @IsString()
  @MinLength(3)
  @MaxLength(240)
  street: string;

  @ApiPropertyOptional({ example: 'Near Metro Station' })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  landmark?: string;

  @ApiProperty({ example: 'Bengaluru' })
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  city: string;

  @ApiProperty({ example: 'Karnataka' })
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  state: string;

  @ApiProperty({ example: '560001' })
  @IsString()
  @Matches(/^[1-9][0-9]{5}$/, { message: 'postalCode must be a valid 6-digit Indian PIN code' })
  postalCode: string;

  @ApiPropertyOptional({ default: 'India' })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  country?: string;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;
}

export class DeveloperUpdateAddressDto {
  @ApiPropertyOptional({ enum: ['SHIPPING', 'BILLING'] })
  @IsOptional()
  @IsIn(['SHIPPING', 'BILLING'])
  type?: 'SHIPPING' | 'BILLING';

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  contactName?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(8)
  @MaxLength(20)
  phone?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(3)
  @MaxLength(240)
  street?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(160)
  landmark?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  city?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  state?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Matches(/^[1-9][0-9]{5}$/, { message: 'postalCode must be a valid 6-digit Indian PIN code' })
  postalCode?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;
}

// ==========================================
// 2. ARTWORK & FILE UPLOAD DTOs
// ==========================================

export class DeveloperPresignUploadDto {
  @ApiProperty({ example: 'visiting-card-front.pdf' })
  @IsString()
  @MinLength(1)
  @MaxLength(220)
  originalFileName: string;

  @ApiProperty({ example: 'application/pdf' })
  @IsString()
  contentType: string;

  @ApiProperty({ example: 2048576, minimum: 1, maximum: 104857600 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(104857600)
  fileSize: number;

  @ApiPropertyOptional({ enum: ['ARTWORK', 'REFERENCE'], default: 'ARTWORK' })
  @IsOptional()
  @IsIn(['ARTWORK', 'REFERENCE'])
  purpose?: 'ARTWORK' | 'REFERENCE';

  @ApiPropertyOptional({ example: 'seed-premium-business-cards' })
  @IsOptional()
  @IsString()
  productId?: string;

  @ApiPropertyOptional({ example: 'front', description: 'Artwork slot key (e.g., front, back, variant_M_black)' })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  slotKey?: string;
}

export class DeveloperCompleteUploadDto {
  @ApiPropertyOptional({ default: false, description: 'Accept resolution warning if image is below recommended MP' })
  @IsOptional()
  @IsBoolean()
  warningAccepted?: boolean;
}

// ==========================================
// 3. SHOPPING CART DTOs
// ==========================================

export class DeveloperAddCartItemDto {
  @ApiProperty({ example: 'seed-premium-business-cards' })
  @IsString()
  productId: string;

  @ApiProperty({ example: 1000, minimum: 1 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  quantity: number;

  @ApiPropertyOptional({ type: Object })
  @IsOptional()
  @IsObject()
  fieldValues?: Record<string, any>;

  @ApiPropertyOptional({ type: [DeveloperVariantLineDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DeveloperVariantLineDto)
  variantLines?: DeveloperVariantLineDto[];

  @ApiPropertyOptional({ type: Object, description: 'Map of slotKey -> verified DeveloperUploadAsset ID (e.g. { front: "uuid", back: "uuid" })' })
  @IsOptional()
  @IsObject()
  artworkUploadIds?: Record<string, string>;

  @ApiPropertyOptional({ type: [String], description: 'Array of verified REFERENCE DeveloperUploadAsset IDs' })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  referenceUploadIds?: string[];

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  hasDesignService?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  designBrief?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(160)
  jobName?: string;
}

export class DeveloperUpdateCartItemDto {
  @ApiPropertyOptional({ minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  quantity?: number;

  @ApiPropertyOptional({ type: Object })
  @IsOptional()
  @IsObject()
  fieldValues?: Record<string, any>;

  @ApiPropertyOptional({ type: [DeveloperVariantLineDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DeveloperVariantLineDto)
  variantLines?: DeveloperVariantLineDto[];

  @ApiPropertyOptional({ type: Object })
  @IsOptional()
  @IsObject()
  artworkUploadIds?: Record<string, string>;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  referenceUploadIds?: string[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  hasDesignService?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  designBrief?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(160)
  jobName?: string;
}

// ==========================================
// 4. ORDER PREVIEW, CREATE & CANCELLATION DTOs
// ==========================================

export class DeveloperOrderPreviewRequestDto {
  @ApiPropertyOptional({ description: 'Use active cart ID (omit to use current active cart)' })
  @IsOptional()
  @IsString()
  cartId?: string;

  @ApiPropertyOptional({ type: [DeveloperAddCartItemDto], description: 'Optional explicit items list if not using cart' })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => DeveloperAddCartItemDto)
  items?: DeveloperAddCartItemDto[];

  @ApiPropertyOptional({ description: 'Owned customer shipping Address ID (required for COURIER delivery)' })
  @IsOptional()
  @IsString()
  shippingAddressId?: string;

  @ApiPropertyOptional({ description: 'Owned customer billing Address ID' })
  @IsOptional()
  @IsString()
  billingAddressId?: string;

  @ApiPropertyOptional({ enum: ['COURIER', 'STORE_PICKUP'], default: 'COURIER' })
  @IsOptional()
  @IsIn(['COURIER', 'STORE_PICKUP'])
  deliveryMethod?: 'COURIER' | 'STORE_PICKUP';

  @ApiPropertyOptional({ enum: ['FULL', 'SPLIT_50'], default: 'FULL' })
  @IsOptional()
  @IsIn(['FULL', 'SPLIT_50'])
  paymentMode?: 'FULL' | 'SPLIT_50';

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  customerNotes?: string;
}

export class DeveloperCreateOrderRequestDto {
  @ApiProperty({ description: 'Preview ID returned by POST /developer/orders/preview' })
  @IsString()
  previewId: string;

  @ApiProperty({ description: 'Exact confirmationHash returned by POST /developer/orders/preview' })
  @IsString()
  confirmationHash: string;

  @ApiProperty({ description: 'Must be explicitly true confirming customer accepted final payable amount and specs' })
  @IsBoolean()
  customerConfirmed: boolean;
}

export class DeveloperCancelOrderDto {
  @ApiProperty({ example: 'Customer requested cancellation before production' })
  @IsString()
  @MinLength(3)
  @MaxLength(500)
  reason: string;

  @ApiProperty({ description: 'Explicit customer confirmation to cancel' })
  @IsBoolean()
  customerConfirmed: boolean;
}

// ==========================================
// 5. DESIGN BRIEF & PROOF APPROVAL DTOs
// ==========================================

export class DeveloperDesignBriefDto {
  @ApiPropertyOptional({ description: 'Target order item ID (defaults to first item)' })
  @IsOptional()
  @IsString()
  orderItemId?: string;

  @ApiProperty({ example: 'Use brand yellow #F4C41C and bold black typography on front.' })
  @IsString()
  @MinLength(5)
  @MaxLength(2000)
  designBrief: string;

  @ApiPropertyOptional({ type: [String], description: 'Verified REFERENCE DeveloperUploadAsset IDs' })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  referenceUploadIds?: string[];
}

export class DeveloperApproveProofDto {
  @ApiProperty({ description: 'Must be explicitly true confirming customer approves this exact proof version for print' })
  @IsBoolean()
  customerConfirmed: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  customerNotes?: string;
}

export class DeveloperRequestRevisionDto {
  @ApiProperty({ example: 'Please increase logo size by 15% and adjust bottom phone number alignment.' })
  @IsString()
  @MinLength(5)
  @MaxLength(1500)
  revisionFeedback: string;
}

// ==========================================
// 6. PAYMENTS DTOs
// ==========================================

export class DeveloperCreatePaymentSessionDto {
  @ApiPropertyOptional({ enum: ['RAZORPAY', 'UPI', 'CREDIT_CARD', 'DEBIT_CARD'], default: 'RAZORPAY' })
  @IsOptional()
  @IsIn(['RAZORPAY', 'UPI', 'CREDIT_CARD', 'DEBIT_CARD'])
  method?: 'RAZORPAY' | 'UPI' | 'CREDIT_CARD' | 'DEBIT_CARD';
}

// ==========================================
// 7. WEBHOOK DTOs
// ==========================================

export class DeveloperCreateWebhookDto {
  @ApiProperty({ example: 'https://hooks.partner-app.com/print-bazaar' })
  @IsString()
  @MinLength(10)
  @MaxLength(500)
  url: string;

  @ApiPropertyOptional({ example: 'Production order & dispatch webhook receiver' })
  @IsOptional()
  @IsString()
  @MaxLength(250)
  description?: string;

  @ApiProperty({ isArray: true, enum: DEVELOPER_WEBHOOK_EVENTS, example: ['order.created', 'payment.confirmed', 'order.dispatched'] })
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsIn(DEVELOPER_WEBHOOK_EVENTS as unknown as string[], { each: true })
  events: DeveloperWebhookEventName[];
}

export class DeveloperUpdateWebhookDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(10)
  @MaxLength(500)
  url?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(250)
  description?: string;

  @ApiPropertyOptional({ isArray: true, enum: DEVELOPER_WEBHOOK_EVENTS })
  @IsOptional()
  @IsArray()
  @ArrayNotEmpty()
  @ArrayUnique()
  @IsIn(DEVELOPER_WEBHOOK_EVENTS as unknown as string[], { each: true })
  events?: DeveloperWebhookEventName[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
