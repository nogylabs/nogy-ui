import { useEffect, useState } from 'react';
import { fetchPublicProfile } from '../../lib/public-profile-api';
import InlineUserMentionPill from './InlineUserMentionPill';

type Props = {
  userId: string;
  onClick?: () => void;
};

const profileCache = new Map<string, { fullName: string; avatarFileId: string | null }>();

export default function InlineUserMentionPillResolved({ userId, onClick }: Props) {
  const cached = profileCache.get(userId);
  const [label, setLabel] = useState(() => cached?.fullName ?? 'User');
  const [avatarFileId, setAvatarFileId] = useState<string | null>(() => cached?.avatarFileId ?? null);

  useEffect(() => {
    const hit = profileCache.get(userId);
    if (hit) {
      setLabel(hit.fullName);
      setAvatarFileId(hit.avatarFileId);
      return;
    }
    let cancelled = false;
    void fetchPublicProfile(userId)
      .then((profile) => {
        if (cancelled) return;
        const name = profile.fullName?.trim() || 'User';
        const fileId = profile.avatarFileId ?? null;
        profileCache.set(userId, { fullName: name, avatarFileId: fileId });
        setLabel(name);
        setAvatarFileId(fileId);
      })
      .catch(() => {
        if (!cancelled) setLabel('User');
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  return (
    <InlineUserMentionPill
      userId={userId}
      label={label}
      avatarFileId={avatarFileId}
      onClick={onClick}
    />
  );
}
