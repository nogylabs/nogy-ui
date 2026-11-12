/** WCAG 2.2 relative luminance + contrast helpers for Custom appearance. */

function channel(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(hex: string): number {
  const h = hex.replace('#', '');
  if (h.length !== 6) return 0;
  const r = channel(parseInt(h.slice(0, 2), 16));
  const g = channel(parseInt(h.slice(2, 4), 16));
  const b = channel(parseInt(h.slice(4, 6), 16));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(a: string, b: string): number {
  const L1 = relativeLuminance(a);
  const L2 = relativeLuminance(b);
  const light = Math.max(L1, L2);
  const dark = Math.min(L1, L2);
  return (light + 0.05) / (dark + 0.05);
}

const FG_CANDIDATES = ['#111827', '#ffffff'] as const;

/** Pick fg meeting ≥4.5:1, or null if neither candidate qualifies (block Save). */
export function pickAccessibleFg(baseHex: string): { fg: string; ratio: number } | null {
  let best: { fg: string; ratio: number } | null = null;
  for (const fg of FG_CANDIDATES) {
    const ratio = contrastRatio(baseHex, fg);
    if (!best || ratio > best.ratio) best = { fg, ratio };
  }
  if (!best || best.ratio < 4.5) return null;
  return best;
}

/** Channel-wise RGB reverse: #RRGGBB → #(255−R)(255−G)(255−B). */
export function invertRgbHex(hex: string): string | null {
  if (!isValidHex(hex)) return null;
  const h = hex.slice(1);
  const channels = [0, 2, 4].map((i) => 255 - parseInt(h.slice(i, i + 2), 16));
  return `#${channels.map((n) => n.toString(16).padStart(2, '0')).join('')}`;
}

const LIGHT_SIDEBAR_FG = '#111827';
const DARK_SIDEBAR_FG = '#ffffff';
/** Luminance bands for sidebar title / shell fg (NG-756-PX6). */
const LIGHT_LUMINANCE = 0.45;
const DARK_LUMINANCE = 0.18;

/**
 * Visible fg on any background:
 * - light → keep `#111827`
 * - dark → `#ffffff`
 * - other custom → RGB invert; if &lt;4.5:1 fall back to black/white pick
 */
export function visibleFgOnBackground(baseHex: string): string {
  const L = relativeLuminance(baseHex);
  if (L >= LIGHT_LUMINANCE) return LIGHT_SIDEBAR_FG;
  if (L <= DARK_LUMINANCE) return DARK_SIDEBAR_FG;
  const inverted = invertRgbHex(baseHex);
  if (inverted && contrastRatio(baseHex, inverted) >= 4.5) return inverted;
  return pickAccessibleFg(baseHex)?.fg || (L > 0.5 ? LIGHT_SIDEBAR_FG : DARK_SIDEBAR_FG);
}

/**
 * Prefer user colour when it already meets ≥4.5:1; otherwise use visibleFgOnBackground.
 * NG-756-PX5/PX6 — Custom dark bg must not keep sunlit-black text / title.
 */
export function resolveAccessibleFg(
  baseHex: string,
  preferred?: string | null,
): { fg: string; ratio: number; inverted: boolean } | null {
  if (preferred && isValidHex(preferred)) {
    const ratio = contrastRatio(baseHex, preferred);
    if (ratio >= 4.5) return { fg: preferred, ratio, inverted: false };
  }
  if (!isValidHex(baseHex)) return null;
  const fg = visibleFgOnBackground(baseHex);
  return {
    fg,
    ratio: contrastRatio(baseHex, fg),
    inverted: !preferred || preferred.toLowerCase() !== fg.toLowerCase(),
  };
}

export function isValidHex(value: string): boolean {
  return /^#[0-9A-Fa-f]{6}$/.test(value);
}

export function mixHex(a: string, b: string, t: number): string {
  const parse = (h: string) => [0, 2, 4].map((i) => parseInt(h.slice(1 + i, 3 + i), 16));
  const A = parse(a);
  const B = parse(b);
  const out = A.map((v, i) => Math.round(v * (1 - t) + B[i]! * t));
  return `#${out.map((n) => n.toString(16).padStart(2, '0')).join('')}`;
}
