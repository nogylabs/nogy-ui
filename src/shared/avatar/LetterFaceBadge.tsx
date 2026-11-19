import type { CSSProperties } from 'react';

/** Unassigned-style gray circle with a single letter (e.g. U / D). NGDEV-369-P7 */
export default function LetterFaceBadge({
  letter,
  size,
  style,
}: {
  letter: string;
  size: number;
  style?: CSSProperties;
}) {
  return (
    <span
      style={{
        width: size,
        height: size,
        borderRadius: '50%',
        background: '#F2F4F7',
        color: '#667085',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        fontSize: Math.max(10, Math.floor(size * 0.4)),
        fontWeight: 600,
        lineHeight: 1,
        ...style,
      }}
      aria-hidden
    >
      {letter}
    </span>
  );
}
