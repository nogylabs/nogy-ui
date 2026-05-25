import { Download, FileText, Image as ImageIcon, Trash2 } from 'lucide-react';
import type { WikiAttachment } from '../api/wiki-attachments-api';
import { isWikiImageMime } from '../api/wiki-attachments-api';

type Props = {
  attachment: WikiAttachment;
  thumbnailUrl?: string | null;
  showInsert?: boolean;
  onInsert?: () => void;
  onDownload: () => void;
  onDelete: () => void;
};

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

export default function WikiAttachmentRow({
  attachment,
  thumbnailUrl,
  showInsert = false,
  onInsert,
  onDownload,
  onDelete,
}: Props) {
  const isImage = isWikiImageMime(attachment.mimeType);

  return (
    <div className="wiki-attachment-row">
      <div className="wiki-attachment-thumb">
        {isImage && thumbnailUrl ? (
          <img src={thumbnailUrl} alt="" />
        ) : isImage ? (
          <ImageIcon size={22} color="#667085" />
        ) : (
          <FileText size={22} color="#667085" />
        )}
      </div>
      <div className="wiki-attachment-meta">
        <div className="wiki-attachment-name" title={attachment.fileName}>
          {attachment.fileName}
        </div>
        <div className="wiki-attachment-size">{formatBytes(attachment.sizeBytes)}</div>
      </div>
      <div className="wiki-attachment-actions">
        {showInsert && onInsert && (
          <button type="button" className="wiki-attachment-action-btn" title="Insert" onClick={onInsert}>
            Insert
          </button>
        )}
        <button
          type="button"
          className="wiki-attachment-action-btn"
          title="Download"
          aria-label="Download"
          onClick={onDownload}
        >
          <Download size={14} />
        </button>
        <button
          type="button"
          className="wiki-attachment-action-btn is-danger"
          title="Delete"
          aria-label="Delete"
          onClick={onDelete}
        >
          <Trash2 size={14} />
        </button>
      </div>
    </div>
  );
}
