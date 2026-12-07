import { forwardRef, useMemo } from 'react';
import RichDocumentEditor from '../../../shared/rich-document/editor/RichDocumentEditor';
import type { RichDocumentEditorHandle } from '../../../shared/rich-document/editor/RichDocumentEditorHandle';
import { createActivityRichDocumentEditorBridge } from '../utils/activity-rich-document-editor-bridge';
import '../../../domains/wiki/styles/wiki-editor.css';

export type ActivityEditorHandle = RichDocumentEditorHandle;

type Props = {
  activityId: string;
  initialMarkdown: string;
  onMarkdownChange: (markdown: string) => void;
  onEditorInput?: () => void;
};

const ActivityEditor = forwardRef<ActivityEditorHandle, Props>(function ActivityEditor(
  { activityId, initialMarkdown, onMarkdownChange, onEditorInput },
  ref,
) {
  const bridge = useMemo(
    () => createActivityRichDocumentEditorBridge(activityId),
    [activityId],
  );

  return (
    <RichDocumentEditor
      ref={ref}
      bridge={bridge}
      initialMarkdown={initialMarkdown}
      onMarkdownChange={onMarkdownChange}
      onEditorInput={onEditorInput}
      editorHeight="auto"
    />
  );
});

export default ActivityEditor;
