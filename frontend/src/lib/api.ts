import axios, { type AxiosRequestHeaders } from 'axios';
import type { ApiErrorResponse, ExtractedApiError } from '../types/api';

export const TOKEN_STORAGE_KEY = 'kabanko_token';

const BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api';

export const api = axios.create({
  baseURL: BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

let unauthorizedListener: (() => void) | null = null;

export function setUnauthorizedListener(listener: (() => void) | null): void {
  unauthorizedListener = listener;
}

function isAuthCredentialEndpoint(url?: string): boolean {
  if (!url) return false;
  const path = url.split('?')[0].replace(/\/+$/, '');
  return path.endsWith('/auth/login') || path.endsWith('/auth/register');
}

function hasExplicitAuthorizationHeader(headers?: AxiosRequestHeaders): boolean {
  if (!headers) return false;
  if (typeof headers.get === 'function') {
    return Boolean(headers.get('Authorization'));
  }
  const record = headers as Record<string, unknown>;
  return Boolean(record.Authorization ?? record.authorization);
}

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);
  if (token && !hasExplicitAuthorizationHeader(config.headers)) {
    config.headers.set('Authorization', `Bearer ${token}`);
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (axios.isAxiosError(error)) {
      const status = error.response?.status;
      const requestUrl = error.config?.url;
      if (status === 401 && !isAuthCredentialEndpoint(requestUrl)) {
        const storedToken = localStorage.getItem(TOKEN_STORAGE_KEY);
        const sentAuth =
          error.config?.headers && typeof error.config.headers.get === 'function'
            ? String(error.config.headers.get('Authorization') ?? '')
            : '';
        const matchesStoredToken = !sentAuth || (storedToken && sentAuth === `Bearer ${storedToken}`);
        if (storedToken && matchesStoredToken) {
          localStorage.removeItem(TOKEN_STORAGE_KEY);
          unauthorizedListener?.();
        }
      }
    }
    return Promise.reject(error);
  },
);

export function extractApiError(error: unknown): ExtractedApiError {
  if (axios.isAxiosError<Partial<ApiErrorResponse>>(error)) {
    const status = error.response?.status;
    const data = error.response?.data;

    if (data && typeof data === 'object') {
      const message =
        typeof data.message === 'string' && data.message.trim().length > 0
          ? data.message
          : typeof data.error === 'string' && data.error.trim().length > 0
            ? data.error
            : 'Something went wrong while contacting KabanKo.';

      return {
        message,
        wittyMessage:
          typeof data.wittyMessage === 'string' && data.wittyMessage.trim().length > 0
            ? data.wittyMessage
            : undefined,
        status,
        fieldErrors:
          data.fieldErrors && typeof data.fieldErrors === 'object' ? data.fieldErrors : undefined,
      };
    }

    if (!error.response) {
      return {
        message: 'Unable to reach KabanKo right now. Check your connection and try again.',
        wittyMessage: 'Even our vault took a quick coffee break.',
      };
    }

    return {
      message: error.message || 'Request failed. Please try again.',
      status,
    };
  }

  if (error instanceof Error && error.message.trim().length > 0) {
    return { message: error.message };
  }

  return { message: 'An unexpected error occurred. Please try again.' };
}
