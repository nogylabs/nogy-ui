import { UsersRound } from 'lucide-react';
import type { CSSProperties } from 'react';

type Props = {
  size?: number;
  box?: number;
  style?: CSSProperties;
};

/** Orange organisation tile used on catalogue, desk and workspace surfaces. */
export default function OrganisationTypeIcon({ size = 16, box = 32, style }: Props) {
  return (
    <span
      aria-hidden
      data-testid="organisation-type-icon"
      style={{
        width: box,
        height: box,
        borderRadius: 8,
        background: '#fff7ed',
        color: '#c2410c',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
        ...style,
      }}
    >
      <UsersRound size={size} />
    </span>
  );
}
