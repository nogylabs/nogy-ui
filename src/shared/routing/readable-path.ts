/** The resolver and all outgoing internal links honour the same rollback switch. */
export function readableAddressesEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  const flag = (window as { _env_?: { REACT_APP_READABLE_ADDRESS?: string } })._env_
    ?.REACT_APP_READABLE_ADDRESS;
  return flag !== 'false' && flag !== '0';
}

/** Only use a server-provided internal pathname. Callers append their own query and fragment. */
export function readablePath(path: string | null | undefined, fallback: string): string {
  return path && readableAddressesEnabled() && /^\/workspaces\/[^/?#\\]+(?:\/[^/?#\\]+)*$/.test(path)
    ? path
    : fallback;
}

export function workspaceHref(id: string, path?: string | null): string {
  return readablePath(path, `/workspaces/${id}`);
}

export function activityHref(workspaceId: string, id: string, path?: string | null): string {
  return readablePath(path, `/workspaces/${workspaceId}/activities/${encodeURIComponent(id)}`);
}
