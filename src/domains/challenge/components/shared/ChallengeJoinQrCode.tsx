import QRCode from 'react-qr-code';
import { buildChallengeJoinUrl } from '../../lib/challenge-join-url';

type Props = {
  joinToken: string;
  size?: number;
  /** Presenter modal (dark) vs settings page (light) */
  variant?: 'dark' | 'light';
};

export default function ChallengeJoinQrCode({ joinToken, size = 160, variant = 'dark' }: Props) {
  const url = buildChallengeJoinUrl(joinToken);
  const isDark = variant === 'dark';
  const framePadding = Math.round(size * 0.075);

  return (
    <div
      style={{
        padding: framePadding,
        background: isDark ? '#0b0e14' : '#fff',
        borderRadius: 12,
        border: isDark ? 'none' : '1px solid #EAECF0',
        display: 'inline-flex',
      }}
    >
      <QRCode
        value={url}
        size={size}
        bgColor={isDark ? '#0b0e14' : '#ffffff'}
        fgColor={isDark ? '#f0f4ff' : '#111827'}
        level="M"
      />
    </div>
  );
}
