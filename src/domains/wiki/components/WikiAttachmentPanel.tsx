import { useCallback, useEffect, useRef, useState } from 'react';
import { Paperclip, Upload } from 'lucide-react';
import { useWikiAttachments } from '../hooks/useWikiAttachments';
import WikiAttachmentRow from './WikiAttachmentRow';

type AttachmentsState = ReturnType<typeof useWikiAttachments>;

type Props = {
  pageId: string;
  canEdit: boolean;
  /** When provided by PageContextSidebar, avoids a second list fetch (NG-748). */
  attachmentsState?: AttachmentsState;
};

export default function WikiAttachmentPanel({ pageId, canEdit, attachmentsState }: Props) {
  const internalState = useWikiAttachments(attachmentsState ? undefined : pageId, {
    enabled: !attachmentsState,
  });
  const {
    attachments,
    loading,
    error,
    uploadJobs,
    uploadFiles,
    retryUpload,
    removeUploadJob,
    removeAttachment,
    downloadAttachment,
    thumbnailUrlFor,
  } = attachmentsState ?? internalState;

  const [thumbById, setThumbById] = useState<Record<string, string>>({});
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const next: Record<string, string> = {};
      for (const a of attachments) {
        if (!a.isImage) continue;
        const url = await thumbnailUrlFor(a);
        if (cancelled) {
          if (url) URL.revokeObjectURL(url);
          continue;
        }
        if (url) next[a.attachmentId] = url;
      }
      if (!cancelled) {
        setThumbById((prev) => {
          Object.values(prev).forEach((u) => URL.revokeObjectURL(u));
          return next;
        });
      }
    })();
    return () => {
      cancelled = true;
      setThumbById((prev) => {
        Object.values(prev).forEach((u) => URL.revokeObjectURL(u));
        return {};
      });
    };
  }, [attachments, thumbnailUrlFor]);

  const handleFiles = useCallback(
    (files: FileList | File[] | null) => {
      if (!files?.length || !canEdit) return;
      void uploadFiles(files);
    },
    [canEdit, uploadFiles]
  );

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    handleFiles(e.dataTransfer.files);
  };

  if (!canEdit) {
    return (
      <p className="wiki-attachments-empty" style={{ padding: 12 }}>
        Attachments are available when editing.
      </p>
    );
  }

  return (
    <div
      className="wiki-attachments-panel"
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={onDrop}
    >
      <div className="wiki-attachments-panel-header">
        <div className="wiki-attachments-panel-title">
          <Paperclip size={16} style={{ color: '#667085', flexShrink: 0 }} />
          <span>Attachments</span>
          <span className="wiki-attachments-badge">{attachments.length}</span>
        </div>
        <button
          type="button"
          className="wiki-btn wiki-btn-sm wiki-btn-ghost"
          onClick={() => fileInputRef.current?.click()}
        >
          <Upload size={14} />
          Upload
        </button>
        <input
          ref={fileInputRef}
          type="file"
          multiple
          style={{ display: 'none' }}
          onChange={(e) => {
            handleFiles(e.target.files);
            e.target.value = '';
          }}
        />
      </div>

      <div className="wiki-attachments-panel-body">
        {error && (
          <p style={{ color: '#B42318', fontSize: 12, margin: '0 0 8px' }}>{error}</p>
        )}

        {uploadJobs.map((job) => (
          <div key={job.id} style={{ marginBottom: 8, fontSize: 12 }}>
            <div style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{job.file.name}</div>
            {job.status === 'uploading' && (
              <>
                <div
                  style={{
                    height: 4,
                    background: '#EAECF0',
                    borderRadius: 2,
                    marginTop: 4,
                    overflow: 'hidden',
                  }}
                >
                  <div
                    style={{
                      width: `${job.progress}%`,
                      height: '100%',
                      background: '#155EEF',
                    }}
                  />
                </div>
                <button
                  type="button"
                  className="wiki-btn-ghost"
                  style={{ marginTop: 4, fontSize: 11, border: 'none', background: 'none', cursor: 'pointer' }}
                  onClick={() => job.abort?.()}
                >
                  Cancel
                </button>
              </>
            )}
            {job.status === 'error' && (
              <div style={{ color: '#B42318' }}>
                {job.error}{' '}
                <button type="button" onClick={() => void retryUpload(job.id)}>
                  Retry
                </button>
                <button type="button" onClick={() => removeUploadJob(job.id)}>
                  Dismiss
                </button>
              </div>
            )}
            {job.status === 'cancelled' && (
              <button type="button" onClick={() => removeUploadJob(job.id)}>
                Dismiss
              </button>
            )}
          </div>
        ))}

        {loading && <p className="wiki-attachments-empty">Loading…</p>}
        {!loading && attachments.length === 0 && uploadJobs.length === 0 && (
          <p className="wiki-attachments-empty">No attachments yet.</p>
        )}
        {attachments.map((a) => (
          <WikiAttachmentRow
            key={a.attachmentId}
            attachment={a}
            thumbnailUrl={thumbById[a.attachmentId]}
            showInsert={false}
            onDownload={() => void downloadAttachment(a.attachmentId, a.fileName)}
            onDelete={() => void removeAttachment(a.attachmentId)}
          />
        ))}
      </div>

      <div
        className={`wiki-attachments-dropzone${dragOver ? ' is-drag-over' : ''}`}
        role="button"
        tabIndex={0}
        onClick={() => fileInputRef.current?.click()}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') fileInputRef.current?.click();
        }}
      >
        <Upload size={16} />
        Drop files or click to upload
      </div>
    </div>
  );
}
