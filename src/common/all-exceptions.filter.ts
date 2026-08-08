import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Response } from 'express';
import { ApiEnvelope } from './api-response';

/**
 * Renders every failure in the same envelope as a success:
 *
 *   { "success": false, "message": "Incorrect PIN", "data": null }
 *
 * The HTTP status code still carries the real meaning — this only makes the
 * body predictable, so a client reads `body.message` whether the call
 * succeeded or not and never has to branch on shape.
 *
 * `ValidationPipe` raises field errors as a string array. Those are joined into
 * `message` (what a cashier is shown) and kept intact in `errors` (what a
 * developer needs), rather than forcing `message` to be sometimes-a-list.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Exception');

  catch(exception: unknown, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    const req = host.switchToHttp().getRequest();

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    const { message, errors } = this.describe(exception);

    // An unexpected throw is a bug — log it with its stack, but never send the
    // internals to a terminal on a shop floor.
    if (status >= HttpStatus.INTERNAL_SERVER_ERROR) {
      this.logger.error(`${req.method} ${req.url} — ${message}`, (exception as Error)?.stack);
    }

    const body: ApiEnvelope<null> = {
      success: false,
      message:
        status >= HttpStatus.INTERNAL_SERVER_ERROR ? 'Something went wrong on our side.' : message,
      data: null,
      ...(errors?.length ? { errors } : {}),
    };

    res.status(status).json(body);
  }

  private describe(exception: unknown): { message: string; errors?: string[] } {
    if (exception instanceof HttpException) {
      const response = exception.getResponse();

      if (typeof response === 'string') return { message: response };

      const raw = (response as { message?: string | string[] })?.message;
      if (Array.isArray(raw)) return { message: raw.join('. '), errors: raw };
      if (typeof raw === 'string') return { message: raw };

      return { message: exception.message };
    }

    return { message: (exception as Error)?.message ?? 'Unexpected error' };
  }
}
