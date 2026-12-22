import { useCallback, useState } from 'react';
import ActionButton from '../../../shared/components/ActionButton';
import SettingsModalFrame, { settingsModalFooterStyle } from '../../../shared/components/settings/SettingsModalFrame';
import { showConfirm } from '../../../shared/components/notice/notice-api';
import { useCancelOnEscape } from '../../../shared/hooks/useCancelOnEscape';

type Props = {
  open: boolean;
  currentLogo: string | null;
  hasCustomLogo: boolean;
  isReadOnly: boolean;
  busy: boolean;
  onClose: () => void;
  onUpload: (file: File) => Promise<void>;
  onDelete: () => Promise<void>;
};

export default function HelpCentreLogoModal({
  open,
  currentLogo,
  hasCustomLogo,
  isReadOnly,
  busy,
  onClose,
  onUpload,
  onDelete,
}: Props) {
  const [draftFile, setDraftFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState('');

  const close = useCallback(() => {
    setDraftFile(null);
    setPreview(null);
    setError('');
    onClose();
  }, [onClose]);

  useCancelOnEscape(open, close);
  if (!open) return null;

  const displaySrc = preview || currentLogo;

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/jpg'].includes(file.type)) {
      setError('Invalid file type. Supported formats: PNG or JPEG.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError('File size must be less than 2MB.');
      return;
    }
    setError('');
    setDraftFile(file);
    const reader = new FileReader();
    reader.onloadend = () => setPreview(reader.result as string);
    reader.readAsDataURL(file);
  };

  return (
    <SettingsModalFrame isOpen={open} title="Help Centre logo" onClose={close}>
      <p style={{ fontSize: 13, color: '#667085', marginBottom: 16 }}>
        Upload a logo used only by the Help Centre. PNG or JPEG up to 2MB. The image is resized after upload. While no custom logo is set, visitors see the instance login logo.
      </p>
      {displaySrc ? (
        <div
          style={{
            marginBottom: 16,
            padding: 12,
            border: '1px solid #EAECF0',
            borderRadius: 8,
            background: 'var(--ng-surface-panel, #fff)',
            display: 'flex',
            justifyContent: 'center',
          }}
        >
          <img src={displaySrc} alt="Logo preview" style={{ maxWidth: '100%', maxHeight: 80, objectFit: 'contain' }} />
        </div>
      ) : (
        <div
          style={{
            marginBottom: 16,
            padding: 24,
            border: '1px dashed #D0D5DD',
            borderRadius: 8,
            textAlign: 'center',
            color: '#667085',
            fontSize: 13,
          }}
        >
          No logo uploaded
        </div>
      )}
      {!isReadOnly ? (
        <label style={{ display: 'block', fontSize: 14, fontWeight: 500, marginBottom: 8 }}>Choose file</label>
      ) : null}
      {!isReadOnly ? (
        <input
          type="file"
          accept="image/png,image/jpeg,image/jpg"
          onChange={(event) => handleFile(event.target.files?.[0])}
        />
      ) : null}
      {error ? <p style={{ fontSize: 12, color: '#B42318', marginTop: 8 }}>{error}</p> : null}
      <div style={settingsModalFooterStyle}>
        {!isReadOnly && hasCustomLogo ? (
          <ActionButton
            text="Remove logo"
            color="gray"
            enabled={!busy}
            onClick={async () => {
              const ok = await showConfirm({
                variant: 'danger',
                title: 'Remove logo?',
                message: 'Remove the Help Centre logo? Visitors will see the instance login logo if one is set.',
                confirmLabel: 'Remove logo',
              });
              if (!ok) return;
              await onDelete();
              close();
            }}
          />
        ) : null}
        <ActionButton text="Cancel" color="gray" onClick={close} enabled={!busy} />
        {!isReadOnly ? (
          <ActionButton
            text="Upload"
            color="black"
            enabled={!busy && !!draftFile}
            onClick={async () => {
              if (!draftFile) return;
              await onUpload(draftFile);
              close();
            }}
          />
        ) : null}
      </div>
    </SettingsModalFrame>
  );
}
