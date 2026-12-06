import type { Context } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import {
  ErrorCode,
  type ApiResponse,
  type ErrorCodeValue,
  type PageResult,
} from '@shared/api';

export function ok<T>(
  c: Context,
  data: T,
  message = 'OK',
  status: ContentfulStatusCode = 200,
) {
  const body: ApiResponse<T> = {
    code: ErrorCode.OK,
    message,
    error: null,
    data,
  };
  return c.json(body, status);
}

export function created<T>(c: Context, data: T, message = 'Created') {
  return ok(c, data, message, 201);
}

export function paginated<T>(c: Context, result: PageResult<T>, message = 'OK') {
  return ok(c, result, message, 200);
}

export function fail(
  c: Context,
  status: ContentfulStatusCode,
  code: ErrorCodeValue,
  message: string,
  errorCode: string,
) {
  const body: ApiResponse<null> = {
    code,
    message,
    error: errorCode,
    data: null,
  };
  return c.json(body, status);
}

interface ZodHookIssue {
  message: string;
}

type ZodHookResult =
  | { success: true; data: unknown }
  | {
      success: false;
      error: { issues: ReadonlyArray<ZodHookIssue> };
      data: unknown;
    };

export function zodErrorHook(result: ZodHookResult, c: Context): Response | void {
  if (!result.success) {
    const firstIssueMessage =
      result.error.issues[0]?.message || 'Request validation failed';
    return fail(
      c,
      400,
      ErrorCode.VALIDATION_ERROR,
      firstIssueMessage,
      'VALIDATION_ERROR',
    );
  }
}
