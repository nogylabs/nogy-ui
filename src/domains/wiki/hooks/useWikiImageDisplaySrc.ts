import { useEffect, useState } from 'react';
import { fetchWikiAttachmentBlob } from '../api/wiki-attachments-api';
import { isAllowedExternalImageSrc, toWikiEditorImageUrl } from '../utils/wiki-image-markdown';
import { isInternalWikiAttachmentSrc, parseWikiAttachmentIdFromSrc } from '../utils/wiki-insert-markup';

export const WIKI_IMG_BLOB_URL_ATTR = 'data-wiki-blob-url';

export function useWikiImageDisplaySrc(src: string): {
  displaySrc?: string;
  loading: boolean;
  isBlobUrl: boolean;
} {
  const needsAuthBlob = isInternalWikiAttachmentSrc(src);
  const [displaySrc, setDisplaySrc] = useState<string | undefined>();
  const [loading, setLoading] = useState(needsAuthBlob);

  useEffect(() => {
    if (!needsAuthBlob) {
      setLoading(false);
      if (isAllowedExternalImageSrc(src)) {
        setDisplaySrc(toWikiEditorImageUrl(src));
      } else {
        setDisplaySrc(undefined);
      }
      return;
    }

    const attachmentId = parseWikiAttachmentIdFromSrc(src);
    if (!attachmentId) {
      setLoading(false);
      setDisplaySrc(undefined);
      return;
    }

    const variant = src.includes('variant=original') ? 'original' : 'preview';
    let cancelled = false;
    let blobUrl: string | undefined;

    setLoading(true);
    void (async () => {
      try {
        const blob = await fetchWikiAttachmentBlob(attachmentId, variant);
        if (cancelled) return;
        blobUrl = URL.createObjectURL(blob);
        setDisplaySrc(blobUrl);
      } catch {
        if (!cancelled) setDisplaySrc(undefined);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      if (blobUrl) URL.revokeObjectURL(blobUrl);
    };
  }, [needsAuthBlob, src]);

  return {
    displaySrc,
    loading,
    isBlobUrl: Boolean(displaySrc?.startsWith('blob:')),
  };
}
