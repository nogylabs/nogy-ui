import type { CSSProperties } from 'react';
import { resolveUserAvatarSrc } from '../avatar/resolveUserAvatarSrc';
import { useUserAvatarObjectUrl } from '../avatar/useUserAvatarObjectUrl';

const row: CSSProperties = { display: 'flex', alignItems: 'center', gap: 8 };
const avatar = (size: number, fontSize: number): CSSProperties => ({
  width: size,
  height: size,
  borderRadius: '50%',
  background: '#667085',
  color: '#fff',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  fontSize,
  fontWeight: 600,
  flexShrink: 0,
});

type UserBadgeProps = {
  email: string;
  fullName?: string | null;
  /** When set with optional `avatarFileId`, uses central resolver (upload → identicon). */
  userId?: string;
  avatarFileId?: string | null;
  /** Avatar diameter; Activities list Reporter column uses 24. */
  size?: number;
  textSize?: number;
  textColor?: string;
};

/** Reporter / Assignee row: identicon or uploaded face + name or email. */
export default function UserBadge({
  email,
  fullName,
  userId,
  avatarFileId,
  size = 24,
  textSize = 12,
  textColor = '#344054',
}: UserBadgeProps) {
  const display = (fullName && String(fullName).trim()) || email || '—';
  const initial = display.charAt(0).toUpperCase();
  const peerBlob = useUserAvatarObjectUrl(userId, avatarFileId ?? undefined);

  if (userId) {
    const src = resolveUserAvatarSrc({ userId, avatarFileId: avatarFileId ?? undefined }, peerBlob);
    return (
      <div style={row}>
        <img
          src={src}
          alt=""
          width={size}
          height={size}
          style={{
            borderRadius: '50%',
            objectFit: 'cover',
            flexShrink: 0,
            display: 'block',
          }}
        />
        <span
          style={{
            fontSize: textSize,
            color: textColor,
            minWidth: 0,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {display}
        </span>
      </div>
    );
  }

  return (
    <div style={row}>
      <div style={avatar(size, size <= 24 ? 10 : 12)}>{initial}</div>
      <span
        style={{
          fontSize: textSize,
          color: textColor,
          minWidth: 0,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}
      >
        {display}
      </span>
    </div>
  );
}
