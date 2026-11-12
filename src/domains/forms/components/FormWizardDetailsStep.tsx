import { useState } from 'react';
import { Camera } from 'lucide-react';
import ModalShell from '../../identity/components/account/ModalShell';
import ActionButton from '../../../shared/components/ActionButton';
import ActivityTypeTagSelector from '../../../shared/components/ActivityTypeTagSelector';
import {
  settingsModalInputStyle,
  settingsModalLabelStyle,
  settingsModalTextareaStyle,
} from '../../../shared/components/settings/SettingsModalFrame';
import type { FormDraft } from '../api/forms.api';

export type FormActivityTypeOption = {
  id: string;
  name: string;
  key: string;
  icon?: string | null;
  color?: string | null;
};

export default function FormWizardDetailsStep({
  draft,
  types,
  typeLocked,
  logoPreview,
  onChange,
  onLogo,
  onClearLogo,
}: {
  draft: FormDraft;
  types: FormActivityTypeOption[];
  typeLocked: boolean;
  logoPreview: string | null;
  onChange: (next: Partial<FormDraft>) => void;
  onLogo: (file: File) => void;
  onClearLogo: () => void;
}) {
  const selected = types.find((type) => type.id === draft.activityTypeId);
  const [logoOpen, setLogoOpen] = useState(false);
  const [logoFile, setLogoFile] = useState<File | null>(null);

  return (
    <div>
      <h2 style={titleStyle}>Form details</h2>
      <label style={settingsModalLabelStyle}>Name</label>
      <input value={draft.name} onChange={(event) => onChange({ name: event.target.value })} style={settingsModalInputStyle} />
      <div style={{ display: 'grid', gridTemplateColumns: '160px 1fr', gap: 16, marginTop: 16 }}>
        <div>
          <label style={settingsModalLabelStyle}>Banner color</label>
          <input
            type="color"
            value={draft.bannerColor || '#111827'}
            onChange={(event) => onChange({ bannerColor: event.target.value })}
            style={{ ...settingsModalInputStyle, height: 40, padding: 4 }}
          />
        </div>
        <div>
          <label style={settingsModalLabelStyle}>Logo</label>
          <button type="button" onClick={() => { setLogoFile(null); setLogoOpen(true); }} style={logoButtonStyle} aria-label="Change logo">
            {logoPreview ? (
              <img src={logoPreview} alt="" style={logoImageStyle} />
            ) : (
              <span style={logoEmptyStyle}>Logo</span>
            )}
            <span style={cameraStyle}><Camera size={16} color="#344054" /></span>
          </button>
        </div>
      </div>
      <label style={{ ...settingsModalLabelStyle, marginTop: 16 }}>Description</label>
      <textarea value={draft.description} onChange={(event) => onChange({ description: event.target.value })} style={{ ...settingsModalTextareaStyle, minHeight: 72 }} />
      <label style={{ ...settingsModalLabelStyle, marginTop: 16 }}>Activity type</label>
      <ActivityTypeTagSelector
        types={types.map((type) => ({ key: type.key, name: type.name, icon: type.icon, color: type.color }))}
        value={selected?.key ?? null}
        onChange={(key) => {
          if (typeLocked) return;
          const match = types.find((type) => type.key === key);
          onChange({ activityTypeId: match?.id ?? '' });
        }}
        placeholder="Select type"
        allowClear={false}
        disabled={typeLocked}
      />
      {logoOpen ? (
        <ModalShell
          title="Form logo"
          zIndex={2100}
          onClose={() => setLogoOpen(false)}
          footer={
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              {logoPreview ? (
                <ActionButton text="Remove" color="danger" onClick={() => { onClearLogo(); setLogoOpen(false); }} />
              ) : null}
              <ActionButton text="Cancel" color="gray" onClick={() => setLogoOpen(false)} />
              <ActionButton
                text="Upload"
                color="black"
                enabled={Boolean(logoFile)}
                onClick={() => {
                  if (!logoFile) return;
                  onLogo(logoFile);
                  setLogoOpen(false);
                }}
              />
            </div>
          }
        >
          <p style={{ marginTop: 0, color: '#344054', fontSize: 14 }}>
            Square images work best. JPEG, PNG, GIF, or WebP up to 5 MB.
          </p>
          <input
            type="file"
            accept="image/jpeg,image/png,image/gif,image/webp"
            onChange={(event) => setLogoFile(event.target.files?.[0] ?? null)}
          />
        </ModalShell>
      ) : null}
    </div>
  );
}

const titleStyle: React.CSSProperties = { fontSize: 20, fontWeight: 600, margin: '0 0 16px', color: '#111827' };
const logoButtonStyle: React.CSSProperties = { position: 'relative', width: 72, height: 72, padding: 0, border: 'none', background: 'transparent', cursor: 'pointer' };
const logoImageStyle: React.CSSProperties = { width: 72, height: 72, borderRadius: 12, objectFit: 'cover', border: '1px solid #EAECF0', background: '#F9FAFB' };
const logoEmptyStyle: React.CSSProperties = { ...logoImageStyle, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#667085', fontSize: 12 };
const cameraStyle: React.CSSProperties = { position: 'absolute', right: -4, bottom: -4, width: 28, height: 28, borderRadius: 999, border: '1px solid #EAECF0', background: 'var(--ng-surface-panel, #fff)', display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 12px rgba(15, 23, 42, 0.1)' };
