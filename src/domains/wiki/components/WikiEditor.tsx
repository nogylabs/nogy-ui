import { forwardRef, useMemo } from 'react';
import RichDocumentEditor from '../../../shared/rich-document/editor/RichDocumentEditor';
import type { RichImageAlign, RichImageCrop } from '../../../shared/rich-document/types';
import { createWikiRichDocumentEditorBridge } from '../utils/wiki-rich-document-editor-bridge';
import type { WikiEditorHandle } from './wiki-block-editor-types';
import '../styles/wiki-editor.css';

export type { WikiEditorHandle } from './wiki-block-editor-types';

type Props = {
  initialMarkdown: string;
  editorHeight?: string;
  onMarkdownChange: (markdown: string) => void;
  onTableCellClick?: (cell: HTMLTableCellElement | null) => void;
  onImageClick?: (img: HTMLImageElement | null) => void;
  onEditorInput?: () => void;
  initialCaretPoint?: { x: number; y: number };
  onMacroConfigure?: (macroType: string) => void;
};

const WikiEditor = forwardRef<WikiEditorHandle, Props>(function WikiEditor(
  { onMacroConfigure: _onMacroConfigure, editorHeight, ...props },
  ref,
) {
  const bridge = useMemo(() => createWikiRichDocumentEditorBridge(), []);

  return (
    <RichDocumentEditor
      ref={(handle) => {
        if (!ref) return;
        if (typeof ref === 'function') {
          ref(
            handle
              ? {
                  ...handle,
                  insertWikiImage: handle.insertRichImage,
                  insertWikiMermaid: handle.insertMermaid,
                }
              : null,
          );
        } else {
          ref.current = handle
            ? {
                ...handle,
                insertWikiImage: handle.insertRichImage,
                insertWikiMermaid: handle.insertMermaid,
              }
            : null;
        }
      }}
      bridge={bridge}
      editorHeight={editorHeight}
      {...props}
    />
  );
});

export type { RichImageAlign as WikiImageAlign, RichImageCrop as WikiImageCrop };

export default WikiEditor;
