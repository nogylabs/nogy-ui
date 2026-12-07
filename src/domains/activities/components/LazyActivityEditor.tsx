import { forwardRef, useEffect, useState, type ComponentType } from 'react';
import { NgLoading } from '../../../shared/loading';
import type { RichDocumentEditorHandle } from '../../../shared/rich-document/editor/RichDocumentEditorHandle';

type Props = {
  activityId: string;
  initialMarkdown: string;
  onMarkdownChange: (markdown: string) => void;
  onEditorInput?: () => void;
};

type EditorComponent = ComponentType<
  Props & { ref?: React.Ref<RichDocumentEditorHandle | null> }
>;

/**
 * NG-749-P2 — keep Toast / RichDocumentEditor off the first SPA paint.
 * Activity description view must not download the editor; load on edit only.
 */
const LazyActivityEditor = forwardRef<RichDocumentEditorHandle, Props>(function LazyActivityEditor(
  props,
  ref
) {
  const [Editor, setEditor] = useState<EditorComponent | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void import('./ActivityEditor')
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
    return <NgLoading variant="inline" status="error" error="Failed to load editor." />;
  }
  if (!Editor) {
    return <NgLoading variant="action" label="Loading editor…" size="sm" />;
  }
  return <Editor {...props} ref={ref} />;
});

export default LazyActivityEditor;
