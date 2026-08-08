import { applyDecorators, SetMetadata } from '@nestjs/common';
import { ApiExtension } from '@nestjs/swagger';

/**
 * The single response shape for every endpoint in this service.
 *
 *   { "success": true, "message": "...", "data": { ... } }
 *
 * `data` always holds the payload and nothing else — no envelope fields leak
 * into it, and no payload fields leak out of it. Errors use the same shape with
 * `success: false` and `data: null`, so a client can read one structure whether
 * a call worked or not.
 *
 * Applied globally by `ResponseInterceptor` and `AllExceptionsFilter`; handlers
 * keep returning plain payloads and know nothing about this.
 */
export interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T | null;
  /** Field-level validation failures. Present only when they exist. */
  errors?: string[];
}

export const DEFAULT_SUCCESS_MESSAGE = 'Request completed successfully.';

/**
 * Override the envelope's `message` for one handler.
 *
 *   @ResponseMessage('Signed in.')
 *   @Post('pin')
 */
export const RESPONSE_MESSAGE_KEY = 'responseMessage';
export const ResponseMessage = (message: string) =>
  SetMetadata(RESPONSE_MESSAGE_KEY, message);

/**
 * Return a handler's value verbatim, unwrapped.
 *
 * For routes whose body is dictated by something other than us — a probe an
 * orchestrator parses, a webhook signature, a file download. Reach for it
 * rarely; the point of the envelope is that it is everywhere.
 */
export const RAW_RESPONSE_KEY = 'rawResponse';
export const RAW_RESPONSE_EXTENSION = 'x-raw-response';

// Also tags the OpenAPI operation, so the document transform in
// `swagger-envelope.ts` leaves this route's schema alone and the published
// contract keeps matching what the route actually sends.
export const RawResponse = () =>
  applyDecorators(SetMetadata(RAW_RESPONSE_KEY, true), ApiExtension(RAW_RESPONSE_EXTENSION, true));

/** True when `value` already looks like an envelope, so we never double-wrap. */
export function isEnvelope(value: unknown): value is ApiEnvelope<unknown> {
  return (
    typeof value === 'object' &&
    value !== null &&
    'success' in value &&
    'data' in value &&
    'message' in value
  );
}
