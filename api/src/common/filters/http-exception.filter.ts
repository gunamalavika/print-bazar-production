import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let payload: Record<string, any> = { message: 'Internal server error' };

    if (exception instanceof HttpException) {
      status = exception.getStatus();
      const res = exception.getResponse();
      payload = typeof res === 'object' && res !== null ? { ...(res as Record<string, any>) } : { message: res };
    } else if (exception instanceof Error) {
      this.logger.error(`Unhandled Exception: ${exception.message}`, exception.stack);
      payload = { message: exception.message };
    }

    const requestId =
      (request as any)?.developerContext?.requestId ||
      (request as any)?.requestId ||
      payload.requestId;

    response.status(status).json({
      statusCode: status,
      ...(payload.code ? { code: payload.code } : {}),
      ...(payload.message !== undefined ? { message: payload.message } : {}),
      ...(requestId ? { requestId } : {}),
      timestamp: new Date().toISOString(),
      path: request.url,
      error: payload,
    });
  }
}
