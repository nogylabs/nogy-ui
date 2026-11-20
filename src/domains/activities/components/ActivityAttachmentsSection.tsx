import { useRef } from 'react';
import type { KeyboardEvent } from 'react';
import { Download, Eye, FileText, Paperclip, Trash2, Upload } from 'lucide-react';
import { detailLabelStyle, detailSectionStyle } from './ActivityDetailShell';
import {
  isPreviewableAttachment,
  type ActivityAttachment,
} from '../attachments/activity-attachments-api';
import { useActivityAttachments } from '../attachments/useActivityAttachments';
import { formatLocalDateYmd } from '../lib/format-activity-date';
import ActionButton from '../../../shared/components/ActionButton';

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

export default function ActivityAttachmentsSection({
  activityId,
  allowUpload = true,
}: {
  activityId?: string;
  allowUpload?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const {
    attachments,
    loading,
    mutating,
    error,
    uploadAttachment,
    deleteAttachment,
    downloadAttachment,
    previewAttachment,
    previewUrl,
    previewMime,
    clearPreview,
  } = useActivityAttachments(activityId);

  const disabled = !activityId || loading || mutating || !allowUpload;

  const onPickFiles = async (files: FileList | null) => {
    if (!files?.length || !activityId) return;
    for (let i = 0; i < files.length; i += 1) {
      const f = files.item(i);
      if (f) {
        try {
          await uploadAttachment(f);
        } catch {
          /* error surfaced via hook */
        }
      }
    }
    if (inputRef.current) inputRef.current.value = '';
  };

  const openFilePicker = () => {
    if (!disabled) inputRef.current?.click();
  };

  const onEmptyKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      openFilePicker();
    }
  };

  return (
    <section style={detailSectionStyle}>
      <div style={attachmentsHeaderRowStyle}>
        <label style={attachmentsTitleStyle}>Attachments</label>
        <input
          ref={inputRef}
          type="file"
          multiple
          style={{ display: 'none' }}
          onChange={(e) => void onPickFiles(e.target.files)}
        />
        {allowUpload ? (
          <ActionButton text="Upload" icon={Upload} color="gray" enabled={!disabled} onClick={openFilePicker} />
        ) : null}
      </div>

      {loading && <p style={mutedStyle}>Loading attachments…</p>}
      {!loading && attachments.length === 0 && (
        <div
          role={allowUpload ? 'button' : undefined}
          tabIndex={allowUpload && !disabled ? 0 : -1}
          style={{ ...emptyStyle, cursor: allowUpload && !disabled ? 'pointer' : 'default' }}
          onClick={allowUpload ? openFilePicker : undefined}
          onKeyDown={allowUpload ? onEmptyKeyDown : undefined}
          aria-label={allowUpload ? 'Upload attachments' : undefined}
        >
          <Paperclip size={30} style={{ color: '#98A2B3', marginBottom: 8 }} />
          <p style={{ fontSize: 13, color: '#667085' }}>No attachments yet</p>
          {allowUpload ? (
            <p style={{ fontSize: 12, color: '#98A2B3', marginTop: 4 }}>Click to upload</p>
          ) : null}
        </div>
      )}

      {attachments.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {attachments.map((item: ActivityAttachment) => (
            <div key={item.attachmentId} style={rowStyle}>
              <div style={rowMainStyle}>
                <div style={iconCellStyle}>
                  <FileText size={18} style={{ color: '#667085' }} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p style={nameStyle}>{item.fileName}</p>
                  <p style={metaStyle}>
                    {formatBytes(item.sizeBytes)} · {item.mimeType} · {item.uploadedBy.name} ·{' '}
                    {formatLocalDateYmd(item.createdAt)}
                  </p>
                </div>
              </div>
              <div style={actionsRowStyle}>
                <button
                  type="button"
                  style={linkButtonStyle}
                  disabled={disabled}
                  onClick={() => void downloadAttachment(item.attachmentId, item.fileName)}
                >
                  <Download size={14} />
                  Download
                </button>
                {isPreviewableAttachment(item.mimeType) && (
                  <button
                    type="button"
                    style={linkButtonStyle}
                    disabled={disabled}
                    onClick={() => void previewAttachment(item)}
                  >
                    <Eye size={14} />
                    Preview
                  </button>
                )}
                {item.canDelete && (
                  <button
                    type="button"
                    style={dangerLinkStyle}
                    disabled={disabled}
                    onClick={() => void deleteAttachment(item.attachmentId)}
                  >
                    <Trash2 size={14} />
                    Delete
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {previewUrl && (
        <div style={previewWrapStyle}>
          <div style={previewHeaderStyle}>
            <span style={mutedStyle}>Preview</span>
            <button type="button" style={linkButtonStyle} onClick={clearPreview}>
              Close
            </button>
          </div>
          {previewMime?.startsWith('image/') ? (
            <img src={previewUrl} alt="Attachment preview" style={previewImgStyle} />
          ) : (
            <iframe title="PDF preview" src={previewUrl} style={previewFrameStyle} />
          )}
        </div>
      )}

      {error && <p style={errorStyle}>{error}</p>}
    </section>
  );
}

const attachmentsHeaderRowStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 12,
  marginBottom: 8,
};

const attachmentsTitleStyle: React.CSSProperties = {
  ...detailLabelStyle,
  marginBottom: 0,
};

const primaryButtonStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 8,
  padding: '8px 12px',
  border: 'none',
  borderRadius: 8,
  background: '#111827',
  color: '#fff',
  cursor: 'pointer',
  fontSize: 13,
  fontWeight: 500,
};

const emptyStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  padding: 32,
  border: '1px dashed #D0D5DD',
  borderRadius: 8,
  background: '#F9FAFB',
};

const rowStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'flex-start',
  justifyContent: 'space-between',
  gap: 12,
  padding: 12,
  border: '1px solid #EAECF0',
  borderRadius: 8,
  background: 'var(--ng-surface-panel, #fff)',
};

const rowMainStyle: React.CSSProperties = {
  display: 'flex',
  gap: 12,
  flex: 1,
  minWidth: 0,
};

const iconCellStyle: React.CSSProperties = {
  width: 36,
  height: 36,
  borderRadius: 8,
  background: '#F9FAFB',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexShrink: 0,
};

const nameStyle: React.CSSProperties = {
  margin: 0,
  fontSize: 14,
  fontWeight: 600,
  color: '#111827',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
};

const metaStyle: React.CSSProperties = {
  margin: '4px 0 0',
  fontSize: 12,
  color: '#667085',
};

const actionsRowStyle: React.CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: 12,
  justifyContent: 'flex-end',
  alignItems: 'center',
  flexShrink: 0,
};

const linkButtonStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 4,
  border: 'none',
  background: 'transparent',
  color: '#475467',
  fontSize: 12,
  cursor: 'pointer',
  padding: 0,
};

const dangerLinkStyle: React.CSSProperties = {
  ...linkButtonStyle,
  color: '#B42318',
};

const mutedStyle: React.CSSProperties = { margin: 0, fontSize: 12, color: '#667085' };

const errorStyle: React.CSSProperties = { margin: 0, color: '#b42318', fontSize: 12 };

const previewWrapStyle: React.CSSProperties = {
  marginTop: 8,
  border: '1px solid #EAECF0',
  borderRadius: 8,
  padding: 12,
  background: '#F9FAFB',
};

const previewHeaderStyle: React.CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  marginBottom: 8,
};

const previewImgStyle: React.CSSProperties = {
  maxWidth: '100%',
  maxHeight: 360,
  objectFit: 'contain',
  display: 'block',
  margin: '0 auto',
};

const previewFrameStyle: React.CSSProperties = {
  width: '100%',
  minHeight: 420,
  border: 'none',
  borderRadius: 6,
  background: 'var(--ng-surface-panel, #fff)',
};
