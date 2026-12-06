import { z } from 'zod';

/**
 * Standard business status codes returned inside ApiResponse.code.
 * 0 indicates success; non-zero codes mirror HTTP semantics with sub-codes.
 */
export const ErrorCode = {
  OK: 0,
  BAD_REQUEST: 40000,
  VALIDATION_ERROR: 40001,
  UNAUTHORIZED: 40100,
  TOKEN_EXPIRED: 40101,
  FORBIDDEN: 40300,
  NOT_FOUND: 40400,
  CONFLICT: 40900,
  PAYLOAD_TOO_LARGE: 41300,
  UNSUPPORTED_MEDIA_TYPE: 41500,
  RATE_LIMITED: 42900,
  INTERNAL_ERROR: 50000,
  SERVICE_UNAVAILABLE: 50300,
} as const;

export type ErrorCodeValue = (typeof ErrorCode)[keyof typeof ErrorCode];

/** Unified RESTful response envelope shared across Hono backend and React frontend. */
export interface ApiResponse<T = null> {
  code: ErrorCodeValue;
  message: string;
  error: string | null;
  data: T;
}

export interface PageQuery {
  page: number;
  pageSize: number;
  keyword?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface PageResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export function firstQueryValue(value: unknown): unknown {
  return Array.isArray(value) ? value[0] : value;
}

export const pageQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(10),
  keyword: z.string().trim().max(120).optional(),
  sortBy: z.string().trim().max(64).optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
});
