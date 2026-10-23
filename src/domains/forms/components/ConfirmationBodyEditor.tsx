import { useRef } from 'react';
import { Editor } from '@toast-ui/react-editor';
import '@toast-ui/editor/dist/toastui-editor.css';
import './confirmation-body-editor.css';

type Props = {
  value: string;
  onChange: (markdown: string) => void;
};

/** Same Toast editor as activity descriptions, with bold, italic, and link only. */
export default function ConfirmationBodyEditor({ value, onChange }: Props) {
  const editorRef = useRef<Editor>(null);

  return (
    <div className="ng-confirmation-editor">
      <Editor
        ref={editorRef}
        initialValue={value}
        initialEditType="wysiwyg"
        height="180px"
        usageStatistics={false}
        hideModeSwitch
        toolbarItems={[['bold', 'italic', 'link']]}
        onChange={() => {
          const markdown = editorRef.current?.getInstance()?.getMarkdown() ?? '';
          if (markdown.replace(/\s+$/, '') === value.replace(/\s+$/, '')) return;
          onChange(markdown);
        }}
      />
    </div>
  );
}
