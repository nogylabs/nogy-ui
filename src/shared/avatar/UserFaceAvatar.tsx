import type { CSSProperties } from 'react';
import { isDeletedUserDisplay } from './deletedUserDisplay';
import LetterFaceBadge from './LetterFaceBadge';
import { resolveUserAvatarSrc } from './resolveUserAvatarSrc';
import { useUserAvatarObjectUrl } from './useUserAvatarObjectUrl';

type Props = {
  userId: string;
  avatarFileId?: string | null;
  fullName?: string | null;
  lifecycleStatus?: string | null;
  size: number;
  alt?: string;
  style?: CSSProperties;
};

/**
 * Central face: deleted → letter **D** (Unassigned-style); else upload → identicon.
 * NGDEV-369-P7
 */
export default function UserFaceAvatar({
  userId,
  avatarFileId,
  fullName,
  lifecycleStatus,
  size,
  alt = '',
  style,
}: Props) {
  if (isDeletedUserDisplay({ fullName, lifecycleStatus })) {
    return <LetterFaceBadge letter="D" size={size} style={style} />;
  }

  const blob = useUserAvatarObjectUrl(userId, avatarFileId ?? undefined);
  const src = resolveUserAvatarSrc({ userId, avatarFileId: avatarFileId ?? undefined }, blob);
  return (
    <img
      src={src}
      alt={alt}
      width={size}
      height={size}
      style={{
        borderRadius: '50%',
        objectFit: 'cover',
        flexShrink: 0,
        display: 'block',
        ...style,
      }}
    />
  );
}
