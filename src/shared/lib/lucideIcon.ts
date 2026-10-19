import * as Icons from 'lucide-react';

function toPascalCase(raw: string): string {
  return raw
    .split(/[^a-zA-Z0-9]+/g)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');
}

/** Lucide 0.5xx exports icons as forwardRef objects (`{ render }`), not plain functions. */
function isLucideIconExport(v: unknown): v is Icons.LucideIcon {
  if (v == null) return false;
  if (typeof v === 'function') return true;
  return (
    typeof v === 'object' &&
    'render' in v &&
    typeof (v as { render?: unknown }).render === 'function'
  );
}

export function getLucideIconByName(name: string | null | undefined): Icons.LucideIcon | null {
  if (!name) return null;
  const raw = String(name).trim();
  if (!raw) return null;

  const candidates = [raw, toPascalCase(raw), toPascalCase(raw.toLowerCase())].filter(Boolean);
  const value = candidates.map((k) => (Icons as Record<string, unknown>)[k]).find(isLucideIconExport);
  return value ?? null;
}

