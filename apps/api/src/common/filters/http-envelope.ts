import {
  ArgumentsHost,
  CallHandler,
  Catch,
  ExceptionFilter,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable, map } from 'rxjs';

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse();
    const request = ctx.getRequest();

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    const exceptionResponse =
      exception instanceof HttpException ? exception.getResponse() : null;

    let message = 'Internal server error';
    let details: unknown = undefined;

    if (typeof exceptionResponse === 'string') {
      message = exceptionResponse;
    } else if (exceptionResponse && typeof exceptionResponse === 'object') {
      const respObj = exceptionResponse as Record<string, unknown>;
      message = (respObj.message as string) || message;
      details = respObj.details || (Array.isArray(respObj.message) ? respObj.message : undefined);
    } else if (exception instanceof Error && status === HttpStatus.INTERNAL_SERVER_ERROR) {
      console.error('[UnhandledError]', request.url, exception.stack);
    }

    response.status(status).json({
      success: false,
      error: {
        code: HttpStatus[status] || 'INTERNAL_ERROR',
        message: Array.isArray(message) ? message.join('; ') : message,
        details,
        requestId: request.requestId,
        timestamp: new Date().toISOString(),
      },
    });
  }
}

@Injectable()
export class ResponseEnvelopeInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest();
    return next.handle().pipe(
      map((payload) => {
        if (payload && typeof payload === 'object' && 'success' in payload) {
          return payload;
        }
        return {
          success: true,
          data: payload,
          meta: {
            requestId: request.requestId,
            timestamp: new Date().toISOString(),
          },
        };
      }),
    );
  }
}
