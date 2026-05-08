import * as Icons from 'lucide-react';

function toPascalCase(raw: string): string {
  return raw
    .split(/[^a-zA-Z0-9]+/g)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');
}

export function getLucideIconByName(name: string | null | undefined): Icons.LucideIcon | null {
  if (!name) return null;
  const raw = String(name).trim();
  if (!raw) return null;

  const candidates = [raw, toPascalCase(raw), toPascalCase(raw.toLowerCase())].filter(Boolean);
  const value = candidates.map((k) => (Icons as any)[k]).find((v) => typeof v === 'function');
  return typeof value === 'function' ? (value as Icons.LucideIcon) : null;
}

