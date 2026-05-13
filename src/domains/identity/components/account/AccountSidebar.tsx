import { Camera } from 'lucide-react';
import type { CSSProperties } from 'react';
import { resolveUserAvatarSrc } from '../../../../shared/avatar/resolveUserAvatarSrc';
import { useMeAvatarObjectUrl } from '../../../../shared/avatar/useMeAvatarObjectUrl';

const AVATAR_DISPLAY_PX = 168;

export default function AccountSidebar({
  fullName,
  email,
  roleLabel,
  directoryLabel,
  memberSinceLabel,
  lastLoginLabel,
  avatarSeedUserId,
  avatarFileId,
  onChangePhotoClick,
}: {
  fullName: string;
  email: string;
  roleLabel: string;
  directoryLabel: string;
  memberSinceLabel: string;
  lastLoginLabel: string;
  /** Stable seed for identicon only (not shown as “User ID” in the sidebar). */
  avatarSeedUserId: string;
  avatarFileId?: string | null;
  onChangePhotoClick: () => void;
}) {
  const uploaded = useMeAvatarObjectUrl(avatarFileId);
  const avatarSrc = resolveUserAvatarSrc(
    { userId: avatarSeedUserId, avatarFileId: avatarFileId ?? null },
    uploaded,
  );

  return (
    <aside
      style={{
        background: '#fff',
        border: '1px solid #EAECF0',
        borderRadius: 10,
        padding: 24,
        minHeight: 320,
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
        <div style={{ position: 'relative', width: AVATAR_DISPLAY_PX, height: AVATAR_DISPLAY_PX, marginBottom: 18 }}>
          <img
            src={avatarSrc}
            alt=""
            width={AVATAR_DISPLAY_PX}
            height={AVATAR_DISPLAY_PX}
            style={{
              width: AVATAR_DISPLAY_PX,
              height: AVATAR_DISPLAY_PX,
              borderRadius: 999,
              border: '1px solid #EAECF0',
              background: '#F9FAFB',
              objectFit: 'cover',
            }}
          />
          <button
            type="button"
            aria-label="Change profile picture"
            onClick={onChangePhotoClick}
            style={{
              position: 'absolute',
              right: 4,
              bottom: 10,
              width: 40,
              height: 40,
              borderRadius: 999,
              border: '1px solid #EAECF0',
              background: '#fff',
              cursor: 'pointer',
              boxShadow: '0 4px 12px rgba(15, 23, 42, 0.1)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Camera size={18} color="#344054" />
          </button>
        </div>
        <div style={{ fontSize: 20, fontWeight: 700, marginBottom: 6, color: '#101828' }}>{fullName || '—'}</div>
        <div style={{ fontSize: 14, color: '#667085', marginBottom: 14 }}>{email}</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'center' }}>
          <span style={badgeStyle}>{roleLabel}</span>
          <span style={badgeStyle}>{directoryLabel}</span>
        </div>
      </div>
      <hr style={{ border: 0, borderTop: '1px solid #EAECF0', margin: '28px 0' }} />
      <div style={{ display: 'grid', gap: 18, fontSize: 14 }}>
        <div>
          <div style={{ color: '#667085', marginBottom: 6 }}>Member since</div>
          <div style={{ fontWeight: 600, color: '#101828' }}>{memberSinceLabel}</div>
        </div>
        <div>
          <div style={{ color: '#667085', marginBottom: 6 }}>Last login</div>
          <div style={{ fontWeight: 600, color: '#101828' }}>{lastLoginLabel}</div>
        </div>
      </div>
    </aside>
  );
}

const badgeStyle: CSSProperties = {
  border: '1px solid #D0D5DD',
  borderRadius: 999,
  padding: '5px 10px',
  fontSize: 13,
  background: '#F9FAFB',
  color: '#344054',
};
