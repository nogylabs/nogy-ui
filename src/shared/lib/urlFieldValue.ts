export const URL_FIELD_PLACEHOLDER = 'https://';

const SCHEME_PREFIXES = ['https://', 'http://'] as const;

function hasHttpScheme(value: string): boolean {
  const lower = value.toLowerCase();
  return lower.startsWith('https://') || lower.startsWith('http://');
}

function isPartialHttpScheme(value: string): boolean {
  const lower = value.toLowerCase();
  return SCHEME_PREFIXES.some((scheme) => scheme.startsWith(lower));
}

export function applyUrlHttpsPrefix(raw: string): string {
  if (!raw) return '';
  if (hasHttpScheme(raw) || isPartialHttpScheme(raw)) return raw;
  return `${URL_FIELD_PLACEHOLDER}${raw}`;
}

export function urlFieldHref(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const candidate = hasHttpScheme(trimmed) ? trimmed : applyUrlHttpsPrefix(trimmed);
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
    return parsed.toString();
  } catch {
    return null;
  }
}
