import {
  IsString,
  IsOptional,
  IsArray,
  IsIn,
  IsInt,
  Min,
  Max,
  IsBoolean,
  IsISO8601,
  ArrayUnique,
  MaxLength,
  MinLength,
  IsObject,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { DEVELOPER_API_SCOPES, DeveloperApiScopeName } from '../constants/developer-scopes';

export class CreateDeveloperApplicationDto {
  @ApiProperty({ example: 'NIJA Voice AI Agent' })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name: string;

  @ApiPropertyOptional({ example: 'External AI voice and customer support assistant hosted on InstaBox' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @ApiPropertyOptional({ enum: ['PRODUCTION', 'SANDBOX'], default: 'PRODUCTION' })
  @IsOptional()
  @IsIn(['PRODUCTION', 'SANDBOX'])
  environment?: 'PRODUCTION' | 'SANDBOX';

  @ApiProperty({
    isArray: true,
    enum: DEVELOPER_API_SCOPES,
    example: ['categories:read', 'products:read', 'pricing:calculate', 'shipping:calculate'],
  })
  @IsArray()
  @ArrayUnique()
  @IsIn(DEVELOPER_API_SCOPES as unknown as string[], { each: true })
  scopes: DeveloperApiScopeName[];

  @ApiPropertyOptional({ default: 60, minimum: 1, maximum: 5000 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5000)
  rateLimitPerMinute?: number;

  @ApiPropertyOptional({ default: 5000, minimum: 10, maximum: 500000 })
  @IsOptional()
  @IsInt()
  @Min(10)
  @Max(500000)
  rateLimitPerDay?: number;

  @ApiPropertyOptional({ isArray: true, type: String, example: ['203.0.113.10'] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  ipAllowlist?: string[];
}

export class UpdateDeveloperApplicationDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @ApiPropertyOptional({ enum: ['ACTIVE', 'SUSPENDED', 'REVOKED'] })
  @IsOptional()
  @IsIn(['ACTIVE', 'SUSPENDED', 'REVOKED'])
  status?: 'ACTIVE' | 'SUSPENDED' | 'REVOKED';

  @ApiPropertyOptional({ isArray: true, enum: DEVELOPER_API_SCOPES })
  @IsOptional()
  @IsArray()
  @ArrayUnique()
  @IsIn(DEVELOPER_API_SCOPES as unknown as string[], { each: true })
  scopes?: DeveloperApiScopeName[];

  @ApiPropertyOptional({ minimum: 1, maximum: 5000 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5000)
  rateLimitPerMinute?: number;

  @ApiPropertyOptional({ minimum: 10, maximum: 500000 })
  @IsOptional()
  @IsInt()
  @Min(10)
  @Max(500000)
  rateLimitPerDay?: number;

  @ApiPropertyOptional({ isArray: true, type: String })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  ipAllowlist?: string[];
}

export class GenerateDeveloperCredentialDto {
  @ApiPropertyOptional({ example: 'InstaBox Primary Key' })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  name?: string;

  @ApiPropertyOptional({ example: '2027-06-01T00:00:00.000Z', description: 'Optional ISO-8601 expiration timestamp' })
  @IsOptional()
  @IsISO8601()
  expiresAt?: string;
}

export class RotateDeveloperCredentialDto {
  @ApiPropertyOptional({ example: '2027-06-01T00:00:00.000Z' })
  @IsOptional()
  @IsISO8601()
  expiresAt?: string;

  @ApiPropertyOptional({ default: true, description: 'Revoke previous key immediately upon rotation' })
  @IsOptional()
  @IsBoolean()
  revokePrevious?: boolean;
}

export class UpdateDeveloperSettingsDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  integrationEnabled?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  sandboxEnabled?: boolean;

  @ApiPropertyOptional({ minimum: 1, maximum: 5000 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(5000)
  defaultRateLimitPerMinute?: number;

  @ApiPropertyOptional({ minimum: 10, maximum: 500000 })
  @IsOptional()
  @IsInt()
  @Min(10)
  @Max(500000)
  defaultRateLimitPerDay?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 365 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(365)
  logRetentionDays?: number;

  @ApiPropertyOptional({ minimum: 30, maximum: 900 })
  @IsOptional()
  @IsInt()
  @Min(30)
  @Max(900)
  timestampToleranceSeconds?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  requireHttpsInProduction?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  otpEnabled?: boolean;

  @ApiPropertyOptional({ minimum: 60, maximum: 900 })
  @IsOptional()
  @IsInt()
  @Min(60)
  @Max(900)
  otpExpirySeconds?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 10 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(10)
  otpMaxAttempts?: number;
}

export class ExplorerExecuteRequestDto {
  @ApiProperty({ example: 'listCatalogProducts' })
  @IsString()
  operationId: string;

  @ApiPropertyOptional({ description: 'Optional applicationId to simulate scope checks' })
  @IsOptional()
  @IsString()
  applicationId?: string;

  @ApiPropertyOptional({ type: Object })
  @IsOptional()
  @IsObject()
  pathParams?: Record<string, string>;

  @ApiPropertyOptional({ type: Object })
  @IsOptional()
  @IsObject()
  queryParams?: Record<string, any>;

  @ApiPropertyOptional({ type: Object })
  @IsOptional()
  @IsObject()
  body?: Record<string, any>;
}
