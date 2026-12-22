import { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import RichDocumentEditor from '../editor/RichDocumentEditor';
import type { RichDocumentEditorHandle } from '../editor/RichDocumentEditorHandle';
import CommentFormatToolbar from './CommentFormatToolbar';
import CommentInsertLinkModal from './CommentInsertLinkModal';
import { plainRichDocumentBridge } from './plain-rich-document-bridge';
import './composer.css';

export type CommentRichTextComposerHandle = {
  flushMarkdown: () => Promise<string>;
};

type Props = {
  initialMarkdown: string;
  onMarkdownChange: (markdown: string) => void;
};

const CommentRichTextComposer = forwardRef<CommentRichTextComposerHandle, Props>(
  function CommentRichTextComposer({ initialMarkdown, onMarkdownChange }, ref) {
    const editorRef = useRef<RichDocumentEditorHandle>(null);
    const [linkOpen, setLinkOpen] = useState(false);

    useImperativeHandle(ref, () => ({
      flushMarkdown: async () =>
        (await editorRef.current?.flushMarkdownForTab()) ?? initialMarkdown,
    }), [initialMarkdown]);

    return (
      <div className="activity-rich-composer activity-rich-composer-comment">
        <CommentFormatToolbar
          editorRef={editorRef}
          variant="comment"
          onInsertLink={() => setLinkOpen(true)}
        />
        <div className="activity-rich-composer-editor">
          <RichDocumentEditor
            ref={editorRef}
            bridge={plainRichDocumentBridge}
            initialMarkdown={initialMarkdown}
            onMarkdownChange={onMarkdownChange}
            editorHeight="auto"
          />
        </div>
        <CommentInsertLinkModal
          open={linkOpen}
          onClose={() => setLinkOpen(false)}
          onInsert={(text, url) => {
            editorRef.current?.exec('addLink', { linkText: text, linkUrl: url });
          }}
        />
      </div>
    );
  },
);

export default CommentRichTextComposer;
