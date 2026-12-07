import { ErrorCode, type ApiResponse } from '@shared/api';
import {
  BROWSER_AUTH_HEADER,
  BROWSER_AUTH_MODE,
  type RefreshResponseData,
} from '@shared/auth';

const ACCESS_TOKEN_STORAGE_KEY = 'react-admin-access-token';
const REFRESH_TOKEN_STORAGE_KEY = 'react-admin-refresh-token';

export const browserAuthOptions = {
  mode: 'same-origin',
  credentials: 'same-origin',
  headers: { [BROWSER_AUTH_HEADER]: BROWSER_AUTH_MODE },
  skipAuth: true,
  skipAuthRefresh: true,
} as const;

export type QueryParamValue = string | number | boolean | null | undefined;

export interface ApiRequestOptions extends Omit<RequestInit, 'body' | 'headers'> {
  body?: unknown;
  headers?: HeadersInit;
  query?: Record<string, QueryParamValue>;
  skipAuth?: boolean;
  skipAuthRefresh?: boolean;
}

export interface HttpApiErrorOptions {
  message: string;
  status?: number | null;
  code?: number;
  errorCode?: string | null;
  isNetworkError?: boolean;
}

export class HttpApiError extends Error {
  readonly status: number | null;
  readonly code: number;
  readonly errorCode: string | null;
  readonly isNetworkError: boolean;

  constructor({
    message,
    status = null,
    code = ErrorCode.INTERNAL_ERROR,
    errorCode = null,
    isNetworkError = false,
  }: HttpApiErrorOptions) {
    super(message);
    this.name = 'HttpApiError';
    this.status = status;
    this.code = code;
    this.errorCode = errorCode;
    this.isNetworkError = isNetworkError;
  }
}

export function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}

function readStorage(key: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key: string, value: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

function removeStorage(key: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Ignore storage errors
  }
}

function readSessionStorage(key: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeSessionStorage(key: string, value: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(key, value);
  } catch {
    // Ignore storage quota / privacy mode errors
  }
}

function removeSessionStorage(key: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(key);
  } catch {
    // Ignore storage errors
  }
}

export function getAccessToken(): string | null {
  return (
    readSessionStorage(ACCESS_TOKEN_STORAGE_KEY) ??
    readStorage(ACCESS_TOKEN_STORAGE_KEY)
  );
}

// Remove refresh tokens from browser sessions created before the cookie migration.
removeStorage(REFRESH_TOKEN_STORAGE_KEY);

export function setAccessToken(token: string, persistent = true): void {
  authGeneration += 1;
  if (persistent) {
    removeSessionStorage(ACCESS_TOKEN_STORAGE_KEY);
    writeStorage(ACCESS_TOKEN_STORAGE_KEY, token);
  } else {
    removeStorage(ACCESS_TOKEN_STORAGE_KEY);
    writeSessionStorage(ACCESS_TOKEN_STORAGE_KEY, token);
  }
}

export function clearAuthTokens(): void {
  authGeneration += 1;
  removeStorage(ACCESS_TOKEN_STORAGE_KEY);
  removeSessionStorage(ACCESS_TOKEN_STORAGE_KEY);
  removeStorage(REFRESH_TOKEN_STORAGE_KEY);
}

type AuthFailureCallback = () => void;

let authFailureHandler: AuthFailureCallback | null = null;
let authGeneration = 0;
let refreshInFlight: { generation: number; promise: Promise<string | null> } | null =
  null;

export function registerAuthFailureHandler(
  callback: AuthFailureCallback | null,
): () => void {
  authFailureHandler = callback;
  return () => {
    if (authFailureHandler === callback) {
      authFailureHandler = null;
    }
  };
}

function notifyAuthFailure(): void {
  authFailureHandler?.();
}

export function getApiBaseUrl(): string {
  const configured = import.meta.env.VITE_API_BASE_URL?.trim();
  const base = configured && configured.length > 0 ? configured : '/api/v1';
  return base.replace(/\/+$/, '');
}

function buildRequestUrl(
  path: string,
  query?: Record<string, QueryParamValue>,
): string {
  const isAbsolute = /^https?:\/\//i.test(path);
  let url = isAbsolute ? path : `${getApiBaseUrl()}/${path.replace(/^\/+/, '')}`;

  if (query) {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined || value === null || value === '') continue;
      params.set(key, String(value));
    }
    const serialized = params.toString();
    if (serialized) {
      url += url.includes('?') ? `&${serialized}` : `?${serialized}`;
    }
  }

  return url;
}

function isAuthLifecyclePath(path: string): boolean {
  const cleanPath = (path.split('?')[0] ?? '').replace(/^\/+/, '');
  return (
    cleanPath === 'auth/login' ||
    cleanPath === 'auth/refresh' ||
    cleanPath === 'auth/logout' ||
    cleanPath.endsWith('/auth/login') ||
    cleanPath.endsWith('/auth/refresh') ||
    cleanPath.endsWith('/auth/logout')
  );
}

function isApiResponseEnvelope<T>(value: unknown): value is ApiResponse<T> {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.code === 'number' &&
    typeof candidate.message === 'string' &&
    'data' in candidate
  );
}

async function parseJsonBody(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text.trim()) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

