import { Download, FileText, Image as ImageIcon, Paperclip } from 'lucide-react';
import type { WikiAttachment } from '../api/wiki-attachments-api';
import MacroWrapper from './MacroWrapper';

type Props = {
  attachments: WikiAttachment[];
  isEditing: boolean;
  onConfigure?: () => void;
  onDownload?: (attachmentId: string) => void;
};

function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function FileIcon({ mimeType }: { mimeType: string }) {
  if (mimeType.startsWith('image/')) return <ImageIcon size={16} className="wiki-macro-file-icon image" />;
  if (mimeType === 'application/pdf') return <FileText size={16} className="wiki-macro-file-icon pdf" />;
  return <Paperclip size={16} className="wiki-macro-file-icon default" />;
}

export default function AttachmentsListMacro({
  attachments,
  isEditing,
  onConfigure,
  onDownload,
}: Props) {
  if (attachments.length === 0 && !isEditing) return null;

  return (
    <MacroWrapper isEditing={isEditing} onConfigure={onConfigure}>
      <div className="wiki-macro-card-shell">
        <div className="wiki-macro-card-header">
          <Paperclip size={16} />
          <span className="wiki-macro-card-header-title">
            Attachments <span className="wiki-macro-card-count">({attachments.length})</span>
          </span>
        </div>
        {attachments.length === 0 ? (
          <div className="wiki-macro-card-body">
            <div className="wiki-macro-empty-state">
              <Paperclip size={18} />
              <div>
                <p className="wiki-macro-empty-title">No attachments yet</p>
                <p className="wiki-macro-empty-copy">
                  This macro will list files once attachments are added to this page.
                </p>
              </div>
            </div>
          </div>
        ) : (
          <div className="wiki-macro-attachments-list">
            {attachments.map((a) => (
              <div key={a.attachmentId} className="wiki-macro-attachment-row">
                <FileIcon mimeType={a.mimeType} />
                <div className="wiki-macro-attachment-info">
                  <p className="wiki-macro-attachment-name">{a.fileName}</p>
                  <p className="wiki-macro-attachment-meta">
                    {formatSize(a.sizeBytes)} · uploaded by {a.uploadedBy?.name ?? 'Unknown'}
                  </p>
                </div>
                {onDownload && (
                  <button
                    type="button"
                    className="wiki-macro-attachment-download"
                    onClick={() => onDownload(a.attachmentId)}
                    title="Download"
                  >
                    <Download size={14} />
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </MacroWrapper>
  );
}
