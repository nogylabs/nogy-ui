import { useEffect } from 'react';
import { Download, X } from 'lucide-react';

type Props = {
  src: string;
  onClose: () => void;
  onDownload?: () => void;
};

export default function WikiImageLightbox({ src, onClose, onDownload }: Props) {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, [onClose]);

  return (
    <div
      className="wiki-image-lightbox"
      role="dialog"
      aria-modal
      aria-label="Image preview"
      onClick={onClose}
    >
      <div className="wiki-image-lightbox-inner" onClick={(e) => e.stopPropagation()}>
        <img src={src} alt="" />
        <button type="button" className="wiki-image-lightbox-close" onClick={onClose} aria-label="Close">
          <X size={16} />
        </button>
        {onDownload && (
          <button type="button" className="wiki-image-lightbox-download" onClick={onDownload}>
            <Download size={14} />
            Download
          </button>
        )}
      </div>
    </div>
  );
}
