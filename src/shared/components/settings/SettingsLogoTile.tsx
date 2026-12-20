import { Image } from 'lucide-react';

type SettingsLogoTileProps = {
  src?: string | null;
  alt?: string;
  isReadOnly?: boolean;
  onChange?: () => void;
};

export default function SettingsLogoTile({
  src,
  alt = 'Logo',
  isReadOnly = false,
  onChange,
}: SettingsLogoTileProps) {
  return (
    <div
      style={{
        border: '1px solid #EAECF0',
        borderRadius: 8,
        padding: 12,
        minHeight: 88,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
        background: '#F9FAFB',
      }}
    >
      {src ? (
        <img src={src} alt={alt} style={{ maxWidth: '100%', maxHeight: 56, objectFit: 'contain' }} />
      ) : (
        <span style={{ fontSize: 12, color: '#98A2B3' }}>No logo</span>
      )}
      {!isReadOnly && onChange ? (
        <button
          type="button"
          onClick={onChange}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 6,
            fontSize: 13,
            fontWeight: 600,
            color: '#175CD3',
            background: 'none',
            border: 'none',
            cursor: 'pointer',
          }}
        >
          <Image size={14} />
          Change logo
        </button>
      ) : null}
    </div>
  );
}
