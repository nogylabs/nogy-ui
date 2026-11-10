/** Light shell → black mark (`*-light.png`); Standard/dark → white mark (default pack). */

export type BrandLogoPack = 'light' | 'default';

export const BRAND_LOGO_ATTR = 'data-brand-logo';

const FAVICON_LINKS: Array<{ selector: string; defaultHref: string; lightHref: string }> = [
  { selector: 'link[rel="icon"][sizes="32x32"]', defaultHref: '/favicon-32x32.png', lightHref: '/favicon-32x32-light.png' },
  { selector: 'link[rel="icon"][sizes="16x16"]', defaultHref: '/favicon-16x16.png', lightHref: '/favicon-16x16-light.png' },
  { selector: 'link[rel="apple-touch-icon"]', defaultHref: '/apple-touch-icon.png', lightHref: '/apple-touch-icon-light.png' },
];

export function brandMarkSrc(pack: BrandLogoPack = readBrandLogoPack()): string {
  return pack === 'light' ? '/favicon-32x32-light.png' : '/favicon-32x32.png';
}

export function readBrandLogoPack(target: HTMLElement = document.documentElement): BrandLogoPack {
  return target.getAttribute(BRAND_LOGO_ATTR) === 'light' ? 'light' : 'default';
}

export function applyBrandLogoPack(
  pack: BrandLogoPack,
  target: HTMLElement = document.documentElement,
): void {
  target.setAttribute(BRAND_LOGO_ATTR, pack);
  for (const link of FAVICON_LINKS) {
    const el = document.head.querySelector(link.selector) as HTMLLinkElement | null;
    if (!el) continue;
    const href = pack === 'light' ? link.lightHref : link.defaultHref;
    if (el.getAttribute('href') !== href) el.setAttribute('href', href);
  }
}
