import { Boxes, CloudCog, Package } from 'lucide-react';
import type { CSSProperties } from 'react';

export type CatalogueKind = 'product' | 'service' | 'component';

const META: Record<
  CatalogueKind,
  { icon: typeof Package; color: string; bg: string; label: string; plural: string }
> = {
  product: { icon: Package, color: '#1d4ed8', bg: '#eff6ff', label: 'Product', plural: 'Products' },
  service: { icon: CloudCog, color: '#0f766e', bg: '#f0fdfa', label: 'Service', plural: 'Services' },
  component: { icon: Boxes, color: '#6d28d9', bg: '#f5f3ff', label: 'Component', plural: 'Components' },
};

export function catalogueKindMeta(kind: CatalogueKind) {
  return META[kind];
}

type Props = {
  kind: CatalogueKind;
  size?: number;
  box?: number;
  style?: CSSProperties;
};

/** Shared type glyph used in list rows, chips, modals, and activity field selectors. */
export default function CatalogueTypeIcon({ kind, size = 16, box = 32, style }: Props) {
  const meta = META[kind];
  const Icon = meta.icon;
  return (
    <span
      aria-hidden
      style={{
        width: box,
        height: box,
        borderRadius: 8,
        background: meta.bg,
        color: meta.color,
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        ...style,
      }}
    >
      <Icon size={size} />
    </span>
  );
}
