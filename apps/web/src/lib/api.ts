import type { SubscriptionPlanSummary } from '@tenderiq/types';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

/** Typed HTTP error carrying API status codes and structured validation details. */
export class ApiClientError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
  }
}

/** Reads the current access token from browser storage during client execution. */
export function getStoredAccessToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem('tiq_access_token');
}

/** Persists access and optional refresh tokens in browser local storage. */
export function setStoredTokens(accessToken: string, refreshToken?: string) {
  if (typeof window === 'undefined') return;
  localStorage.setItem('tiq_access_token', accessToken);
  if (refreshToken) {
    localStorage.setItem('tiq_refresh_token', refreshToken);
  }
}

/** Clears authentication tokens and active organization selection on logout. */
export function clearStoredTokens() {
  if (typeof window === 'undefined') return;
  localStorage.removeItem('tiq_access_token');
  localStorage.removeItem('tiq_refresh_token');
  localStorage.removeItem('tiq_org_id');
}

/**
 * Executes a JSON or text request against the TenderIQ backend API, automatically
 * attaching bearer credentials and the active `X-Organization-Id` workspace header.
 */
export async function apiFetch<T>(
  path: string,
  options: RequestInit & { skipAuth?: boolean } = {},
): Promise<T> {
  const token = !options.skipAuth ? getStoredAccessToken() : null;
  const orgId = typeof window !== 'undefined' ? localStorage.getItem('tiq_org_id') : null;

  const headers = new Headers(options.headers || {});
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (orgId) {
    headers.set('X-Organization-Id', orgId);
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
    credentials: 'include',
  });

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    if (!res.ok) {
      throw new ApiClientError(res.status, `Request failed with HTTP ${res.status}`);
    }
    return (await res.text()) as unknown as T;
  }

  const json = await res.json();
  if (!res.ok || json.success === false) {
    throw new ApiClientError(
      res.status,
      json?.error?.message || json?.message || `HTTP ${res.status}`,
      json?.error?.details,
    );
  }
  return (json.data !== undefined ? json.data : json) as T;
}

/** Fetches configurable public subscription plans from the billing endpoint. */
export function fetchBillingPlans(): Promise<SubscriptionPlanSummary[]> {
  return apiFetch<SubscriptionPlanSummary[]>('/billing/plans', { skipAuth: true });
}

export { API_BASE };
