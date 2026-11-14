import { useEffect, useRef, useState } from 'react';
import { ExternalLink, FileImage, Globe, Upload, X } from 'lucide-react';
import { listWikiPageAttachments, uploadWikiAttachment } from '../api/wiki-attachments-api';
import { isAllowedExternalImageSrc } from '../utils/wiki-image-markdown';
import { wikiAttachmentImageSrc } from '../utils/wiki-insert-markup';
import { showToast } from '../../../shared/components/toast';
import { useCancelOnEscape } from '../../../shared/hooks/useCancelOnEscape';

type Tab = 'upload' | 'link' | 'attachments';

type Props = {
  open: boolean;
  pageId: string;
  onClose: () => void;
  onInsert: (payload: { imageUrl: string; alt: string }) => void;
};

const TABS: { id: Tab; label: string; icon: typeof Upload }[] = [
  { id: 'upload', label: 'Upload', icon: Upload },
  { id: 'link', label: 'Link', icon: Globe },
  { id: 'attachments', label: 'Attachments', icon: FileImage },
];

export default function WikiInsertImageModal({ open, pageId, onClose, onInsert }: Props) {
  const [tab, setTab] = useState<Tab>('upload');
  const [linkUrl, setLinkUrl] = useState('');
  const [linkAlt, setLinkAlt] = useState('');
  const [dragOver, setDragOver] = useState(false);
  const [previewSrc, setPreviewSrc] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [pageAttachments, setPageAttachments] = useState<
    Array<{ attachmentId: string; fileName: string; mimeType: string }>
  >([]);
  const [attachmentsLoading, setAttachmentsLoading] = useState(false);
  const [selectedAttachmentId, setSelectedAttachmentId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewBlobRef = useRef<string | null>(null);

  const revokePreview = () => {
    if (previewBlobRef.current) {
      URL.revokeObjectURL(previewBlobRef.current);
      previewBlobRef.current = null;
    }
    setPreviewSrc(null);
  };

  const reset = () => {
    setTab('upload');
    setLinkUrl('');
    setLinkAlt('');
    setDragOver(false);
    revokePreview();
    setUploading(false);
    setPendingFile(null);
    setSelectedAttachmentId(null);
  };

  useEffect(() => {
    if (open) reset();
    return () => revokePreview();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (!open || tab !== 'attachments') return;
    let cancelled = false;
    (async () => {
      setAttachmentsLoading(true);
      try {
        const items = await listWikiPageAttachments(pageId);
        if (cancelled) return;
        setPageAttachments(items.filter((a) => a.mimeType.startsWith('image/')));
      } catch {
        if (!cancelled) setPageAttachments([]);
      } finally {
        if (!cancelled) setAttachmentsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [open, tab, pageId]);

  const handleClose = () => {
    reset();
    onClose();
  };

  useCancelOnEscape(open, handleClose);

  if (!open) return null;

  const handleFile = (file: File) => {
    if (!file.type.startsWith('image/')) {
      showToast({ variant: 'yellow', message: 'Please select an image file' });
      return;
    }
    revokePreview();
    const url = URL.createObjectURL(file);
    previewBlobRef.current = url;
    setPreviewSrc(url);
    setPendingFile(file);
  };

  const handleInsertUpload = async () => {
    const file = pendingFile;
    if (!file) return;
    setUploading(true);
    try {
      const created = await uploadWikiAttachment(pageId, file);
      const alt = file.name.replace(/\.[^.]+$/, '') || 'image';
      onInsert({
        imageUrl: wikiAttachmentImageSrc(created.attachmentId, created.mimeType || file.type),
        alt,
      });
      handleClose();
    } catch (e: unknown) {
      showToast({ variant: 'red', message: (e as Error)?.message || 'Upload failed' });
    } finally {
      setUploading(false);
    }
  };

  const handleInsertLink = () => {
    const url = linkUrl.trim();
    if (!isAllowedExternalImageSrc(url)) {
      showToast({ variant: 'yellow', message: 'Enter a valid https image URL (JPEG, PNG, or WebP)' });
      return;
    }
    onInsert({ imageUrl: url, alt: linkAlt.trim() || 'image' });
    handleClose();
  };

  const handleInsertAttachment = () => {
    if (!selectedAttachmentId) return;
    const item = pageAttachments.find((a) => a.attachmentId === selectedAttachmentId);
    const alt = item?.fileName.replace(/\.[^.]+$/, '') || 'image';
    onInsert({
      imageUrl: wikiAttachmentImageSrc(selectedAttachmentId, item?.mimeType),
      alt,
    });
    handleClose();
  };

  return (
    <div className="wiki-modal-overlay" onClick={handleClose}>
      <div className="wiki-modal wiki-modal-lg" onClick={(e) => e.stopPropagation()}>
        <h3>Insert Image</h3>
        <div className="wiki-image-modal-tabs">
          {TABS.map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                className={`wiki-image-modal-tab${tab === t.id ? ' is-active' : ''}`}
                onClick={() => setTab(t.id)}
              >
                <Icon size={14} />
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="wiki-image-modal-body">
          {tab === 'upload' && (
            <>
              <div
                className={`wiki-image-dropzone${previewSrc ? ' is-compact' : ''}${dragOver ? ' is-drag-over' : ''}`}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOver(true);
                }}
                onDragLeave={() => setDragOver(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOver(false);
                  const f = e.dataTransfer.files[0];
                  if (f) handleFile(f);
                }}
                onClick={() => !previewSrc && fileInputRef.current?.click()}
              >
                {previewSrc ? (
                  <div className="wiki-image-preview-wrap">
                    <img src={previewSrc} alt="Preview" />
                    <button
                      type="button"
                      className="wiki-image-preview-clear"
                      onClick={(e) => {
                        e.stopPropagation();
                        revokePreview();
                        setPendingFile(null);
                        if (fileInputRef.current) fileInputRef.current.value = '';
                      }}
                    >
                      <X size={12} />
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="wiki-image-dropzone-icon">
                      <Upload size={20} />
                    </div>
                    <div style={{ textAlign: 'center' }}>
                      <p style={{ margin: 0, fontSize: 14, fontWeight: 500 }}>Drop an image here</p>
                      <p style={{ margin: '4px 0 0', fontSize: 12, color: '#667085' }}>
                        PNG, JPG, GIF, WebP
                      </p>
                    </div>
                  </>
                )}
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                hidden
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleFile(f);
                }}
              />
            </>
          )}

          {tab === 'link' && (
            <>
              <label className="wiki-modal-field">
                <span className="wiki-modal-label">Image URL</span>
                <input
                  autoFocus
                  placeholder="https://example.com/image.png"
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleInsertLink();
                  }}
                />
              </label>
              <label className="wiki-modal-field">
                <span className="wiki-modal-label">Alt text (optional)</span>
                <input
                  placeholder="Describe the image"
                  value={linkAlt}
                  onChange={(e) => setLinkAlt(e.target.value)}
                />
              </label>
              {linkUrl.trim() && (
                <div className="wiki-image-link-preview">
                  <img
                    src={linkUrl.trim()}
                    alt={linkAlt || 'preview'}
                    onError={(e) => {
                      (e.target as HTMLImageElement).style.display = 'none';
                    }}
                  />
                </div>
              )}
            </>
          )}

          {tab === 'attachments' && (
            <div className="wiki-attachments-pick-list">
              {attachmentsLoading && (
                <p style={{ fontSize: 13, color: '#667085' }}>Loading page attachments…</p>
              )}
              {!attachmentsLoading && pageAttachments.length === 0 && (
                <p style={{ fontSize: 13, color: '#667085' }}>No images on this page yet. Upload one first.</p>
              )}
              {!attachmentsLoading &&
                pageAttachments.map((a) => (
                  <button
                    key={a.attachmentId}
                    type="button"
                    className={`wiki-attachments-pick-row${selectedAttachmentId === a.attachmentId ? ' is-selected' : ''}`}
                    onClick={() => setSelectedAttachmentId(a.attachmentId)}
                  >
                    <FileImage size={16} />
                    <span>{a.fileName}</span>
                  </button>
                ))}
            </div>
          )}
        </div>

        <div className="wiki-image-modal-actions wiki-modal-actions" style={{ paddingTop: 0 }}>
          <button type="button" className="wiki-btn wiki-btn-sm wiki-btn-ghost" onClick={handleClose}>
            Cancel
          </button>
          {tab === 'upload' && (
            <button
              type="button"
              className="wiki-btn wiki-btn-sm wiki-btn-primary"
              disabled={uploading}
              onClick={() => {
                if (previewSrc) void handleInsertUpload();
                else fileInputRef.current?.click();
              }}
            >
              <Upload size={14} />
              {uploading ? 'Uploading…' : previewSrc ? 'Insert Image' : 'Choose File'}
            </button>
          )}
          {tab === 'link' && (
            <button
              type="button"
              className="wiki-btn wiki-btn-sm wiki-btn-primary"
              disabled={!linkUrl.trim()}
              onClick={handleInsertLink}
            >
              <ExternalLink size={14} />
              Embed Image
            </button>
          )}
          {tab === 'attachments' && (
            <button
              type="button"
              className="wiki-btn wiki-btn-sm wiki-btn-primary"
              disabled={!selectedAttachmentId}
              onClick={handleInsertAttachment}
            >
              <FileImage size={14} />
              Insert Image
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
