export const MOBILE_SHELL_BREAKPOINT_PX = 768;
export const DETAIL_SPLIT_BREAKPOINT_PX = 960;

export const MOBILE_SHELL_MEDIA_QUERY = `(max-width: ${MOBILE_SHELL_BREAKPOINT_PX - 1}px)`;
export const DETAIL_SPLIT_MEDIA_QUERY = `(min-width: ${DETAIL_SPLIT_BREAKPOINT_PX}px)`;

export function isMobileShellViewport(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia(MOBILE_SHELL_MEDIA_QUERY).matches
    : false;
}

/** Authenticated landing: mobile opens Search assigned to the signed-in user; desktop opens Home. */
export function authenticatedHomePath(): string {
  return isMobileShellViewport() ? '/home/search?assigneeIds=currentUser' : '/home';
}
