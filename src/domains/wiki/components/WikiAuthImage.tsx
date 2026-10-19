import { useEffect, useMemo, useState } from 'react';
import { fetchWikiAttachmentBlob } from '../api/wiki-attachments-api';
import {
  isInternalWikiAttachmentSrc,
  parseWikiAttachmentIdFromSrc,
} from '../utils/wiki-insert-markup';
import { cropToObjectPosition } from '../../../shared/rich-document/image/rich-image-layout';

type Props = {
  src: string;
  alt?: string;
  width?: string | number;
  height?: string | number;
  cropX?: string | number;
  cropY?: string | number;
  cropWidth?: string | number;
  cropHeight?: string | number;
  onClick?: (e: React.MouseEvent<HTMLImageElement>) => void;
  style?: React.CSSProperties;
};

export default function WikiAuthImage({
  src,
  alt,
  width,
  height,
  cropX,
  cropY,
  cropWidth,
  cropHeight,
  onClick,
  style,
}: Props) {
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

  const w =
    width != null && String(width).trim() !== ''
      ? Math.round(Number(width)) || undefined
      : undefined;
  const widthPx = w != null && w > 0 ? `${w}px` : undefined;

  const cropStyle = useMemo(() => {
    if (
      cropX == null ||
      cropY == null ||
      cropWidth == null ||
      cropHeight == null
    ) {
      return undefined;
    }
    const crop = {
      x: Number(cropX),
      y: Number(cropY),
      width: Number(cropWidth),
      height: Number(cropHeight),
    };
    return {
      objectFit: 'cover' as const,
      objectPosition: cropToObjectPosition(crop),
    };
  }, [cropX, cropY, cropWidth, cropHeight]);

  if (!objectUrl) {
    return (
      <span
        role="img"
        aria-label={alt ?? 'Loading image'}
        style={{
          display: 'inline-block',
          width: widthPx ?? '120px',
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
      style={{
        maxWidth: '100%',
        height: 'auto',
        ...(widthPx ? { width: widthPx } : null),
        ...cropStyle,
        ...style,
      }}
      onClick={onClick}
    />
  );
}
