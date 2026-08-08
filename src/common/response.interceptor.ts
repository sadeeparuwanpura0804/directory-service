import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import {
  ApiEnvelope,
  DEFAULT_SUCCESS_MESSAGE,
  isEnvelope,
  RAW_RESPONSE_KEY,
  RESPONSE_MESSAGE_KEY,
} from './api-response';

/**
 * Wraps every successful handler return in the standard envelope.
 *
 * Registered once, globally, in `main.ts`. Controllers and services keep
 * returning plain payloads — that is deliberate: the envelope is a transport
 * concern, and burying it in each handler would mean 40 places to change the
 * next time the shape moves.
 */
@Injectable()
export class ResponseInterceptor<T> implements NestInterceptor<T, ApiEnvelope<T> | T> {
  constructor(private readonly reflector: Reflector) {}

  intercept(context: ExecutionContext, next: CallHandler<T>): Observable<ApiEnvelope<T> | T> {
    const isRaw = this.reflector.getAllAndOverride<boolean>(RAW_RESPONSE_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isRaw) return next.handle();

    const message =
      this.reflector.getAllAndOverride<string>(RESPONSE_MESSAGE_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? DEFAULT_SUCCESS_MESSAGE;

    return next.handle().pipe(
      map((data) => {
        // A handler that already produced an envelope keeps it — otherwise a
        // proxied or re-emitted response would end up nested twice.
        if (isEnvelope(data)) return data as ApiEnvelope<T>;

        return {
          success: true,
          message,
          // A 204 handler returns undefined; `data` stays explicitly null so
          // the key is never simply missing.
          data: data === undefined ? null : data,
        };
      }),
    );
  }
}
