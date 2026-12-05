/**
 * Optional GA4 bootstrap for nogira-ui.
 * Reads REACT_APP_GA_MEASUREMENT_ID from runtime window._env_ (Docker inject).
 * Empty / invalid → no script, no events, no errors (self-hosted safe).
 */

declare global {
  interface Window {
    _env_?: Record<string, string | undefined>;
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

const MEASUREMENT_ID_RE = /^G-[A-Z0-9]+$/i;

let initializedId: string | null = null;
let lastPathLogged: string | null = null;

export function resolveGaMeasurementId(): string | null {
  const raw = (window._env_?.REACT_APP_GA_MEASUREMENT_ID ?? '').trim();
  if (!raw || !MEASUREMENT_ID_RE.test(raw)) return null;
  return raw;
}

function ensureGtagStub(): void {
  window.dataLayer = window.dataLayer || [];
  if (typeof window.gtag !== 'function') {
    // Must push `arguments` (not a rest-array). GA4 ignores array entries → script loads, no collect/Realtime.
    window.gtag = function gtag() {
      // eslint-disable-next-line prefer-rest-params
      window.dataLayer!.push(arguments);
    };
  }
}

/** Load gtag.js once when a valid measurement ID is present. */
export function initGa4IfConfigured(): string | null {
  const id = resolveGaMeasurementId();
  if (!id) return null;
  if (initializedId === id) return id;

  ensureGtagStub();
  window.gtag!('js', new Date());
  window.gtag!('config', id, { send_page_view: false });

  const existing = document.querySelector<HTMLScriptElement>(
    `script[data-nogira-ga4="${id}"]`
  );
  if (!existing) {
    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
    script.dataset.nogiraGa4 = id;
    document.head.appendChild(script);
  }

  initializedId = id;
  return id;
}

/** Record a SPA page view when GA is configured; no-op otherwise. Dedupes identical paths. */
export function trackGa4PageView(pathname: string, search = ''): void {
  const id = initGa4IfConfigured();
  if (!id || typeof window.gtag !== 'function') return;

  const path = `${pathname}${search}`;
  if (path === lastPathLogged) return;
  lastPathLogged = path;

  window.gtag('event', 'page_view', {
    page_path: path,
    page_location: window.location.href,
    page_title: document.title,
    send_to: id,
  });
}
