import {
  normalizeEndpoint,
  sendApiTelemetry,
  type ApiTelemetryPayload,
} from '../utils/portalTelemetry';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

export class ApiError extends Error {
  status: number;
  data: any;

  constructor(message: string, status: number, data?: any) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

/** Generate a lightweight random request ID for telemetry correlation only. */
function newRequestId(): string {
  try {
    return typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `rid-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  } catch {
    return `rid-${Date.now()}`;
  }
}

/**
 * Try to read a deployment-site hint from the response headers.
 * The Wi-Fi backend may expose X-Served-By or X-Deployment-Site.
 * Returns null when the header is absent — never guesses.
 */
function readDeploymentSite(response: Response): string | null {
  try {
    const served = response.headers.get('x-served-by') ||
                   response.headers.get('x-deployment-site') ||
                   response.headers.get('x-site');
    if (!served) return null;
    const v = served.trim().toUpperCase();
    if (v.includes('DR')) return 'DR';
    if (v.includes('DC')) return 'DC';
    return served.trim().slice(0, 20); // accept any short value as-is
  } catch {
    return null;
  }
}

export async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem('admin_token');

  const headers: Record<string, string> = {
    'Cache-Control': 'no-cache',
    'Pragma': 'no-cache',
    ...(options.headers as Record<string, string>),
  };

  // Only set application/json if not sending FormData
  if (!(options.body instanceof FormData) && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  if (token && !headers['Authorization']) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const url = endpoint.startsWith('http') ? endpoint : `${API_BASE_URL}${endpoint}`;

  // --- Telemetry: record start time and request metadata ---
  const isPortalRoute =
    typeof window !== 'undefined' && window.location.pathname.startsWith('/portal');
  const requestId = newRequestId();
  const startTime = performance.now();

  // -----------------------------------------------------------------
  // Execute the original request — no changes to behavior whatsoever.
  // -----------------------------------------------------------------
  const response = await fetch(url, {
    cache: 'no-store',
    ...options,
    headers,
  });

  // --- Telemetry: capture outcome and send asynchronously ---
  if (isPortalRoute) {
    try {
      const durationMs = Math.round(performance.now() - startTime);
      const deploymentSite = readDeploymentSite(response);
      const telemetry: ApiTelemetryPayload = {
        sessionId: (window.sessionStorage.getItem('dcc_portal_sid') ?? 'anon'),
        requestId,
        method: (options.method || 'GET').toUpperCase(),
        endpoint: normalizeEndpoint(endpoint),
        statusCode: response.status,
        success: response.ok,
        durationMs,
        deploymentSite,
        timestamp: new Date().toISOString(),
      };
      sendApiTelemetry(telemetry);
    } catch {
      // Telemetry errors must NEVER propagate to business logic.
    }
  }

  if (response.status === 401) {
    // If unauthorized on admin endpoint, clear stale token
    if (
      endpoint.startsWith('/admin') ||
      endpoint.startsWith('/v1/admin') ||
      endpoint.startsWith('/auth/me')
    ) {
      localStorage.removeItem('admin_token');
      localStorage.removeItem('admin_user');
      if (!window.location.pathname.includes('/admin/login')) {
        window.location.href = '/admin/login';
      }
    }
  }

  let jsonResult: any = null;
  const contentType = response.headers.get('content-type');
  if (contentType && contentType.includes('application/json')) {
    jsonResult = await response.json();
  }

  if (!response.ok) {
    const errorMsg =
      jsonResult?.message || jsonResult?.error || `Request failed with status ${response.status}`;
    throw new ApiError(errorMsg, response.status, jsonResult);
  }

  return jsonResult?.data !== undefined ? jsonResult.data : jsonResult;
}
