import { forwardRef, useImperativeHandle, useRef } from 'react';
import { Editor } from '@toast-ui/react-editor';
import '@toast-ui/editor/dist/toastui-editor.css';
import '../styles/wiki-editor.css';

/** Strip dangerous HTML on paste — only getMarkdown() is persisted (NG-512). */
function sanitizePastedHtml(html: string): string {
  return html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, '')
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
}

export type WikiEditorHandle = {
  getMarkdown: () => string;
};

type Props = {
  initialMarkdown: string;
  onMarkdownChange: (markdown: string) => void;
};

/**
 * Edit path only — never mounted in View mode (NG-512).
 */
const WikiEditor = forwardRef<WikiEditorHandle, Props>(function WikiEditor(
  { initialMarkdown, onMarkdownChange },
  ref
) {
  const editorRef = useRef<Editor>(null);

  useImperativeHandle(ref, () => ({
    getMarkdown: () => editorRef.current?.getInstance().getMarkdown() ?? '',
  }));

  return (
    <div className="wiki-editor-root">
      <Editor
        ref={editorRef}
        initialValue={initialMarkdown}
        initialEditType="wysiwyg"
        previewStyle="tab"
        height="100%"
        usageStatistics={false}
        hideModeSwitch={false}
        customHTMLSanitizer={sanitizePastedHtml}
        onChange={() => {
          const md = editorRef.current?.getInstance().getMarkdown() ?? '';
          onMarkdownChange(md);
        }}
        toolbarItems={[
          ['heading', 'bold', 'italic', 'strike'],
          ['hr', 'quote'],
          ['ul', 'ol'],
          ['table', 'link', 'code', 'codeblock'],
        ]}
      />
    </div>
  );
});

export default WikiEditor;
