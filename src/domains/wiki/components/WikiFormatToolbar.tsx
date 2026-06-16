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
import type { SlashCommandOption } from '../../../shared/rich-document/slash/slash-command-types';
import type { WikiEditorHandle } from './WikiEditor';
import WikiInsertMoreMenu from './WikiInsertMoreMenu';

type Props = {
  editorRef: React.RefObject<WikiEditorHandle | null>;
  onInsertTable: () => void;
  onInsertLink: () => void;
  onInsertImage: () => void;
  onInsertMermaid: () => void;
  onPickInsertCommand: (command: SlashCommandOption) => void;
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

function TextToolbarButton({ text, label, onClick }: { text: string; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      className="wiki-format-toolbar-btn wiki-format-toolbar-text"
      data-tooltip={label}
      aria-label={label}
      onMouseDown={(e) => {
        e.preventDefault();
        onClick();
      }}
    >
      {text}
    </button>
  );
}

function Separator() {
  return <div className="wiki-format-toolbar-sep" aria-hidden />;
}

export default function WikiFormatToolbar({
  editorRef,
  onInsertTable,
  onInsertLink,
  onInsertImage,
  onInsertMermaid,
  onPickInsertCommand,
}: Props) {
  const run = (command: string, payload?: Record<string, unknown>) => {
    editorRef.current?.exec(command, payload);
    editorRef.current?.focus();
  };

  return (
    <div className="wiki-format-toolbar" role="toolbar" aria-label="Formatting">
      <ToolbarButton icon={Heading1} label="Heading 1" onClick={() => run('heading', { level: 1 })} />
      <ToolbarButton icon={Heading2} label="Heading 2" onClick={() => run('heading', { level: 2 })} />
      <ToolbarButton icon={Heading3} label="Heading 3" onClick={() => run('heading', { level: 3 })} />
      <TextToolbarButton text="T" label="Normal text" onClick={() => run('normalText')} />
      <Separator />
      <ToolbarButton icon={Bold} label="Bold (Ctrl+B)" onClick={() => run('bold')} />
      <ToolbarButton icon={Italic} label="Italic (Ctrl+I)" onClick={() => run('italic')} />
      <ToolbarButton icon={Strikethrough} label="Strikethrough" onClick={() => run('strike')} />
      <ToolbarButton icon={Code} label="Inline code" onClick={() => run('code')} />
      <Separator />
      <ToolbarButton icon={List} label="Bullet list" onClick={() => run('bulletList')} />
      <ToolbarButton icon={ListOrdered} label="Numbered list" onClick={() => run('orderedList')} />
      <ToolbarButton icon={Quote} label="Blockquote" onClick={() => run('blockQuote')} />
      <ToolbarButton icon={AlignLeft} label="Code block" onClick={() => run('codeBlock')} />
      <Separator />
      <ToolbarButton icon={Minus} label="Horizontal rule" onClick={() => run('hr')} />
      <ToolbarButton icon={Table} label="Insert table" onClick={onInsertTable} />
      <ToolbarButton icon={Link} label="Insert link" onClick={onInsertLink} />
      <ToolbarButton icon={Image} label="Insert image" onClick={onInsertImage} />
      <ToolbarButton icon={GitGraph} label="Insert Mermaid diagram" onClick={onInsertMermaid} />
      <WikiInsertMoreMenu
        onBeforeOpen={() => {
          editorRef.current?.saveMentionInsertSelection();
        }}
        onPickCommand={onPickInsertCommand}
      />
    </div>
  );
}
