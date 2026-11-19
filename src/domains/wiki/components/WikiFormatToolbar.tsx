import type { ElementType } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Code,
  CodeXml,
  GitGraph,
  Heading1,
  Heading2,
  Heading3,
  Heading4,
  Image,
  Italic,
  Link,
  List,
  ListOrdered,
  Minus,
  Strikethrough,
  Table,
  Underline,
} from 'lucide-react';
import type { SlashCommandOption } from '../../../shared/rich-document/slash/slash-command-types';
import type { WikiBlockEditorHandle } from './wiki-block-editor-types';
import WikiInsertMoreMenu from './WikiInsertMoreMenu';

type Props = {
  editorRef: React.RefObject<WikiBlockEditorHandle | null>;
  onInsertSeparator: () => void;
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
  onInsertSeparator,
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
      <ToolbarButton icon={Heading4} label="Heading 4" onClick={() => run('heading', { level: 4 })} />
      <TextToolbarButton text="T" label="Normal text" onClick={() => run('normalText')} />
      <Separator />
      <ToolbarButton icon={Bold} label="Bold (Ctrl+B)" onClick={() => run('bold')} />
      <ToolbarButton icon={Italic} label="Italic (Ctrl+I)" onClick={() => run('italic')} />
      <ToolbarButton icon={Underline} label="Underline" onClick={() => run('underline')} />
      <ToolbarButton icon={Strikethrough} label="Strikethrough" onClick={() => run('strike')} />
      <Separator />
      <ToolbarButton icon={AlignLeft} label="Align start" onClick={() => run('align', { align: 'start' })} />
      <ToolbarButton icon={AlignCenter} label="Align center" onClick={() => run('align', { align: 'center' })} />
      <ToolbarButton icon={AlignRight} label="Align end" onClick={() => run('align', { align: 'end' })} />
      <Separator />
      <ToolbarButton icon={List} label="Bullet list" onClick={() => run('bulletList')} />
      <ToolbarButton icon={ListOrdered} label="Numbered list" onClick={() => run('orderedList')} />
      <ToolbarButton icon={Code} label="Inline code" onClick={() => run('code')} />
      <ToolbarButton
        icon={CodeXml}
        label="Code block"
        onClick={() => {
          editorRef.current?.insertCodeBlock();
        }}
      />
      <Separator />
      <ToolbarButton
        icon={Minus}
        label="Horizontal rule"
        onClick={() => {
          onInsertSeparator();
          editorRef.current?.focus();
        }}
      />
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
