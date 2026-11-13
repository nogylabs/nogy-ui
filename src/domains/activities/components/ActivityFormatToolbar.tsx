import type { ElementType } from 'react';
import {
  AlignLeft,
  Bold,
  Code,
  Heading1,
  Heading2,
  Heading3,
  GitGraph,
  Image,
  Italic,
  Link,
  List,
  ListOrdered,
  Minus,
  Quote,
  Strikethrough,
  Table,
} from 'lucide-react';
import type { RichDocumentEditorHandle } from '../../../shared/rich-document/editor/RichDocumentEditorHandle';

type Props = {
  editorRef: React.RefObject<RichDocumentEditorHandle | null>;
  onInsertTable?: () => void;
  onInsertLink: () => void;
  onInsertImage?: () => void;
  onInsertMermaid?: () => void;
  variant?: 'full' | 'comment';
};

function ToolbarButton({
  icon: Icon,
  label,
  onClick,
}: {
  icon: ElementType;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className="wiki-format-toolbar-btn"
      data-tooltip={label}
      aria-label={label}
      onMouseDown={(e) => {
        e.preventDefault();
        onClick();
      }}
    >
      <Icon size={16} />
    </button>
  );
}

function Separator() {
  return <div className="wiki-format-toolbar-sep" aria-hidden />;
}

export default function ActivityFormatToolbar({
  editorRef,
  onInsertTable,
  onInsertLink,
  onInsertImage,
  onInsertMermaid,
  variant = 'full',
}: Props) {
  const run = (command: string, payload?: Record<string, unknown>) => {
    editorRef.current?.exec(command, payload);
    editorRef.current?.focus();
  };

  return (
    <div className="wiki-format-toolbar" role="toolbar" aria-label={variant === 'comment' ? 'Comment formatting' : 'Description formatting'}>
      {variant === 'full' ? (
        <>
          <ToolbarButton icon={Heading1} label="Heading 1" onClick={() => run('heading', { level: 1 })} />
          <ToolbarButton icon={Heading2} label="Heading 2" onClick={() => run('heading', { level: 2 })} />
          <ToolbarButton icon={Heading3} label="Heading 3" onClick={() => run('heading', { level: 3 })} />
          <button
            type="button"
            className="wiki-format-toolbar-btn wiki-format-toolbar-text"
            data-tooltip="Normal text"
            aria-label="Normal text"
            onMouseDown={(e) => {
              e.preventDefault();
              run('normalText');
            }}
          >
            T
          </button>
          <Separator />
        </>
      ) : null}
      <ToolbarButton icon={Bold} label="Bold" onClick={() => run('bold')} />
      <ToolbarButton icon={Italic} label="Italic" onClick={() => run('italic')} />
      <ToolbarButton icon={Strikethrough} label="Strikethrough" onClick={() => run('strike')} />
      <ToolbarButton icon={Code} label="Inline code" onClick={() => run('code')} />
      <Separator />
      <ToolbarButton icon={List} label="Bullet list" onClick={() => run('bulletList')} />
      <ToolbarButton icon={ListOrdered} label="Numbered list" onClick={() => run('orderedList')} />
      <ToolbarButton icon={Quote} label="Blockquote" onClick={() => run('blockQuote')} />
      <ToolbarButton icon={AlignLeft} label="Code block" onClick={() => run('codeBlock')} />
      {variant === 'full' ? (
        <>
          <Separator />
          <ToolbarButton icon={Minus} label="Horizontal rule" onClick={() => run('hr')} />
          {onInsertTable ? <ToolbarButton icon={Table} label="Insert table" onClick={onInsertTable} /> : null}
        </>
      ) : null}
      <ToolbarButton icon={Link} label="Insert link" onClick={onInsertLink} />
      {variant === 'full' && onInsertImage ? <ToolbarButton icon={Image} label="Insert image" onClick={onInsertImage} /> : null}
      {variant === 'full' && onInsertMermaid ? <ToolbarButton icon={GitGraph} label="Insert Mermaid diagram" onClick={onInsertMermaid} /> : null}
    </div>
  );
}
