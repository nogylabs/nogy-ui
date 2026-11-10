import { Camera } from 'lucide-react';
import type { CSSProperties } from 'react';
import { resolveUserAvatarSrc } from '../../../../shared/avatar/resolveUserAvatarSrc';
import { useUserAvatarObjectUrl } from '../../../../shared/avatar/useUserAvatarObjectUrl';

const AVATAR_DISPLAY_PX = 168;
const MOBILE_AVATAR_PX = 80;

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
  presentation = 'desktop',
  onEditName,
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
  /** Omit to hide the change-photo control (readonly admin view). */
  onChangePhotoClick?: () => void;
  presentation?: 'desktop' | 'mobile';
  onEditName?: () => void;
}) {
  const uploaded = useUserAvatarObjectUrl(avatarSeedUserId, avatarFileId);
  const avatarSrc = resolveUserAvatarSrc(
    { userId: avatarSeedUserId, avatarFileId: avatarFileId ?? null },
    uploaded,
  );
  const mobile = presentation === 'mobile';
  const avatarPx = mobile ? MOBILE_AVATAR_PX : AVATAR_DISPLAY_PX;

  return (
    <aside
      style={mobile ? { background: 'transparent', padding: '8px 16px 4px' } : {
        background: 'var(--ng-surface-panel, #fff)',
        border: '1px solid #EAECF0',
        borderRadius: 10,
        padding: 24,
        minHeight: 320,
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
        <div style={{ position: 'relative', width: avatarPx, height: avatarPx, marginBottom: mobile ? 12 : 18 }}>
          <img
            src={avatarSrc}
            alt=""
            width={avatarPx}
            height={avatarPx}
            style={{
              width: avatarPx,
              height: avatarPx,
              borderRadius: 999,
              border: '1px solid #EAECF0',
              background: '#F9FAFB',
              objectFit: 'cover',
            }}
          />
          {onChangePhotoClick ? (
            <button
              type="button"
              aria-label="Change profile picture"
              onClick={onChangePhotoClick}
              style={{
                position: 'absolute',
                right: mobile ? -2 : 4,
                bottom: mobile ? -2 : 10,
                width: mobile ? 32 : 40,
                height: mobile ? 32 : 40,
                borderRadius: 999,
                border: '1px solid #EAECF0',
                background: 'var(--ng-surface-panel, #fff)',
                cursor: 'pointer',
                boxShadow: '0 4px 12px rgba(15, 23, 42, 0.1)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Camera size={mobile ? 16 : 18} color="#344054" />
            </button>
          ) : null}
        </div>
        {mobile && onEditName ? (
          <button type="button" onClick={onEditName} style={nameButtonStyle}>
            {fullName || '—'}
          </button>
        ) : (
          <div style={{ fontSize: 20, fontWeight: 700, marginBottom: 6, color: '#101828' }}>{fullName || '—'}</div>
        )}
        <div style={{ fontSize: 14, color: '#667085', marginBottom: 14 }}>{email}</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'center' }}>
          <span style={badgeStyle}>{roleLabel}</span>
          <span style={badgeStyle}>{directoryLabel}</span>
        </div>
      </div>
      {mobile ? null : (
        <>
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
        </>
      )}
    </aside>
  );
}

const nameButtonStyle: CSSProperties = {
  border: 0,
  background: 'transparent',
  padding: 0,
  marginBottom: 6,
  fontSize: 20,
  fontWeight: 600,
  color: '#101828',
  cursor: 'pointer',
};

const badgeStyle: CSSProperties = {
  border: '1px solid #D0D5DD',
  borderRadius: 999,
  padding: '5px 10px',
  fontSize: 13,
  background: '#F9FAFB',
  color: '#344054',
};
