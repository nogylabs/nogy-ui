/**
 * Runtime API origin from Docker-injected `window._env_`.
 * - Non-empty: absolute origin (local Docker multi-port, multi-host `*.api.*`)
 * - Empty string: same-origin (single-host Caddy path routing)
 */
export function getRuntimeApiBase(): string {
  const raw = (window as { _env_?: { REACT_APP_API_BASE_URL?: string } })._env_
    ?.REACT_APP_API_BASE_URL;
  return typeof raw === 'string' ? raw : '';
}
