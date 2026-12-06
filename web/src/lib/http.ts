import { ErrorCode, type ApiResponse, type RefreshResponseData } from '@shared/index';

const ACCESS_TOKEN_STORAGE_KEY = 'react-admin-access-token';
const REFRESH_TOKEN_STORAGE_KEY = 'react-admin-refresh-token';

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

export function getAccessToken(): string | null {
  return readStorage(ACCESS_TOKEN_STORAGE_KEY);
}

export function getRefreshToken(): string | null {
  return readStorage(REFRESH_TOKEN_STORAGE_KEY);
}

export function setAuthTokens(tokens: {
  accessToken: string;
  refreshToken?: string | null;
}): void {
  writeStorage(ACCESS_TOKEN_STORAGE_KEY, tokens.accessToken);
  if (tokens.refreshToken !== undefined) {
    if (tokens.refreshToken) {
      writeStorage(REFRESH_TOKEN_STORAGE_KEY, tokens.refreshToken);
    } else {
      removeStorage(REFRESH_TOKEN_STORAGE_KEY);
    }
  }
}

export function clearAuthTokens(): void {
  removeStorage(ACCESS_TOKEN_STORAGE_KEY);
  removeStorage(REFRESH_TOKEN_STORAGE_KEY);
}

type AuthFailureCallback = () => void;

let authFailureHandler: AuthFailureCallback | null = null;
let refreshInFlight: Promise<string | null> | null = null;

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
  if (refreshInFlight) {
    return refreshInFlight;
  }

  const refreshToken = getRefreshToken();
  if (!refreshToken) {
    clearAuthTokens();
    notifyAuthFailure();
    return null;
  }

  refreshInFlight = (async () => {
    try {
      const response = await fetch(buildRequestUrl('/auth/refresh'), {
        method: 'POST',
        cache: 'no-store',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ refreshToken }),
      });

      const payload = await parseJsonBody(response);
      if (
        response.ok &&
        isApiResponseEnvelope<RefreshResponseData>(payload) &&
        payload.code === ErrorCode.OK &&
        payload.data &&
        typeof payload.data.accessToken === 'string' &&
        payload.data.accessToken.length > 0
      ) {
        setAuthTokens({ accessToken: payload.data.accessToken });
        return payload.data.accessToken;
      }

      clearAuthTokens();
      notifyAuthFailure();
      return null;
    } catch {
      clearAuthTokens();
      notifyAuthFailure();
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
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
