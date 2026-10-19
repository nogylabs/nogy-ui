import { useEffect, useState } from 'react';
import { fetchWhiteboardAttachmentBlob } from '../../api/whiteboard-api';

type Props = {
  workspaceId: string;
  whiteboardId: string;
  fileId: string;
  alt?: string;
  style?: React.CSSProperties;
};

export default function WhiteboardAuthImage({ workspaceId, whiteboardId, fileId, alt, style }: Props) {
  const [src, setSrc] = useState<string | undefined>();

  useEffect(() => {
    let url: string | undefined;
    let cancelled = false;
    void (async () => {
      try {
        const blob = await fetchWhiteboardAttachmentBlob(workspaceId, whiteboardId, fileId);
        if (cancelled) return;
        url = URL.createObjectURL(blob);
        setSrc(url);
      } catch {
        if (!cancelled) setSrc(undefined);
      }
    })();
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [workspaceId, whiteboardId, fileId]);

  if (!src) {
    return <div style={{ ...style, background: '#F2F4F7' }} />;
  }

  return <img src={src} alt={alt ?? ''} style={style} draggable={false} />;
}
