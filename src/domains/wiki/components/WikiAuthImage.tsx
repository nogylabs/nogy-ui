import { useEffect, useState } from 'react';
import { fetchWikiAttachmentBlob } from '../api/wiki-attachments-api';
import {
  isInternalWikiAttachmentSrc,
  parseWikiAttachmentIdFromSrc,
} from '../utils/wiki-insert-markup';

type Props = {
  src: string;
  alt?: string;
  width?: string | number;
  height?: string | number;
};

export default function WikiAuthImage({ src, alt, width, height }: Props) {
  const [objectUrl, setObjectUrl] = useState<string | undefined>();

  useEffect(() => {
    if (!isInternalWikiAttachmentSrc(src)) {
      setObjectUrl(undefined);
      return;
    }

    const attachmentId = parseWikiAttachmentIdFromSrc(src);
    if (!attachmentId) {
      setObjectUrl(undefined);
      return;
    }

    const variant = src.includes('variant=original') ? 'original' : 'preview';
    let cancelled = false;
    let url: string | undefined;

    void (async () => {
      try {
        const blob = await fetchWikiAttachmentBlob(attachmentId, variant);
        if (cancelled) return;
        url = URL.createObjectURL(blob);
        setObjectUrl(url);
      } catch {
        if (!cancelled) setObjectUrl(undefined);
      }
    })();

    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [src]);

  if (!isInternalWikiAttachmentSrc(src)) {
    return null;
  }

  const w = width != null ? String(width) : undefined;

  if (!objectUrl) {
    return (
      <span
        role="img"
        aria-label={alt ?? 'Loading image'}
        style={{
          display: 'inline-block',
          width: w ?? '120px',
          minHeight: 48,
          background: '#F2F4F7',
          borderRadius: 4,
        }}
      />
    );
  }

  return (
    <img
      src={objectUrl}
      alt={alt ?? ''}
      width={w}
      height={height != null ? String(height) : undefined}
      loading="lazy"
      style={{ maxWidth: '100%', height: 'auto' }}
    />
  );
}
