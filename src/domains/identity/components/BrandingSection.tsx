import { Upload, X } from 'lucide-react';
import ActionIconButton from '../../../shared/components/ActionIconButton';

type BrandingSectionProps = {
  logo: string | null;
  logoFileName: string | null;
  logoMimeType: string | null;
  isReadOnly: boolean;
  onLogoUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onDeleteLogo: () => void;
};

export default function BrandingSection({
  logo,
  logoFileName,
  logoMimeType,
  isReadOnly,
  onLogoUpload,
  onDeleteLogo,
}: BrandingSectionProps) {
  return (
    <div style={sectionStyle}>
      <h3 style={sectionTitleStyle}>Branding</h3>
      <p style={{ fontSize: 13, color: '#667085', marginBottom: 16 }}>
        Upload a logo to display on login and registration pages. Supported formats: PNG, JPG, SVG (max 2MB). 
        Recommended size: 200x80px.
      </p>
      
      {logo ? (
        <div style={{ marginBottom: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 12 }}>
            <img
              src={logo}
              alt={logoFileName || 'Logo'}
              style={{
                maxWidth: 200,
                maxHeight: 80,
                width: 'auto',
                height: 'auto',
                objectFit: 'contain',
                border: '1px solid #EAECF0',
                borderRadius: 8,
                padding: 8,
                background: 'var(--ng-surface-panel, #fff)',
              }}
            />
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 14, fontWeight: 500, marginBottom: 4 }}>
                {logoFileName || 'Logo'}
              </div>
              <div style={{ fontSize: 12, color: '#667085' }}>
                {logoMimeType}
              </div>
            </div>
            {!isReadOnly && (
              <ActionIconButton icon={X} onClick={onDeleteLogo} title="Remove logo" color="#F04438" />
            )}
          </div>
        </div>
      ) : (
        <div style={{ 
          padding: 32, 
          textAlign: 'center', 
          border: '2px dashed #EAECF0', 
          borderRadius: 8, 
          marginBottom: 16,
          background: '#F9FAFB',
        }}>
          <div style={{ fontSize: 14, color: '#667085', marginBottom: 12 }}>
            No logo configured. Upload a logo to display on login pages.
          </div>
        </div>
      )}

      {!isReadOnly && (
        <div style={{ display: 'flex', gap: 12 }}>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
            <input
              type="file"
              accept="image/png,image/jpeg,image/jpg,image/svg+xml"
              onChange={onLogoUpload}
              style={{ display: 'none' }}
              id="logo-upload"
            />
            <button
              type="button"
              onClick={() => document.getElementById('logo-upload')?.click()}
              style={{
                ...primaryBtnStyle,
                display: 'flex',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <Upload size={16} />
              {logo ? 'Replace Logo' : 'Upload Logo'}
            </button>
          </label>
        </div>
      )}
    </div>
  );
}

const sectionStyle: React.CSSProperties = { marginBottom: 32, padding: 20, border: '1px solid #EAECF0', borderRadius: 12, background: 'var(--ng-surface-panel, #fff)' };
const sectionTitleStyle: React.CSSProperties = { fontSize: 16, fontWeight: 600, marginBottom: 16, color: '#344054' };
const primaryBtnStyle: React.CSSProperties = { padding: '10px 20px', borderRadius: 8, background: 'var(--ng-primary, #111827)', color: 'var(--ng-primary-fg, #fff)', fontSize: 14, fontWeight: 500, border: 'none', cursor: 'pointer' };
