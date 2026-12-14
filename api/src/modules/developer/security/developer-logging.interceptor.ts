import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  HttpException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable, tap } from 'rxjs';
import { PrismaService } from '../../prisma/prisma.service';
import { DEVELOPER_OPERATION_KEY, AuthenticatedDeveloperContext } from './developer-decorators';

@Injectable()
export class DeveloperLoggingInterceptor implements NestInterceptor {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reflector: Reflector,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const start = Date.now();
    const http = context.switchToHttp();
    const req = http.getRequest();
    const res = http.getResponse();

    const operation =
      this.reflector.getAllAndOverride<string>(DEVELOPER_OPERATION_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) || `${req.method} ${(req.originalUrl || req.url || '').split('?')[0]}`;

    const devCtx: AuthenticatedDeveloperContext | undefined = req.developerContext;
    const requestId: string = devCtx?.requestId || req.developerRequestId || `req_${Date.now()}`;

    if (res?.setHeader) {
      res.setHeader('X-Request-Id', requestId);
    }

    const recordLog = (status: number, errorCode?: string) => {
      const latencyMs = Math.max(0, Date.now() - start);
      const cleanPath = (req.originalUrl || req.url || '/').split('?')[0];
      void this.prisma.developerApiRequestLog
        .create({
          data: {
            requestId,
            applicationId: devCtx?.applicationId || null,
            apiKeyId: devCtx?.apiKeyId || null,
            operation,
            method: req.method || 'GET',
            path: cleanPath,
            httpStatus: status,
            latencyMs,
            errorCode: errorCode || null,
            ipAddress: devCtx?.clientIp || null,
          },
        })
        .catch(() => {});

      if (status >= 400 && devCtx?.applicationId) {
        const now = new Date();
        const dayStart = new Date(
          Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), 0, 0, 0, 0),
        );
        void this.prisma.developerApiUsage
          .updateMany({
            where: {
              applicationId: devCtx.applicationId,
              windowType: 'DAY',
              windowStart: dayStart,
            },
            data: { errorCount: { increment: 1 } },
          })
          .catch(() => {});
      }
    };

    return next.handle().pipe(
      tap({
        next: () => {
          recordLog(res?.statusCode || 200);
        },
        error: (err) => {
          const status = err instanceof HttpException ? err.getStatus() : 500;
          const resp = err instanceof HttpException ? (err.getResponse() as any) : null;
          const errCode = typeof resp === 'object' && resp?.code ? String(resp.code) : err?.name || 'INTERNAL_ERROR';
          recordLog(status, errCode);
        },
      }),
    );
  }
}
