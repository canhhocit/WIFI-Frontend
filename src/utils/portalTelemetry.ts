/**
 * Portal Telemetry — Fire-and-forget API monitoring for Wi-Fi Captive Portal.
 *
 * Rules:
 *  - Never blocks, delays, or changes business API requests.
 *  - Never retries on failure. Errors are silently swallowed.
 *  - Uses a separate native fetch transport — never goes through the instrumented client.
 *  - Never sends credentials, tokens, cookies, request bodies, or response bodies.
 *  - Only active when VITE_ENABLE_PORTAL_TELEMETRY=true.
 */

const TELEMETRY_ENABLED = import.meta.env.VITE_ENABLE_PORTAL_TELEMETRY === 'true';

/** Collect endpoint for page-view / generic events (existing contract, unchanged). */
const DCC_COLLECT_URL: string =
  import.meta.env.VITE_DCC_ANALYTICS_URL ||
  (typeof window !== 'undefined' &&
  (window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost')
    ? 'http://127.0.0.1:8080/api/v1/portal-analytics/collect'
    : 'https://devops-control-center-helix.duckdns.org/api/v1/portal-analytics/collect');

/** Separate endpoint for structured API request telemetry. */
const DCC_API_COLLECT_URL: string =
  import.meta.env.VITE_DCC_ANALYTICS_API_URL ||
  (typeof window !== 'undefined' &&
  (window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost')
    ? 'http://127.0.0.1:8080/api/v1/portal-analytics/collect-api'
    : 'https://devops-control-center-helix.duckdns.org/api/v1/portal-analytics/collect-api');

/** Short timeout so a slow DCC never stalls anything. */
const TELEMETRY_TIMEOUT_MS = 4000;

// ---------------------------------------------------------------------------
// Deployment-site detection — read site-info.json once, cache the result
// ---------------------------------------------------------------------------

let _cachedSite: string | null = null;
let _siteResolved = false;

/**
 * Returns the cached deployment site ('DC' | 'DR' | null).
 * Kicks off a one-time background fetch of /site-info.json on first call.
 */
export function getDeploymentSite(): string | null {
  if (!_siteResolved) {
    _siteResolved = true; // mark immediately to avoid parallel fetches
    void fetch('/site-info.json', { cache: 'no-store', credentials: 'omit' })
      .then((r) => r.json())
      .then((data: unknown) => {
        if (data && typeof data === 'object' && 'site' in data) {
          const s = String((data as Record<string, unknown>).site).toUpperCase();
          _cachedSite = s === 'DC' || s === 'DR' ? s : s.slice(0, 20);
        }
      })
      .catch(() => {/* site-info not available, deploymentSite stays null */});
  }
  return _cachedSite;
}

// ---------------------------------------------------------------------------
// Session ID — random, session-scoped, privacy-conscious
// ---------------------------------------------------------------------------

function getSessionId(): string {
  try {
    const existing = window.sessionStorage.getItem('dcc_portal_sid');
    if (existing) return existing;
    const created =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `sid-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    window.sessionStorage.setItem('dcc_portal_sid', created);
    return created;
  } catch {
    return 'anon';
  }
}

// ---------------------------------------------------------------------------
// Endpoint normalization — strip query params and path IDs
// ---------------------------------------------------------------------------

/**
 * Normalizes an API endpoint path for telemetry:
 *  - Removes query string
 *  - Replaces UUIDs with :id
 *  - Replaces numeric segments with :id
 * Never sends tokens or sensitive query values.
 *
 * Examples:
 *   /api/users/123?token=abc  →  /api/users/:id
 *   /api/sessions/abc-def-123  →  /api/sessions/:id
 */
export function normalizeEndpoint(raw: string): string {
  // Strip query string first
  const path = raw.split('?')[0];

  return path
    // UUID segments
    .replace(/\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, '/:id')
    // Pure numeric segments
    .replace(/\/\d+/g, '/:id')
    // Long alphanumeric tokens (>= 20 chars — likely a session token or hash)
    .replace(/\/[A-Za-z0-9_-]{20,}/g, '/:id');
}

// ---------------------------------------------------------------------------
// Generic page-view / action tracker (existing contract, preserved)
// ---------------------------------------------------------------------------

/**
 * Fire-and-forget telemetry to DevOps Control Center (in-memory only, never blocks portal).
 * Uses fetch(..., { credentials: 'omit', keepalive: true }).
 */
export function trackPortal(event: string, label = '', userId = ''): void {
  try {
    if (!TELEMETRY_ENABLED || typeof window === 'undefined') return;
    const payload = JSON.stringify({
      app: 'wifi-portal',
      sessionId: getSessionId(),
      userId,
      event,
      page: window.location.pathname || '/portal',
      label,
    });
    void fetch(DCC_COLLECT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
      keepalive: true,
      credentials: 'omit',
    }).catch(() => {});
  } catch {
    // Never impact portal UX or WiFi backend
  }
}

// ---------------------------------------------------------------------------
// Structured API request telemetry (new)
// ---------------------------------------------------------------------------

export interface ApiTelemetryPayload {
  sessionId: string;
  requestId: string;
  method: string;
  endpoint: string;      // normalized, no query params
  statusCode: number;
  success: boolean;
  durationMs: number;
  deploymentSite: string | null;
  timestamp: string;
}

/** Abort controller map — keyed by requestId to enforce per-request timeout. */
const _inFlight = new Map<string, AbortController>();

/**
 * Send structured API telemetry.
 * Uses a dedicated AbortController so the timeout never touches business requests.
 * Any error is silently ignored.
 */
export function sendApiTelemetry(payload: ApiTelemetryPayload): void {
  try {
    if (!TELEMETRY_ENABLED || typeof window === 'undefined') return;

    // Prevent tracking the telemetry transport itself
    if (payload.endpoint.includes('/portal-analytics/')) return;

    const ac = new AbortController();
    _inFlight.set(payload.requestId, ac);
    const timer = setTimeout(() => {
      ac.abort();
      _inFlight.delete(payload.requestId);
    }, TELEMETRY_TIMEOUT_MS);

    void fetch(DCC_API_COLLECT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      credentials: 'omit',
      signal: ac.signal,
    })
      .catch(() => {})
      .finally(() => {
        clearTimeout(timer);
        _inFlight.delete(payload.requestId);
      });
  } catch {
    // Never impact portal UX
  }
}

// ---------------------------------------------------------------------------
// Legacy compat — called by App.tsx route tracker; kept for existing page views
// ---------------------------------------------------------------------------

/** @deprecated Use sendApiTelemetry for API calls. This is kept for page-view tracking only. */
export function trackPortalApiCall(method: string, endpoint: string): void {
  // Kept as a no-op shim so existing imports don't break.
  // Real API tracking now happens inside the instrumented client.
  void method;
  void endpoint;
}
