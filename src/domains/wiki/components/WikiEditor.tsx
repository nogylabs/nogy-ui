import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';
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
  setMarkdown: (markdown: string) => void;
  insertAtCursor: (text: string) => void;
  exec: (command: string, payload?: Record<string, unknown>) => void;
  focus: () => void;
};

type Props = {
  initialMarkdown: string;
  onMarkdownChange: (markdown: string) => void;
  onTableCellClick?: (cell: HTMLTableCellElement | null) => void;
};

/**
 * WYSIWYG edit surface only (NG-512). Markdown tab uses plain textarea in WikiPageEditor (NG-514).
 */
const WikiEditor = forwardRef<WikiEditorHandle, Props>(function WikiEditor(
  { initialMarkdown, onMarkdownChange, onTableCellClick },
  ref
) {
  const editorRef = useRef<Editor>(null);
  const rootRef = useRef<HTMLDivElement>(null);

  const getInstance = () => editorRef.current?.getInstance();

  useImperativeHandle(ref, () => ({
    getMarkdown: () => getInstance()?.getMarkdown() ?? '',
    setMarkdown: (markdown: string) => {
      const inst = getInstance();
      if (!inst) return;
      inst.setMarkdown(markdown);
      onMarkdownChange(inst.getMarkdown());
    },
    insertAtCursor: (text: string) => {
      const inst = getInstance();
      if (!inst) return;
      inst.insertText(text);
      onMarkdownChange(inst.getMarkdown());
    },
    exec: (command: string, payload?: Record<string, unknown>) => {
      const inst = getInstance();
      if (!inst) return;
      inst.exec(command, payload);
      onMarkdownChange(inst.getMarkdown());
    },
    focus: () => {
      getInstance()?.focus();
    },
  }));

  useEffect(() => {
    const root = rootRef.current;
    if (!root || !onTableCellClick) return;

    const onClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      const cell = target.closest('td, th');
      if (cell && root.contains(cell)) {
        onTableCellClick(cell as HTMLTableCellElement);
        return;
      }
      if (!target.closest('.wiki-table-context-bar')) {
        onTableCellClick(null);
      }
    };

    root.addEventListener('click', onClick);
    return () => root.removeEventListener('click', onClick);
  }, [onTableCellClick]);

  return (
    <div ref={rootRef} className="wiki-editor-root wiki-editor-embedded">
      <Editor
        ref={editorRef}
        initialValue={initialMarkdown}
        initialEditType="wysiwyg"
        previewStyle="tab"
        height="100%"
        usageStatistics={false}
        hideModeSwitch
        toolbarItems={[]}
        customHTMLSanitizer={sanitizePastedHtml}
        onChange={() => {
          const md = getInstance()?.getMarkdown() ?? '';
          onMarkdownChange(md);
        }}
      />
    </div>
  );
});

export default WikiEditor;
