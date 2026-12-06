import { z } from 'zod';
import { BROWSER_AUTH_HEADER, BROWSER_AUTH_MODE } from '@shared/auth';
import { UPLOAD_ALLOWED_MIME_TYPES, UPLOAD_MAX_SIZE_BYTES } from '@shared/upload';
import { responseSchema, string } from './schemas';

export type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';
export type Operation = ReturnType<typeof operation>;

const errorSchema = z.toJSONSchema(
  z.object({
    code: z.number().int(),
    message: string,
    error: string,
    data: z.null(),
  }),
);

export function operation(
  path: string,
  summary: string,
  success: z.ZodType | 'binary',
  options: {
    status?: 200 | 201;
    body?: z.ZodType | 'multipart';
    optionalBody?: boolean;
    browserSession?: string;
    query?: z.ZodObject;
    permission?: string;
    public?: boolean;
    errors?: readonly number[];
  },
) {
  const params = [...path.matchAll(/\{(\w+)\}/g)].map((match) => ({
    name: match[1],
    in: 'path',
    required: true,
    schema: { type: 'string' },
  }));
  const parameters = [
    ...params,
    ...(options.browserSession
      ? [
          {
            name: BROWSER_AUTH_HEADER,
            in: 'header',
            required: false,
            schema: { type: 'string', enum: [BROWSER_AUTH_MODE] },
            description: options.browserSession,
          },
        ]
      : []),
    ...Object.entries(options.query?.shape ?? {}).map(([name, schema]) => ({
      name,
      in: 'query',
      required: false,
      schema: z.toJSONSchema(schema, { io: 'input' }),
    })),
  ];
  const content =
    success === 'binary'
      ? { 'application/octet-stream': { schema: { type: 'string', format: 'binary' } } }
      : {
          'application/json': {
            schema: responseSchema(
              z.object({
                code: z.literal(0),
                message: string,
                error: z.null(),
                data: success,
              }),
            ),
          },
        };
  const responses: Record<number, object> = {
    [options.status ?? 200]: {
      description: options.status === 201 ? 'Created' : 'OK',
      content,
    },
  };
  const errors = new Set([
    500,
    ...(options.public ? [] : [401]),
    ...(options.permission ? [403] : []),
    ...(options.body ? [400, 413] : []),
    ...(options.errors ?? []),
  ]);
  const descriptions: Record<number, string> = {
    400: 'Invalid request',
    401: 'Authentication required or session unavailable',
    403: 'Permission denied',
    404: 'Resource not found',
    409: 'Conflict',
    413: 'Payload too large',
    415: 'Unsupported media type',
    429: 'Login limit reached',
    500: 'Internal error',
    503: 'Storage unavailable',
  };
  for (const code of errors) {
    responses[code] = {
      description: descriptions[code],
      content: { 'application/json': { schema: errorSchema } },
      ...(code === 429
        ? { headers: { 'Retry-After': { schema: { type: 'integer' } } } }
        : {}),
    };
  }

  return {
    summary,
    ...(parameters.length ? { parameters } : {}),
    ...(options.public ? { security: [] } : {}),
    ...(options.permission ? { 'x-required-permission': options.permission } : {}),
    ...(options.body
      ? {
          requestBody: {
            required: !options.optionalBody,
            content:
              options.body === 'multipart'
                ? {
                    'multipart/form-data': {
                      schema: {
                        type: 'object',
                        required: ['file'],
                        properties: {
                          file: {
                            type: 'string',
                            format: 'binary',
                            description: `Up to ${UPLOAD_MAX_SIZE_BYTES} bytes. MIME types: ${UPLOAD_ALLOWED_MIME_TYPES.join(', ')}`,
                          },
                        },
                      },
                    },
                  }
                : {
                    'application/json': {
                      schema: z.toJSONSchema(options.body, { io: 'input' }),
                    },
                  },
          },
        }
      : {}),
    responses,
  };
}
