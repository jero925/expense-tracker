import { ApiBody, type ApiBodyOptions } from '@nestjs/swagger';
import { z } from 'zod';

type OpenApiBodySchema = Extract<ApiBodyOptions, { schema: unknown }>['schema'];

export function ApiJsonBody(schema: z.ZodType, example: unknown) {
  return ApiBody({
    schema: z.toJSONSchema(schema, { io: 'input', target: 'openapi-3.0' }) as OpenApiBodySchema,
    examples: { request: { value: example } },
  });
}