function serializeRequestBody(body: unknown, headers: Headers): BodyInit | undefined {
  if (body === undefined || body === null) {
    return undefined;
  }
  if (
    body instanceof FormData ||
    body instanceof Blob ||
    body instanceof URLSearchParams ||
    body instanceof ArrayBuffer ||
    ArrayBuffer.isView(body) ||
    typeof body === 'string'
  ) {
    return body as BodyInit;
  }
  if (!headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return JSON.stringify(body);
}

async function refreshAccessTokenSingleFlight(): Promise<string | null> {
  const generation = authGeneration;
  if (refreshInFlight?.generation === generation) {
    return refreshInFlight.promise;
  }

  const promise = (async () => {
    try {
      const result = await apiRequest<RefreshResponseData>('/auth/refresh', {
        ...browserAuthOptions,
        method: 'POST',
      });
      if (generation === authGeneration && result?.accessToken) {
        const useSessionOnly =
          readSessionStorage(ACCESS_TOKEN_STORAGE_KEY) !== null &&
          readStorage(ACCESS_TOKEN_STORAGE_KEY) === null;
        if (useSessionOnly) {
          writeSessionStorage(ACCESS_TOKEN_STORAGE_KEY, result.accessToken);
        } else {
          writeStorage(ACCESS_TOKEN_STORAGE_KEY, result.accessToken);
        }
        return result.accessToken;
      }
    } catch (error) {
      if (
        generation === authGeneration &&
        error instanceof HttpApiError &&
        error.status === 401
      ) {
        clearAuthTokens();
        notifyAuthFailure();
      }
    } finally {
      if (refreshInFlight?.generation === generation) refreshInFlight = null;
    }
    return null;
  })();

  refreshInFlight = { generation, promise };
  return promise;
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {},
): Promise<T> {
  const {
    body,
    headers: rawHeaders,
    query,
    skipAuth = false,
    skipAuthRefresh = false,
    method = 'GET',
    signal,
    ...restInit
  } = options;

  const headers = new Headers(rawHeaders);
  if (!headers.has('Accept')) {
    headers.set('Accept', 'application/json');
  }

  if (!skipAuth && !headers.has('Authorization')) {
    const accessToken = getAccessToken();
    if (accessToken) {
      headers.set('Authorization', `Bearer ${accessToken}`);
    }
  }

  const serializedBody = serializeRequestBody(body, headers);
  const url = buildRequestUrl(path, query);

  let response: Response;
  try {
    response = await fetch(url, {
      ...restInit,
      method,
      headers,
      body: serializedBody,
      signal,
      cache: restInit.cache ?? 'no-store',
    });
  } catch (error) {
    if (isAbortError(error)) {
      throw error;
    }
    throw new HttpApiError({
      status: null,
      code: ErrorCode.INTERNAL_ERROR,
      errorCode: 'NETWORK_ERROR',
      message:
        'Unable to reach the API server. Verify that the backend service is running.',
      isNetworkError: true,
    });
  }

  if (
    response.status === 401 &&
    !skipAuth &&
    !skipAuthRefresh &&
    !isAuthLifecyclePath(path)
  ) {
    const nextToken = await refreshAccessTokenSingleFlight();
    if (nextToken) {
      const retryHeaders = new Headers(rawHeaders);
      retryHeaders.set('Authorization', `Bearer ${nextToken}`);
      return apiRequest<T>(path, {
        ...options,
        headers: retryHeaders,
        skipAuthRefresh: true,
      });
    }

    const failedPayload = await parseJsonBody(response);
    if (isApiResponseEnvelope<unknown>(failedPayload)) {
      throw new HttpApiError({
        status: 401,
        code: failedPayload.code,
        errorCode: failedPayload.error,
        message: failedPayload.message || 'Session expired. Please sign in again.',
      });
    }
    throw new HttpApiError({
      status: 401,
      code: ErrorCode.UNAUTHORIZED,
      errorCode: 'UNAUTHORIZED',
      message: 'Session expired. Please sign in again.',
    });
  }

  const payload = await parseJsonBody(response);

  if (isApiResponseEnvelope<T>(payload)) {
    if (response.ok && payload.code === ErrorCode.OK) {
      return payload.data;
    }
    throw new HttpApiError({
      status: response.status,
      code: payload.code,
      errorCode: payload.error,
      message:
        payload.message ||
        response.statusText ||
        `Request failed (HTTP ${response.status})`,
    });
  }

  throw new HttpApiError({
    status: response.status,
    code: response.status >= 500 ? ErrorCode.INTERNAL_ERROR : ErrorCode.BAD_REQUEST,
    errorCode: `HTTP_${response.status}`,
    message:
      response.statusText ||
      (response.ok
        ? 'The API returned an invalid response envelope.'
        : `Request failed with HTTP ${response.status}.`),
  });
}

type RequestOptionsWithoutBody = Omit<ApiRequestOptions, 'method' | 'body'>;

export const http = {
  get<T>(path: string, options?: RequestOptionsWithoutBody): Promise<T> {
    return apiRequest<T>(path, { ...options, method: 'GET' });
  },

  post<T>(
    path: string,
    body?: unknown,
    options?: RequestOptionsWithoutBody,
  ): Promise<T> {
    return apiRequest<T>(path, { ...options, method: 'POST', body });
  },

  put<T>(
    path: string,
    body?: unknown,
    options?: RequestOptionsWithoutBody,
  ): Promise<T> {
    return apiRequest<T>(path, { ...options, method: 'PUT', body });
  },

  patch<T>(
    path: string,
    body?: unknown,
    options?: RequestOptionsWithoutBody,
  ): Promise<T> {
    return apiRequest<T>(path, { ...options, method: 'PATCH', body });
  },

  delete<T>(path: string, options?: Omit<ApiRequestOptions, 'method'>): Promise<T> {
    return apiRequest<T>(path, { ...options, method: 'DELETE' });
  },

  upload<T>(
    path: string,
    formData: FormData,
    options?: RequestOptionsWithoutBody,
  ): Promise<T> {
    return apiRequest<T>(path, { ...options, method: 'POST', body: formData });
  },
};
