import { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import type { RichDocumentEditorHandle } from '../../../shared/rich-document/editor/RichDocumentEditorHandle';
import LazyActivityEditor from './LazyActivityEditor';
import ActivityFormatToolbar from './ActivityFormatToolbar';
import ActivityInsertLinkModal from './ActivityInsertLinkModal';
import ActivityInsertMermaidModal from './ActivityInsertMermaidModal';
import ActivityInsertTableModal from './ActivityInsertTableModal';
import '../styles/activity-description.css';

export type ActivityRichTextComposerHandle = {
  flushMarkdown: () => Promise<string>;
};

type Props = {
  activityId?: string;
  initialMarkdown: string;
  onMarkdownChange: (markdown: string) => void;
  variant?: 'description' | 'comment';
};

/**
 * NG-768 — one lazy shared-rich-document host for create descriptions and comments.
 * Draft descriptions deliberately omit image upload until an Activity id exists.
 */
const ActivityRichTextComposer = forwardRef<ActivityRichTextComposerHandle, Props>(
  function ActivityRichTextComposer(
    { activityId = '__draft__', initialMarkdown, onMarkdownChange, variant = 'description' },
    ref,
  ) {
    const editorRef = useRef<RichDocumentEditorHandle>(null);
    const [tableOpen, setTableOpen] = useState(false);
    const [linkOpen, setLinkOpen] = useState(false);
    const [mermaidOpen, setMermaidOpen] = useState(false);

    useImperativeHandle(ref, () => ({
      flushMarkdown: async () =>
        (await editorRef.current?.flushMarkdownForTab()) ?? initialMarkdown,
    }), [initialMarkdown]);

    const compact = variant === 'comment';

    return (
      <div className={`activity-rich-composer activity-rich-composer-${variant}`}>
        <ActivityFormatToolbar
          editorRef={editorRef}
          variant={compact ? 'comment' : 'full'}
          onInsertLink={() => setLinkOpen(true)}
          onInsertTable={compact ? undefined : () => setTableOpen(true)}
          onInsertMermaid={compact ? undefined : () => setMermaidOpen(true)}
        />
        <div className="activity-rich-composer-editor">
          <LazyActivityEditor
            ref={editorRef}
            activityId={activityId}
            initialMarkdown={initialMarkdown}
            onMarkdownChange={onMarkdownChange}
          />
        </div>

        {!compact ? (
          <ActivityInsertTableModal
            open={tableOpen}
            onClose={() => setTableOpen(false)}
            onInsert={(rows, cols) => {
              editorRef.current?.exec('addTable', { rowCount: rows, columnCount: cols });
              setTableOpen(false);
            }}
          />
        ) : null}
        <ActivityInsertLinkModal
          open={linkOpen}
          onClose={() => setLinkOpen(false)}
          onInsert={(text, url) => {
            editorRef.current?.exec('addLink', { linkText: text, linkUrl: url });
            setLinkOpen(false);
          }}
        />
        {!compact ? (
          <ActivityInsertMermaidModal
            open={mermaidOpen}
            onClose={() => setMermaidOpen(false)}
            onInsert={(source) => {
              editorRef.current?.insertMermaid(source);
              setMermaidOpen(false);
            }}
          />
        ) : null}
      </div>
    );
  },
);

export default ActivityRichTextComposer;
