import { forwardRef, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import { autosizeTextarea } from '../../../shared/lib/autosize-textarea';
import type { RichImageAlign, RichImageCrop } from '../../../shared/rich-document/types';
import { splitMarkdownAtOffset } from '../../../shared/rich-document/editor/block-insert-split';
import { parseMentionTriggerBeforeMarkdownOffset } from '../../../shared/rich-document/slash/toast-editor-mention-context';
import type { WikiEditorHandle } from './wiki-block-editor-types';

type Props = {
  initialMarkdown: string;
  onMarkdownChange: (markdown: string) => void;
  onEditorInput?: () => void;
};

function slashMatchBeforeCaret(markdown: string, caret: number) {
  const before = markdown.slice(0, caret);
  const direct = before.match(/\/([a-z][a-z-]*)?$/i);
  const loose = direct ? null : before.match(/\/([a-z][a-z-]*)?\s*$/i);
  return direct ?? loose;
}

function mentionTriggerMatchBeforeCaret(markdown: string, caret: number) {
  const parsed = parseMentionTriggerBeforeMarkdownOffset(markdown, caret);
  if (!parsed) return null;
  const before = markdown.slice(0, caret);
  const match = before.match(/([@#])([^\s@#{}]*)$/);
  if (!match || match.index == null) return null;
  return { index: match.index, end: caret, trigger: parsed.trigger, filter: parsed.filter };
}

function replaceSelection(
  markdown: string,
  start: number,
  end: number,
  replacement: string
) {
  return `${markdown.slice(0, start)}${replacement}${markdown.slice(end)}`;
}

const WikiPlainTextBlock = forwardRef<WikiEditorHandle, Props>(function WikiPlainTextBlock(
  { initialMarkdown, onMarkdownChange, onEditorInput },
  ref
) {
  const [markdown, setMarkdownState] = useState(initialMarkdown);
  const markdownRef = useRef(initialMarkdown);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const pendingCaretRef = useRef<number | null>(null);

  const setMarkdown = (next: string) => {
    markdownRef.current = next;
    setMarkdownState(next);
    onMarkdownChange(next);
  };

  useEffect(() => {
    // NG-769: while focused, ignore parent echoes so typing caret stays stable.
    if (document.activeElement === textareaRef.current) return;
    if (initialMarkdown === markdownRef.current) return;
    markdownRef.current = initialMarkdown;
    setMarkdownState(initialMarkdown);
  }, [initialMarkdown]);

  useLayoutEffect(() => {
    autosizeTextarea(textareaRef.current);
  }, [markdown, initialMarkdown]);

  useEffect(() => {
    textareaRef.current?.focus();
  }, []);

  useImperativeHandle(ref, () => ({
    getMarkdown: () => markdownRef.current,
    getMarkdownForSave: () => markdownRef.current,
    flushMarkdownForTab: async () => markdownRef.current,
    setMarkdown,
    insertAtCursor: (text: string) => {
      const textarea = textareaRef.current;
      const start = textarea?.selectionStart ?? markdownRef.current.length;
      const end = textarea?.selectionEnd ?? start;
      const next = replaceSelection(markdownRef.current, start, end, text);
      setMarkdown(next);
      requestAnimationFrame(() => {
        textarea?.setSelectionRange(start + text.length, start + text.length);
      });
    },
    insertRichImage: () => undefined,
    insertWikiImage: () => undefined,
    insertMermaid: () => undefined,
    insertWikiMermaid: () => undefined,
    insertMentionMarkdown: (markdownBlock: string) => {
      const textarea = textareaRef.current;
      const caret = textarea?.selectionStart ?? markdownRef.current.length;
      const mentionMatch = mentionTriggerMatchBeforeCaret(markdownRef.current, caret);
      const slashMatch = mentionMatch ? null : slashMatchBeforeCaret(markdownRef.current, caret);
      const insertAt = mentionMatch?.index ?? slashMatch?.index ?? caret;
      const next = replaceSelection(
        markdownRef.current,
        insertAt,
        textarea?.selectionEnd ?? caret,
        markdownBlock.trim()
      );
      setMarkdown(next);
    },
    saveMentionInsertSelection: () => {
      pendingCaretRef.current =
        textareaRef.current?.selectionStart ?? markdownRef.current.length;
    },
    exec: () => undefined,
    focus: () => textareaRef.current?.focus(),
    patchImageFromElement: (
      _img: HTMLImageElement,
      _patch: { width?: number; align?: RichImageAlign; crop?: RichImageCrop | null }
    ) => undefined,
    patchImageByAttachmentId: (
      _attachmentId: string,
      _patch: { width?: number; align?: RichImageAlign; crop?: RichImageCrop | null },
      _hints?: { persistSrc?: string; alt?: string }
    ) => undefined,
    getSlashCommandContext: () => {
      const textarea = textareaRef.current;
      if (!textarea) return null;
      const caret = textarea.selectionStart;
      const match = slashMatchBeforeCaret(markdownRef.current, caret);
      if (!match) return null;
      return {
        filter: match[1] ?? '',
        anchorRect: textarea.getBoundingClientRect(),
      };
    },
    getMentionTriggerContext: () => {
      const textarea = textareaRef.current;
      if (!textarea) return null;
      const caret = textarea.selectionStart;
      const match = mentionTriggerMatchBeforeCaret(markdownRef.current, caret);
      if (!match) return null;
      return {
        trigger: match.trigger,
        filter: match.filter,
        anchorRect: textarea.getBoundingClientRect(),
      };
    },
    removeSlashCommandAtCaret: () => {
      const textarea = textareaRef.current;
      const caret = textarea?.selectionStart ?? markdownRef.current.length;
      const match = slashMatchBeforeCaret(markdownRef.current, caret);
      if (match?.index == null) return;
      setMarkdown(replaceSelection(markdownRef.current, match.index, caret, ''));
    },
    splitMarkdownAtSlashCommand: () => {
      const textarea = textareaRef.current;
      const caret = textarea?.selectionStart ?? markdownRef.current.length;
      const match = slashMatchBeforeCaret(markdownRef.current, caret);
      if (!match?.index && match?.index !== 0) return null;
      return {
        before: markdownRef.current.slice(0, match.index),
        after: markdownRef.current.slice(caret),
      };
    },
    splitMarkdownAtCursor: () => {
      const textarea = textareaRef.current;
      const caret =
        pendingCaretRef.current ??
        textarea?.selectionStart ??
        markdownRef.current.length;
      pendingCaretRef.current = null;
      return splitMarkdownAtOffset(markdownRef.current, caret);
    },
    splitMarkdownForBlockInsert: () => {
      const textarea = textareaRef.current;
      const caret =
        pendingCaretRef.current ??
        textarea?.selectionStart ??
        markdownRef.current.length;
      pendingCaretRef.current = null;
      return splitMarkdownAtOffset(markdownRef.current, caret);
    },
  }));

  return (
    <textarea
      ref={textareaRef}
      className="wiki-plain-text-block"
      value={markdown}
      rows={1}
      aria-label="Empty wiki text block"
      onChange={(event) => {
        setMarkdown(event.target.value);
        onEditorInput?.();
      }}
      onInput={onEditorInput}
    />
  );
});

export default WikiPlainTextBlock;
