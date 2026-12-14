import { SetMetadata, createParamDecorator, ExecutionContext } from '@nestjs/common';
import { DeveloperApiScopeName } from '../constants/developer-scopes';

export const DEVELOPER_SCOPES_KEY = 'developer_scopes';
export const DEVELOPER_OPERATION_KEY = 'developer_operation';

export const RequireDeveloperScopes = (...scopes: DeveloperApiScopeName[]) =>
  SetMetadata(DEVELOPER_SCOPES_KEY, scopes);

export const DeveloperOperation = (operationId: string) =>
  SetMetadata(DEVELOPER_OPERATION_KEY, operationId);

export interface AuthenticatedDeveloperContext {
  requestId: string;
  applicationId: string;
  applicationName: string;
  environment: 'PRODUCTION' | 'SANDBOX';
  apiKeyId: string;
  keyId: string;
  scopes: string[];
  rateLimitPerMinute: number;
  rateLimitPerDay: number;
  clientIp: string;
}

export const DeveloperContext = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedDeveloperContext => {
    const request = ctx.switchToHttp().getRequest();
    return request.developerContext;
  },
);
