import type { ClipboardEvent as ReactClipboardEvent } from 'react';
import { Copy, Settings, Trash2 } from 'lucide-react';
import {
  RICH_IMG_ALIGN_ATTR,
  RICH_IMG_ATTACHMENT_ID_ATTR,
  RICH_IMG_CROP_H,
  RICH_IMG_CROP_W,
  RICH_IMG_CROP_X,
  RICH_IMG_CROP_Y,
  RICH_IMG_PERSIST_SRC_ATTR,
  applyCropStylesToElement,
} from '../../../shared/rich-document/image/collect-image-hints';
import type { RichImageCrop } from '../../../shared/rich-document/types';
import { formatCanonicalImageBlock } from '../../../shared/rich-document/serializer/format-canonical-image-block';
import { WIKI_IMG_BLOB_URL_ATTR, useWikiImageDisplaySrc } from '../hooks/useWikiImageDisplaySrc';
import { parseWikiAttachmentIdFromSrc } from '../utils/wiki-insert-markup';

export const WIKI_IMAGE_BLOCK_ID_ATTR = 'data-wiki-image-block-id';

type Props = {
  blockId?: string;
  src: string;
  alt?: string;
  width?: number;
  align?: 'left' | 'center' | 'right';
  crop?: RichImageCrop | null;
  onClick?: (src: string) => void;
  onSelectImage?: (img: HTMLImageElement) => void;
  onReplace?: () => void;
  onCopy?: () => void;
  onDelete?: () => void;
};

export default function WikiImageBlock({
  blockId,
  src,
  alt,
  width,
  align = 'center',
  crop,
  onClick,
  onSelectImage,
  onReplace,
  onCopy,
  onDelete,
}: Props) {
  const { displaySrc, loading, isBlobUrl } = useWikiImageDisplaySrc(src);
  const attachmentId = parseWikiAttachmentIdFromSrc(src) ?? undefined;
  const widthPx = width ? `${width}px` : undefined;
  const showControls = Boolean(onReplace || onCopy || onDelete);

  const writeCanonicalCopy = (event: ReactClipboardEvent) => {
    const markup = formatCanonicalImageBlock({
      src,
      alt: alt ?? 'image',
      width,
      align,
      crop,
    });
    event.clipboardData.setData('text/html', markup);
    event.clipboardData.setData('text/plain', markup.trim());
    event.preventDefault();
  };

  return (
    <figure
      className={`wiki-block wiki-image-block nogira-img-align-${align}`}
      onCopy={writeCanonicalCopy}
    >
      <span className="wiki-image-block-host">
        <button
          type="button"
          className="wiki-image-block-button"
          onClick={(event) => {
            const image = event.currentTarget.querySelector('img');
            if (image && onSelectImage) {
              onSelectImage(image);
              return;
            }
            onClick?.(src);
          }}
        >
          {loading || !displaySrc ? (
            <span
              role="img"
              aria-label={alt ?? 'Loading image'}
              style={{
                display: 'inline-block',
                width: widthPx ?? '120px',
                minHeight: 48,
                background: '#F2F4F7',
              }}
            />
          ) : (
            <img
              src={displaySrc}
              alt={alt ?? 'image'}
              width={width}
              style={{
                width: widthPx,
                objectFit: crop ? 'cover' : undefined,
                objectPosition: crop
                  ? `${crop.x + crop.width / 2}% ${crop.y + crop.height / 2}%`
                  : undefined,
              }}
              className={crop ? 'nogira-img-cropped' : undefined}
              {...{
                [WIKI_IMAGE_BLOCK_ID_ATTR]: blockId,
                [RICH_IMG_PERSIST_SRC_ATTR]: src,
                [RICH_IMG_ATTACHMENT_ID_ATTR]: attachmentId,
                [RICH_IMG_ALIGN_ATTR]: align,
                [RICH_IMG_CROP_X]: crop?.x,
                [RICH_IMG_CROP_Y]: crop?.y,
                [RICH_IMG_CROP_W]: crop?.width,
                [RICH_IMG_CROP_H]: crop?.height,
                ...(isBlobUrl ? { [WIKI_IMG_BLOB_URL_ATTR]: displaySrc } : null),
              }}
              ref={(image) => {
                if (image) applyCropStylesToElement(image, crop);
              }}
            />
          )}
        </button>
        {showControls && (
          <div className="wiki-image-block-controls" aria-label="Image block controls">
            {onReplace && (
              <button
                type="button"
                className="wiki-macro-block-icon-btn"
                title="Replace image"
                aria-label="Replace image"
                onClick={(event) => {
                  event.stopPropagation();
                  onReplace();
                }}
              >
                <Settings size={15} />
              </button>
            )}
            {onCopy && (
              <button
                type="button"
                className="wiki-macro-block-icon-btn"
                title="Copy"
                aria-label="Copy image"
                onClick={(event) => {
                  event.stopPropagation();
                  onCopy();
                }}
              >
                <Copy size={15} />
              </button>
            )}
            {onDelete && (
              <button
                type="button"
                className="wiki-macro-block-icon-btn"
                title="Delete"
                aria-label="Delete image"
                onClick={(event) => {
                  event.stopPropagation();
                  onDelete();
                }}
              >
                <Trash2 size={15} />
              </button>
            )}
          </div>
        )}
      </span>
    </figure>
  );
}
