import { lazy, Suspense, useMemo, useRef } from 'react';
import type { Editor as ToastEditor } from '@toast-ui/react-editor';
import {
  createMentionToastMarkdownRenderer,
  createMentionToastWidgetRules,
} from '../../../shared/rich-document/mentions/mention-toast-widgets';
import './confirmation-body-editor.css';

const ToastEditorLazy = lazy(() =>
  import('./toast-ui-editor-entry').then((mod) => ({ default: mod.Editor }))
);

type Props = {
  value: string;
  onChange: (markdown: string) => void;
};

/**
 * Same Toast editor as activity descriptions, with bold, italic, and link only.
 * Always mounts shared mention widgetRules so Toast's module-global setWidgetRules
 * is not cleared while rich-document editors are open (NG-788-P2B isolation).
 */
export default function ConfirmationBodyEditor({ value, onChange }: Props) {
  const editorRef = useRef<ToastEditor>(null);
  const widgetRules = useMemo(() => createMentionToastWidgetRules(), []);
  const customMarkdownRenderer = useMemo(() => createMentionToastMarkdownRenderer(), []);

  return (
    <div className="ng-confirmation-editor">
      <Suspense fallback={<p style={{ color: '#667085' }}>Loading editor…</p>}>
        <ToastEditorLazy
          ref={editorRef}
          initialValue={value}
          initialEditType="wysiwyg"
          height="180px"
          usageStatistics={false}
          hideModeSwitch
          toolbarItems={[['bold', 'italic', 'link']]}
          widgetRules={widgetRules}
          customMarkdownRenderer={customMarkdownRenderer}
          onChange={() => {
            const markdown = editorRef.current?.getInstance()?.getMarkdown() ?? '';
            if (markdown.replace(/\s+$/, '') === value.replace(/\s+$/, '')) return;
            onChange(markdown);
          }}
        />
      </Suspense>
    </div>
  );
}
