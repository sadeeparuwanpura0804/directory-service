import { OpenAPIObject } from '@nestjs/swagger';
import { DEFAULT_SUCCESS_MESSAGE, RAW_RESPONSE_EXTENSION } from './api-response';

/**
 * Rewrites the generated OpenAPI document so every response is shown inside the
 * standard envelope.
 *
 * `ResponseInterceptor` wraps responses at runtime, which Swagger cannot see —
 * without this pass the published contract would advertise bare payloads while
 * the service sends enveloped ones, and every frontend's codegen would be
 * wrong. Doing it here, once, is why no `@ApiResponse({ type: X })` in any
 * controller had to change.
 */
export function wrapDocumentInEnvelope(document: OpenAPIObject): OpenAPIObject {
  document.components ??= {};
  document.components.schemas ??= {};

  document.components.schemas.ErrorEnvelope = {
    type: 'object',
    required: ['success', 'message', 'data'],
    properties: {
      success: { type: 'boolean', example: false },
      message: {
        type: 'string',
        description: 'Safe to show a user.',
        example: 'Device could not be verified',
      },
      data: { type: 'object', nullable: true, example: null },
      errors: {
        type: 'array',
        items: { type: 'string' },
        description: 'Field-level validation failures, when there are any.',
      },
    },
  } as never;

  for (const path of Object.values(document.paths ?? {})) {
    for (const operation of Object.values(path ?? {})) {
      const op = operation as {
        responses?: Record<string, any>;
        [RAW_RESPONSE_EXTENSION]?: boolean;
      };
      if (!op?.responses || op[RAW_RESPONSE_EXTENSION]) continue;

      for (const [code, response] of Object.entries(op.responses)) {
        if (code.startsWith('2')) {
          const schema = response?.content?.['application/json']?.schema;

          // A 204 has no body to wrap; anything else gets its payload moved
          // under `data`.
          if (!schema) continue;
          response.content['application/json'].schema = {
            type: 'object',
            required: ['success', 'message', 'data'],
            properties: {
              success: { type: 'boolean', example: true },
              message: { type: 'string', example: DEFAULT_SUCCESS_MESSAGE },
              data: schema,
            },
          };
        } else {
          response.content = {
            'application/json': { schema: { $ref: '#/components/schemas/ErrorEnvelope' } },
          };
        }
      }
    }
  }

  return document;
}
