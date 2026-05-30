import { useRef, useState, type ChangeEvent } from 'react';
import { resolveUserAvatarSrc } from '../avatar/resolveUserAvatarSrc';
import { useMeAvatarObjectUrl } from '../avatar/useMeAvatarObjectUrl';
import { refreshCurrentUserFromServer } from '../lib/auth';

type Props = {
  userId: string;
  avatarFileId?: string | null;
  fullName?: string;
  size?: number;
  onAvatarFileIdChange?: (avatarFileId: string | null) => void;
  uploadLabel?: string;
  photoLabel?: string;
};

export default function ProfileAvatarPicker({
  userId,
  avatarFileId,
  fullName = '',
  size = 72,
  onAvatarFileIdChange,
  uploadLabel = 'Upload image',
  photoLabel = 'Profile photo',
}: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const uploaded = useMeAvatarObjectUrl(avatarFileId);
  const src = resolveUserAvatarSrc({ userId, avatarFileId: avatarFileId ?? null }, uploaded);
  const initials =
    fullName
      .split(' ')
      .map((w) => w[0])
      .join('')
      .toUpperCase()
      .slice(0, 2) || '?';

  const uploadFile = async (file: File) => {
    setBusy(true);
    setError(null);
    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const token = localStorage.getItem('token');
      const fd = new FormData();
      fd.append('file', file);
      const res = await fetch(`${base}/api/auth/me/avatar`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        credentials: 'include',
        body: fd,
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error((err as { error?: string }).error || 'Upload failed');
      }
      const next = await refreshCurrentUserFromServer();
      const nextId = (next as { avatarFileId?: string | null } | null)?.avatarFileId ?? null;
      onAvatarFileIdChange?.(nextId);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Upload failed');
    } finally {
      setBusy(false);
    }
  };

  const handleFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    void uploadFile(file);
    e.target.value = '';
  };

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
      <button
        type="button"
        disabled={busy}
        onClick={() => fileRef.current?.click()}
        style={{
          position: 'relative',
          width: size,
          height: size,
          borderRadius: 16,
          overflow: 'hidden',
          border: '2px solid #F3F4F6',
          background: '#F3F4F6',
          flexShrink: 0,
          cursor: busy ? 'wait' : 'pointer',
          padding: 0,
          opacity: busy ? 0.7 : 1,
        }}
      >
        {src ? (
          <img src={src} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        ) : (
          <span
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '100%',
              height: '100%',
              fontSize: size * 0.28,
              color: '#6B7280',
            }}
          >
            {initials}
          </span>
        )}
      </button>
      <div>
        <p style={{ fontSize: 14, color: '#374151' }}>{photoLabel}</p>
        <button
          type="button"
          disabled={busy}
          onClick={() => fileRef.current?.click()}
          style={{
            marginTop: 2,
            fontSize: 14,
            color: '#16A34A',
            background: 'none',
            border: 'none',
            cursor: busy ? 'wait' : 'pointer',
            padding: 0,
          }}
        >
          {busy ? 'Uploading…' : uploadLabel}
        </button>
        {error ? <p style={{ fontSize: 12, color: '#B42318', marginTop: 4 }}>{error}</p> : null}
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="image/jpeg,image/png,image/gif,image/webp"
        hidden
        onChange={handleFile}
      />
    </div>
  );
}
