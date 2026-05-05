import { useCallback, useEffect, useState } from 'react';
import {
  deleteActivityAttachment,
  downloadActivityAttachmentBlob,
  fetchActivityAttachmentPreviewBlob,
  listActivityAttachments,
  uploadActivityAttachment,
  type ActivityAttachment,
} from './activity-attachments-api';

export function useActivityAttachments(activityId?: string) {
  const [attachments, setAttachments] = useState<ActivityAttachment[]>([]);
  const [loading, setLoading] = useState(false);
  const [mutating, setMutating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewMime, setPreviewMime] = useState<string | null>(null);

  const clearPreview = useCallback(() => {
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
    setPreviewMime(null);
  }, []);

  const load = useCallback(async () => {
    if (!activityId) {
      setAttachments([]);
      return;
    }
    try {
      setLoading(true);
      setError(null);
      const items = await listActivityAttachments(activityId);
      setAttachments(items);
    } catch (err: any) {
      setError(err?.message || 'Failed to fetch attachments');
    } finally {
      setLoading(false);
    }
  }, [activityId]);

  useEffect(() => {
    clearPreview();
    void load();
  }, [load, clearPreview]);

  useEffect(
    () => () => {
      clearPreview();
    },
    [clearPreview],
  );

  const uploadAttachment = useCallback(
    async (file: File) => {
      if (!activityId) return;
      try {
        setMutating(true);
        setError(null);
        await uploadActivityAttachment(activityId, file);
        await load();
      } catch (err: any) {
        setError(err?.message || 'Failed to upload');
        throw err;
      } finally {
        setMutating(false);
      }
    },
    [activityId, load],
  );

  const deleteAttachment = useCallback(
    async (attachmentId: string) => {
      if (!activityId) return;
      try {
        setMutating(true);
        setError(null);
        await deleteActivityAttachment(activityId, attachmentId);
        clearPreview();
        await load();
      } catch (err: any) {
        setError(err?.message || 'Failed to delete');
        throw err;
      } finally {
        setMutating(false);
      }
    },
    [activityId, load, clearPreview],
  );

  const downloadAttachment = useCallback(
    async (attachmentId: string, listFileName?: string) => {
      if (!activityId) return;
      const { blob, fileName } = await downloadActivityAttachmentBlob(
        activityId,
        attachmentId,
        listFileName,
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      a.click();
      URL.revokeObjectURL(url);
    },
    [activityId],
  );

  const previewAttachment = useCallback(
    async (attachment: ActivityAttachment) => {
      if (!activityId) return;
      clearPreview();
      const blob = await fetchActivityAttachmentPreviewBlob(activityId, attachment.attachmentId);
      const url = URL.createObjectURL(blob);
      setPreviewUrl(url);
      setPreviewMime(blob.type || attachment.mimeType);
    },
    [activityId, clearPreview],
  );

  return {
    attachments,
    loading,
    mutating,
    error,
    refresh: load,
    uploadAttachment,
    deleteAttachment,
    downloadAttachment,
    previewAttachment,
    previewUrl,
    previewMime,
    clearPreview,
  };
}
