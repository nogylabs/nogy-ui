import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import type { RichDocumentEditorHandle } from '../../../shared/rich-document/editor/RichDocumentEditorHandle';
import { useMentionPickerController } from '../../../shared/rich-document/picker/useMentionPickerController';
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
 * NG-788-P2 — @/# mention picker when activityId is a real UUID.
 */
const ActivityRichTextComposer = forwardRef<ActivityRichTextComposerHandle, Props>(
  function ActivityRichTextComposer(
    { activityId = '__draft__', initialMarkdown, onMarkdownChange, variant = 'description' },
    ref,
  ) {
    const editorRef = useRef<RichDocumentEditorHandle>(null);
    const editorMountRef = useRef<HTMLDivElement>(null);
    const [tableOpen, setTableOpen] = useState(false);
    const [linkOpen, setLinkOpen] = useState(false);
    const [mermaidOpen, setMermaidOpen] = useState(false);

    const {
      picker: mentionPicker,
      syncMentionFromEditor,
      onEditorKeyDown: onMentionKeyDown,
      onEditorKeyUp: onMentionKeyUp,
    } = useMentionPickerController({
      editorRef,
      sourceKind: 'ACTIVITY',
      sourceId: activityId,
    });

    useImperativeHandle(ref, () => ({
      flushMarkdown: async () =>
        (await editorRef.current?.flushMarkdownForTab()) ?? initialMarkdown,
    }), [initialMarkdown]);

    useEffect(() => {
      const isEditorEvent = (e: KeyboardEvent) => {
        const root = editorMountRef.current;
        if (!root) return false;
        const target = e.target as Node | null;
        const active = document.activeElement;
        return Boolean((target && root.contains(target)) || (active && root.contains(active)));
      };
      const onKeyDown = (e: KeyboardEvent) => {
        if (!isEditorEvent(e)) return;
        onMentionKeyDown(e);
      };
      const onKeyUp = (e: KeyboardEvent) => {
        if (!isEditorEvent(e)) return;
        onMentionKeyUp(e);
      };
      window.addEventListener('keydown', onKeyDown);
      window.addEventListener('keyup', onKeyUp);
      return () => {
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
      };
    }, [onMentionKeyDown, onMentionKeyUp]);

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
        <div className="activity-rich-composer-editor" ref={editorMountRef}>
          <LazyActivityEditor
            ref={editorRef}
            activityId={activityId}
            initialMarkdown={initialMarkdown}
            onMarkdownChange={onMarkdownChange}
            onEditorInput={syncMentionFromEditor}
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
        {mentionPicker}
      </div>
    );
  },
);

export default ActivityRichTextComposer;
