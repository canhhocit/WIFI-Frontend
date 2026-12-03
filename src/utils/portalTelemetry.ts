const DCC_COLLECT_URL =
  import.meta.env.VITE_DCC_ANALYTICS_URL ||
  (typeof window !== 'undefined' &&
  (window.location.hostname === '127.0.0.1' || window.location.hostname === 'localhost')
    ? 'http://127.0.0.1:8080/api/v1/portal-analytics/collect'
    : 'https://devops-control-center-helix.duckdns.org/api/v1/portal-analytics/collect');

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

/**
 * Fire-and-forget telemetry to DevOps Control Center (in-memory only, never blocks portal).
 */
export function trackPortal(event: string, label = '', userId = ''): void {
  try {
    if (typeof window === 'undefined') return;
    const payload = JSON.stringify({
      app: 'wifi-portal',
      sessionId: getSessionId(),
      userId,
      event,
      page: window.location.pathname || '/portal',
      label,
    });
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const sent = navigator.sendBeacon(
        DCC_COLLECT_URL,
        new Blob([payload], { type: 'application/json' }),
      );
      if (sent) return;
    }
    void fetch(DCC_COLLECT_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
      keepalive: true,
    }).catch(() => {});
  } catch {
    // Never impact portal UX or WiFi backend
  }
}

export function trackPortalApiCall(method: string, endpoint: string): void {
  const cleanPath = endpoint.split('?')[0];
  trackPortal('api_call', `${method.toUpperCase()} ${cleanPath}`);
}
