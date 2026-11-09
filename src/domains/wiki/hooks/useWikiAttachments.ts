import { useCallback, useEffect, useState } from 'react';
import {
  deleteWikiAttachment,
  downloadWikiAttachmentBlob,
  fetchWikiAttachmentBlob,
  listWikiPageAttachments,
  uploadWikiAttachment,
  type WikiAttachment,
} from '../api/wiki-attachments-api';

export type WikiUploadJob = {
  id: string;
  file: File;
  progress: number;
  status: 'uploading' | 'done' | 'error' | 'cancelled';
  error?: string;
  abort?: () => void;
};

export type UseWikiAttachmentsOptions = {
  /** When false, skip auto-fetch (NG-748 — defer Page Context until expand). Default true. */
  enabled?: boolean;
};

export function useWikiAttachments(pageId?: string, options?: UseWikiAttachmentsOptions) {
  const enabled = options?.enabled !== false;
  const [attachments, setAttachments] = useState<WikiAttachment[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploadJobs, setUploadJobs] = useState<WikiUploadJob[]>([]);

  const load = useCallback(async () => {
    if (!pageId || !enabled) {
      if (!pageId) setAttachments([]);
      return;
    }
    try {
      setLoading(true);
      setError(null);
      const items = await listWikiPageAttachments(pageId);
      setAttachments(items);
    } catch (err: unknown) {
      setError((err as Error)?.message || 'Failed to fetch attachments');
    } finally {
      setLoading(false);
    }
  }, [pageId, enabled]);

  useEffect(() => {
    if (!enabled) return;
    void load();
  }, [load, enabled]);

  const uploadFiles = useCallback(
    async (files: FileList | File[]) => {
      if (!pageId) return;
      const list = Array.from(files);
      for (const file of list) {
        const jobId = `${Date.now()}-${file.name}-${Math.random()}`;
        const controller = new AbortController();
        setUploadJobs((prev) => [
          ...prev,
          {
            id: jobId,
            file,
            progress: 0,
            status: 'uploading',
            abort: () => controller.abort(),
          },
        ]);

        try {
          const created = await uploadWikiAttachment(pageId, file, {
            signal: controller.signal,
            onProgress: (percent) => {
              setUploadJobs((prev) =>
                prev.map((j) => (j.id === jobId ? { ...j, progress: percent } : j))
              );
            },
          });
          setUploadJobs((prev) =>
            prev.map((j) =>
              j.id === jobId ? { ...j, status: 'done', progress: 100 } : j
            )
          );
          setAttachments((prev) => [created, ...prev]);
        } catch (err: unknown) {
          const isAbort = err instanceof DOMException && err.name === 'AbortError';
          setUploadJobs((prev) =>
            prev.map((j) =>
              j.id === jobId
                ? {
                    ...j,
                    status: isAbort ? 'cancelled' : 'error',
                    error: isAbort ? undefined : (err as Error)?.message || 'Upload failed',
                  }
                : j
            )
          );
        }
      }
    },
    [pageId]
  );

  const retryUpload = useCallback(
    async (jobId: string) => {
      const job = uploadJobs.find((j) => j.id === jobId);
      if (!job || job.status !== 'error') return;
      setUploadJobs((prev) => prev.filter((j) => j.id !== jobId));
      await uploadFiles([job.file]);
    },
    [uploadJobs, uploadFiles]
  );

  const removeUploadJob = useCallback((jobId: string) => {
    setUploadJobs((prev) => prev.filter((j) => j.id !== jobId));
  }, []);

  const removeAttachment = useCallback(
    async (attachmentId: string) => {
      try {
        setError(null);
        await deleteWikiAttachment(attachmentId);
        setAttachments((prev) => prev.filter((a) => a.attachmentId !== attachmentId));
      } catch (err: unknown) {
        setError((err as Error)?.message || 'Failed to delete');
        throw err;
      }
    },
    []
  );

  const downloadAttachment = useCallback(async (attachmentId: string, fileName: string) => {
    const { blob, fileName: resolved } = await downloadWikiAttachmentBlob(attachmentId, fileName);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = resolved;
    a.click();
    URL.revokeObjectURL(url);
  }, []);

  const thumbnailUrlFor = useCallback(async (attachment: WikiAttachment): Promise<string | null> => {
    if (!attachment.isImage) return null;
    try {
      const variant = attachment.hasPreview ? 'preview' : 'original';
      const blob = await fetchWikiAttachmentBlob(attachment.attachmentId, variant);
      return URL.createObjectURL(blob);
    } catch {
      return null;
    }
  }, []);

  return {
    attachments,
    loading,
    error,
    uploadJobs,
    load,
    uploadFiles,
    retryUpload,
    removeUploadJob,
    removeAttachment,
    downloadAttachment,
    thumbnailUrlFor,
  };
}
