import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Crop } from 'lucide-react';

export type CropRect = { x: number; y: number; w: number; h: number };

type Props = {
  open: boolean;
  src: string;
  initialCrop?: CropRect | null;
  onClose: () => void;
  /** NG-517 Mode A — crop metadata only (percent of natural dimensions). */
  onApply: (crop: { x: number; y: number; width: number; height: number }) => void;
};

const DEFAULT_CROP: CropRect = { x: 10, y: 10, w: 80, h: 80 };

export default function WikiImageCropModal({ open, src, initialCrop, onClose, onApply }: Props) {
  const [crop, setCrop] = useState<CropRect>(DEFAULT_CROP);
  const [dragging, setDragging] = useState<null | 'move' | 'tl' | 'tr' | 'bl' | 'br'>(null);
  const [startMouse, setStartMouse] = useState({ x: 0, y: 0 });
  const [startCrop, setStartCrop] = useState<CropRect>({ x: 10, y: 10, w: 80, h: 80 });
  const containerRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    if (!open) return;
    setCrop(initialCrop ?? DEFAULT_CROP);
  }, [open, src, initialCrop]);

  const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

  const onMouseDown = (e: React.MouseEvent, handle: typeof dragging) => {
    e.preventDefault();
    e.stopPropagation();
    setDragging(handle);
    setStartMouse({ x: e.clientX, y: e.clientY });
    setStartCrop({ ...crop });
  };

  useEffect(() => {
    if (!dragging) return;
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const W = rect.width;
    const H = rect.height;

    const onMove = (e: MouseEvent) => {
      const dx = ((e.clientX - startMouse.x) / W) * 100;
      const dy = ((e.clientY - startMouse.y) / H) * 100;
      setCrop(() => {
        let { x, y, w, h } = startCrop;
        if (dragging === 'move') {
          x = clamp(x + dx, 0, 100 - w);
          y = clamp(y + dy, 0, 100 - h);
        } else if (dragging === 'br') {
          w = clamp(w + dx, 10, 100 - x);
          h = clamp(h + dy, 10, 100 - y);
        } else if (dragging === 'tl') {
          const nx = clamp(x + dx, 0, x + w - 10);
          const ny = clamp(y + dy, 0, y + h - 10);
          w = w + (x - nx);
          h = h + (y - ny);
          x = nx;
          y = ny;
        } else if (dragging === 'tr') {
          const ny = clamp(y + dy, 0, y + h - 10);
          w = clamp(w + dx, 10, 100 - x);
          h = h + (y - ny);
          y = ny;
        } else if (dragging === 'bl') {
          const nx = clamp(x + dx, 0, x + w - 10);
          w = w + (x - nx);
          x = nx;
          h = clamp(h + dy, 10, 100 - y);
        }
        return { x, y, w, h };
      });
    };
    const onUp = () => setDragging(null);
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
    return () => {
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
    };
  }, [dragging, startMouse, startCrop]);

  const applyCrop = useCallback(() => {
    onApply({
      x: crop.x,
      y: crop.y,
      width: crop.w,
      height: crop.h,
    });
    onClose();
  }, [crop, onApply, onClose]);

  if (!open) return null;

  const handleStyle = (corner: typeof dragging, style: React.CSSProperties) => (
    <div
      className="wiki-image-crop-handle"
      style={{
        position: 'absolute',
        width: 16,
        height: 16,
        background: '#ffffff',
        border: '2px solid #155eef',
        borderRadius: 2,
        boxShadow: '0 1px 3px rgba(16,24,40,0.2)',
        zIndex: 10,
        ...style,
      }}
      onMouseDown={(e) => onMouseDown(e, corner)}
    />
  );

  return (
    <div className="wiki-modal-overlay" onClick={onClose}>
      <div className="wiki-modal wiki-modal-lg" style={{ maxWidth: 640 }} onClick={(e) => e.stopPropagation()}>
        <h3 style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Crop size={16} />
          Crop Image
        </h3>
        <p className="wiki-image-crop-hint">
          Drag corner handles to adjust the crop. Drag inside the selection to reposition.
        </p>
        <div ref={containerRef} className="wiki-image-crop-stage">
          <img ref={imgRef} src={src} alt="" draggable={false} />
          <div
            className="wiki-image-crop-selection"
            style={{
              position: 'absolute',
              left: `${crop.x}%`,
              top: `${crop.y}%`,
              width: `${crop.w}%`,
              height: `${crop.h}%`,
              border: '2px solid #155eef',
              cursor: 'move',
              boxSizing: 'border-box',
            }}
            onMouseDown={(e) => onMouseDown(e, 'move')}
          >
            {[33.33, 66.66].map((p) => (
              <div key={`v-${p}`}>
                <div
                  style={{
                    position: 'absolute',
                    top: 0,
                    bottom: 0,
                    left: `${p}%`,
                    borderLeft: '1px solid rgba(255,255,255,0.35)',
                    pointerEvents: 'none',
                  }}
                />
                <div
                  style={{
                    position: 'absolute',
                    left: 0,
                    right: 0,
                    top: `${p}%`,
                    borderTop: '1px solid rgba(255,255,255,0.35)',
                    pointerEvents: 'none',
                  }}
                />
              </div>
            ))}
          </div>
          {handleStyle('tl', { left: `calc(${crop.x}% - 8px)`, top: `calc(${crop.y}% - 8px)`, cursor: 'nw-resize' })}
          {handleStyle('tr', {
            left: `calc(${crop.x + crop.w}% - 8px)`,
            top: `calc(${crop.y}% - 8px)`,
            cursor: 'ne-resize',
          })}
          {handleStyle('bl', {
            left: `calc(${crop.x}% - 8px)`,
            top: `calc(${crop.y + crop.h}% - 8px)`,
            cursor: 'sw-resize',
          })}
          {handleStyle('br', {
            left: `calc(${crop.x + crop.w}% - 8px)`,
            top: `calc(${crop.y + crop.h}% - 8px)`,
            cursor: 'se-resize',
          })}
        </div>
        <div className="wiki-image-crop-footer">
          <span className="wiki-image-crop-size-label">
            {Math.round(crop.w)}% × {Math.round(crop.h)}%
          </span>
          <div className="wiki-modal-actions" style={{ padding: 0 }}>
            <button type="button" className="wiki-btn wiki-btn-sm wiki-btn-ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="button" className="wiki-btn wiki-btn-sm wiki-btn-primary" onClick={applyCrop}>
              <Check size={14} />
              Apply Crop
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
