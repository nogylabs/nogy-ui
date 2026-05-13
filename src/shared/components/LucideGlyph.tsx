import type { CSSProperties } from 'react';
import * as LucideIcons from 'lucide-react';

type LucideGlyphProps = {
  name: string | null | undefined;
  size?: number;
  color?: string | null;
  style?: CSSProperties;
};

/** Resolve a Lucide export by string name (same pattern as activity type icons). */
export default function LucideGlyph({ name, size = 16, color, style }: LucideGlyphProps) {
  if (!name) return null;
  const IconComponent = (LucideIcons as unknown as Record<string, React.ComponentType<Record<string, unknown>>>)[name];
  if (!IconComponent) return <span style={{ fontSize: 12 }}>{name}</span>;
  return <IconComponent size={size} style={{ color: color || 'currentColor', ...style }} />;
}
