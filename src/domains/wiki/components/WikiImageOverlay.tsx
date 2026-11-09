import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Crop,
  Download,
  X,
  ZoomIn,
} from 'lucide-react';
import type { WikiEditorHandle } from './wiki-block-editor-types';
import {
  downloadWikiAttachmentBlob,
  fetchWikiAttachmentBlob,
} from '../api/wiki-attachments-api';
import {
  getWikiImagePersistSrc,
  parseWikiImageAlignFromElement,
} from '../utils/wiki-editor-image-hydrate';
import { parseWikiAttachmentIdFromSrc } from '../utils/wiki-insert-markup';
import type { WikiImageAlign } from '../utils/wiki-image-markdown';
import { snapImageWidth } from '../../../shared/rich-document/image/rich-image-layout';
import { showToast } from '../../../shared/components/toast';

type Props = {
  image: HTMLImageElement;
  editorRef: React.RefObject<WikiEditorHandle | null>;
  onClose: () => void;
  onLightbox: (src: string) => void;
  onCrop: (image: HTMLImageElement) => void;
};

export default function WikiImageOverlay({ image, editorRef, onClose, onLightbox, onCrop }: Props) {
  const [rect, setRect] = useState<DOMRect>(() => image.getBoundingClientRect());
  const [align, setAlign] = useState<WikiImageAlign>(
    () => parseWikiImageAlignFromElement(image) ?? 'center'
  );
  const draggingRef = useRef<'left' | 'right' | null>(null);
  const startXRef = useRef(0);
  const startWRef = useRef(0);

  const updateRect = useCallback(() => {
    setRect(image.getBoundingClientRect());
  }, [image]);

  useEffect(() => {
    image.classList.add('wiki-img-selected');
    updateRect();
    window.addEventListener('scroll', updateRect, true);
    window.addEventListener('resize', updateRect);
    const ro = new ResizeObserver(updateRect);
    ro.observe(image);
    return () => {
      image.classList.remove('wiki-img-selected');
      window.removeEventListener('scroll', updateRect, true);
      window.removeEventListener('resize', updateRect);
      ro.disconnect();
    };
  }, [image, updateRect]);

  const applyAlign = (next: WikiImageAlign) => {
    setAlign(next);
    editorRef.current?.patchImageFromElement(image, { align: next });
    requestAnimationFrame(updateRect);
  };

  const startDrag = (e: React.MouseEvent, side: 'left' | 'right') => {
    e.preventDefault();
    e.stopPropagation();
    draggingRef.current = side;
    startXRef.current = e.clientX;
    startWRef.current = image.offsetWidth || Number(image.getAttribute('width')) || 400;

    const onMove = (ev: MouseEvent) => {
      const dx = ev.clientX - startXRef.current;
      const delta = side === 'right' ? dx : -dx;
      const newW = snapImageWidth(startWRef.current + delta);
      image.style.width = `${newW}px`;
      image.setAttribute('width', String(newW));
      updateRect();
    };
    const onUp = () => {
      draggingRef.current = null;
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
      const w = snapImageWidth(image.offsetWidth || startWRef.current);
      editorRef.current?.patchImageFromElement(image, { width: w });
      requestAnimationFrame(updateRect);
    };
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
  };

  const handleDownload = async () => {
    const persistSrc = getWikiImagePersistSrc(image);
    const attachmentId = parseWikiAttachmentIdFromSrc(persistSrc);
    if (attachmentId) {
      try {
        const { blob, fileName } = await downloadWikiAttachmentBlob(attachmentId);
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        a.click();
        URL.revokeObjectURL(url);
      } catch (e: unknown) {
        showToast({ variant: 'red', message: (e as Error)?.message || 'Download failed' });
      }
      return;
    }
    const a = document.createElement('a');
    a.href = image.getAttribute('src') || persistSrc;
    a.download = 'image';
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.click();
  };

  const handleZoom = async () => {
    const persistSrc = getWikiImagePersistSrc(image);
    const attachmentId = parseWikiAttachmentIdFromSrc(persistSrc);
    if (attachmentId) {
      try {
        const blob = await fetchWikiAttachmentBlob(attachmentId, 'original');
        onLightbox(URL.createObjectURL(blob));
        return;
      } catch {
        /* fall through */
      }
    }
    onLightbox(image.getAttribute('src') || persistSrc);
  };

  const handleW = 12;
  const toolbarLeft = Math.max(8, rect.right - 168);
  const toolbarTop = Math.max(8, rect.top + 6);

  const OverlayBtn = ({
    label,
    onClick,
    active,
    children,
  }: {
    label: string;
    onClick: () => void;
    active?: boolean;
    children: React.ReactNode;
  }) => (
    <button
      type="button"
      className={`wiki-image-overlay-btn${active ? ' is-active' : ''}`}
      title={label}
      aria-label={label}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
    >
      {children}
    </button>
  );

  return (
    <>
      <div
        className="wiki-image-selection-frame"
        style={{
          top: rect.top,
          left: rect.left,
          width: rect.width,
          height: rect.height,
        }}
      />
      <div
        className="wiki-image-resize-handle"
        style={{
          top: rect.top + rect.height / 2 - 24,
          left: rect.left - handleW / 2,
        }}
        onMouseDown={(e) => startDrag(e, 'left')}
      >
        <div className="wiki-image-resize-handle-pill" />
      </div>
      <div
        className="wiki-image-resize-handle"
        style={{
          top: rect.top + rect.height / 2 - 24,
          left: rect.right - handleW / 2,
        }}
        onMouseDown={(e) => startDrag(e, 'right')}
      >
        <div className="wiki-image-resize-handle-pill" />
      </div>
      <div
        className="wiki-image-overlay-toolbar"
        style={{ top: toolbarTop, left: toolbarLeft }}
        onMouseDown={(e) => e.preventDefault()}
      >
        <OverlayBtn label="Align left" active={align === 'left'} onClick={() => applyAlign('left')}>
          <AlignLeft size={14} />
        </OverlayBtn>
        <OverlayBtn label="Align center" active={align === 'center'} onClick={() => applyAlign('center')}>
          <AlignCenter size={14} />
        </OverlayBtn>
        <OverlayBtn label="Align right" active={align === 'right'} onClick={() => applyAlign('right')}>
          <AlignRight size={14} />
        </OverlayBtn>
        <span className="wiki-image-overlay-sep" />
        <OverlayBtn label="Crop" onClick={() => onCrop(image)}>
          <Crop size={14} />
        </OverlayBtn>
        <OverlayBtn label="View full size" onClick={() => void handleZoom()}>
          <ZoomIn size={14} />
        </OverlayBtn>
        <OverlayBtn label="Download" onClick={() => void handleDownload()}>
          <Download size={14} />
        </OverlayBtn>
        <span className="wiki-image-overlay-sep" />
        <OverlayBtn label="Dismiss" onClick={onClose}>
          <X size={14} />
        </OverlayBtn>
      </div>
    </>
  );
}
