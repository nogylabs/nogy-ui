import { forwardRef, useEffect, useState, type ComponentType } from 'react';
import { NgLoading } from '../../../shared/loading';
import type { WikiTreeNode } from '../api/wiki-api';
import type { WikiAttachment } from '../api/wiki-attachments-api';
import { loadWikiBlockEditor } from '../lazy/load-wiki-editor';
import type { WikiBlockEditorHandle } from './wiki-block-editor-types';

type Props = {
  initialMarkdown: string;
  pageId: string;
  childNodes: WikiTreeNode[];
  attachments: WikiAttachment[];
  onMarkdownChange: (markdown: string) => void;
  onTableCellClick?: (cell: HTMLTableCellElement | null) => void;
  onImageClick?: (img: HTMLImageElement | null) => void;
  onEditorInput?: () => void;
  onMacroConfigure?: (blockId: string, macroType: string) => void;
  onReplaceImageBlock?: (blockId: string) => void;
  onOpenDiagramModal?: (blockId: string, source: string) => void;
  onNavigate?: (pageId: string) => void;
  onDownloadAttachment?: (attachmentId: string) => void;
  onOpenActivity?: (activityId: string, workspaceId: string) => void;
};

type EditorComponent = ComponentType<
  Props & { ref?: React.Ref<WikiBlockEditorHandle | null> }
>;

function EditorChunkFallback() {
  return (
    <div className="wiki-editor-chunk-loading">
      <NgLoading variant="action" label="Loading editor…" size="sm" />
    </div>
  );
}

/**
 * NG-749-P2 — load WikiBlockEditor only after mount (edit mode).
 * Uses explicit `import()` in useEffect so the wiki route shell does not
 * Vite-preload the Toast Editor chunk on first view.
 */
const LazyWikiBlockEditor = forwardRef<WikiBlockEditorHandle, Props>(function LazyWikiBlockEditor(
  props,
  ref
) {
  const [Editor, setEditor] = useState<EditorComponent | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void loadWikiBlockEditor()
      .then((mod) => {
        if (!cancelled) setEditor(() => mod.default as unknown as EditorComponent);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  if (failed) {
    return (
      <NgLoading
        variant="inline"
        status="error"
        error="Failed to load editor. Refresh and try again."
      />
    );
  }
  if (!Editor) return <EditorChunkFallback />;
  return <Editor {...props} ref={ref} />;
});

export default LazyWikiBlockEditor;
