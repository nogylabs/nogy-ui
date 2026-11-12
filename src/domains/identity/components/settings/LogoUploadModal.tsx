import { useState } from 'react';
import ActionButton from '../../../../shared/components/ActionButton';
import ModalShell from '../account/ModalShell';
import { showNotice, showConfirm } from '../../../../shared/components/notice';

type LogoUploadModalProps = {
  open: boolean;
  currentLogo: string | null;
  isReadOnly: boolean;
  onClose: () => void;
  onUpload: (file: File) => Promise<void>;
  onDelete: () => Promise<void>;
};

export default function LogoUploadModal({
  open,
  currentLogo,
  isReadOnly,
  onClose,
  onUpload,
  onDelete,
}: LogoUploadModalProps) {
  const [draftFile, setDraftFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const displaySrc = preview || currentLogo;

  const handleFile = (file: File | undefined) => {
    if (!file) return;
    const validTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/svg+xml'];
    if (!validTypes.includes(file.type)) {
      showNotice({ variant: 'warning', message: 'Invalid file type. Supported formats: PNG, JPG, SVG' });
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      showNotice({ variant: 'warning', message: 'File size must be less than 2MB' });
      return;
    }
    setDraftFile(file);
    const reader = new FileReader();
    reader.onloadend = () => setPreview(reader.result as string);
    reader.readAsDataURL(file);
  };

  const close = () => {
    setDraftFile(null);
    setPreview(null);
    onClose();
  };

  const footer = (
    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 12, flexWrap: 'wrap' }}>
      {!isReadOnly && currentLogo ? (
        <ActionButton
          text="Remove logo"
          color="gray"
          enabled={!busy}
          onClick={async () => {
            const ok = await showConfirm({
              variant: 'danger',
              title: 'Remove logo?',
              message: 'Remove the instance logo from login and registration pages?',
              confirmLabel: 'Remove logo',
            });
            if (!ok) return;
            setBusy(true);
            try {
              await onDelete();
              close();
            } finally {
              setBusy(false);
            }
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
            setBusy(true);
            try {
              await onUpload(draftFile);
              close();
            } finally {
              setBusy(false);
            }
          }}
        />
      ) : null}
    </div>
  );

  return (
    <ModalShell title="Instance logo" footer={footer} onClose={close}>
      <p style={{ fontSize: 13, color: '#667085', marginBottom: 16 }}>
        Upload a logo for login and registration pages. PNG, JPG, or SVG up to 2MB. Recommended size about 200×80px.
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
          <img
            src={displaySrc}
            alt="Logo preview"
            style={{ maxWidth: '100%', maxHeight: 80, objectFit: 'contain' }}
          />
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
        <input type="file" accept="image/png,image/jpeg,image/jpg,image/svg+xml" onChange={(e) => handleFile(e.target.files?.[0])} />
      ) : null}
    </ModalShell>
  );
}
