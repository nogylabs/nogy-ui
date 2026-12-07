import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef } from 'react';
import { Editor } from '@toast-ui/react-editor';
import '@toast-ui/editor/dist/toastui-editor.css';
import { richImageNodeFromElement } from '../image/rich-image-node';
import { snapImageWidth } from '../image/rich-image-layout';
import { validateMermaidSourceSize } from '../mermaid/mermaid-validation';
import type { RichImageAlign, RichImageCrop, RichImageNode } from '../types';
import type { RichDocumentEditorImageBridge } from './rich-document-editor-bridge';
import type { RichDocumentEditorHandle } from './RichDocumentEditorHandle';
import { ensureTrailingParagraphAfterBlockQuote } from './rich-document-blockquote-trailing-paragraph';
import { insertMentionInlineAtSelection, isCorruptedEditorMarkdown, stripSlashCommandBeforeSelection } from '../slash/insert-mention-at-selection';
import {
  markdownSelectionStartOffset,
  type RichDocumentEditorSelection,
  type ToastEditorSelectionBridge,
} from './editor-selection-offset';
import { mergeActivityMentionTokensInMarkdown } from '../mentions/mention-markdown-merge';
import {
  canonicalizeActivityMentionsInMarkdown,
  prepareMentionsForEditorDisplay,
  sanitizeActivityMentionsForLoad,
} from '../mentions/mention-sanitize-load';
import { parseActivityMentionBlocks } from '../mentions/mention-markdown';
import {
  bumpMentionWidgetLookupGeneration,
  createMentionToastMarkdownRenderer,
  createMentionToastWidgetRules,
} from '../mentions/mention-toast-widgets';
import { getSlashCommandContextFromToastEditor } from '../slash/toast-editor-slash-context';
import { getMentionTriggerContextFromToastEditor } from '../slash/toast-editor-mention-context';
import type {
  RichDocumentMentionTriggerContext,
  RichDocumentSlashCommandContext,
  RichDocumentSlashCommandSplit,
} from './RichDocumentEditorHandle';
import { splitMarkdownAtOffset } from './block-insert-split';
import { isToastTabChromeMarkdown, stripToastTabChromeMarkdown } from './toast-tab-chrome';
import { sanitizePastedHtmlDetailed } from './paste-sanitize';

export type { RichDocumentEditorHandle };

function sanitizePastedHtml(html: string): string {
  const result = sanitizePastedHtmlDetailed(html);
  if (result.removedSomething && typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('nogira:wiki-paste-sanitized'));
  }
  return result.html;
}

type ToastEditorInstance = ToastEditorSelectionBridge & {
  exec: (name: string, payload?: Record<string, unknown>) => void;
  getMarkdown: () => string;
  setMarkdown: (markdown: string, cursorToEnd?: boolean) => void;
  getSelection: () => RichDocumentEditorSelection;
  moveCursorToEnd: (focus?: boolean) => void;
  focus: () => void;
  isWysiwygMode?: () => boolean;
  convertor?: { toMarkdownText: (wwNode: unknown) => string };
  wwEditor?: { view: import('prosemirror-view').EditorView };
};

/** Toast WYSIWYG has no `paragraph` command — `heading` without level resets to `<p>` (NGB-052-B). */
function setNormalParagraph(inst: ToastEditorInstance) {
  inst.exec('heading', {});
}

/** Toast has no underline / paragraph-align commands — use contenteditable exec (NG-722-P18). */
function runWysiwygDocumentCommand(inst: ToastEditorInstance, command: string): boolean {
  const dom = inst.wwEditor?.view?.dom;
  if (!dom || !(dom instanceof HTMLElement)) return false;
  dom.focus();
  try {
    return document.execCommand(command, false);
  } catch {
    return false;
  }
}

type Props = {
  bridge: RichDocumentEditorImageBridge;
  initialMarkdown: string;
  onMarkdownChange: (markdown: string) => void;
  onTableCellClick?: (cell: HTMLTableCellElement | null) => void;
  onImageClick?: (img: HTMLImageElement | null) => void;
  /** Toast WYSIWYG input — slash menu sync (NG-721 P8-A). */
  onEditorInput?: () => void;
  /** Toast editor height — use `auto` for inline fields (NG-610). */
  editorHeight?: string;
  /** Viewport point of the click that activated the editor; caret lands there instead of at the end. */
  initialCaretPoint?: { x: number; y: number };
};

const RichDocumentEditor = forwardRef<RichDocumentEditorHandle, Props>(function RichDocumentEditor(
  {
    bridge,
    initialMarkdown,
    onMarkdownChange,
    onTableCellClick,
    onImageClick,
    onEditorInput,
    editorHeight = '100%',
    initialCaretPoint,
  },
  ref,
) {
  const editorRef = useRef<Editor>(null);
  const initialCaretPointRef = useRef(initialCaretPoint);
  const rootRef = useRef<HTMLDivElement>(null);
  const programmaticSyncRef = useRef(false);
  const sanitizedInitial = sanitizeActivityMentionsForLoad(initialMarkdown);
  const lastCanonicalMdRef = useRef(sanitizedInitial);
  /** Canonical markdown with stable activity tokens (NGB-054 A7.2). */
  const mentionTrustedRef = useRef(sanitizedInitial);
  /** Saved before activity modal — Toast loses caret on blur (NGB-054 §2). */
  const pendingMentionSelectionRef = useRef<RichDocumentEditorSelection>(null);

  const mergeMentions = (toastMd: string): string => {
    const merged = mergeActivityMentionTokensInMarkdown(toastMd, mentionTrustedRef.current);
    if (parseActivityMentionBlocks(merged).some((m) => m.activityId)) {
      mentionTrustedRef.current = merged;
    }
    return merged;
  };

  const getInstance = () => editorRef.current?.getInstance();

  const toDisplayMarkdown = useCallback(
    (canonical: string) => {
      const prepared = bridge.prepareEditorMarkdown?.(canonical) ?? canonical;
      return prepareMentionsForEditorDisplay(prepared);
    },
    [bridge],
  );

  const toastMarkdownToCanonical = useCallback(
    (toastMd: string) => bridge.mergeEditorMacroStateIntoMarkdown?.(rootRef.current, toastMd) ?? toastMd,
    [bridge],
  );

  const setEditorCanonicalMarkdown = useCallback(
    (inst: ToastEditorInstance, canonical: string) => {
      inst.setMarkdown(toDisplayMarkdown(canonical));
    },
    [toDisplayMarkdown],
  );

  const endProgrammaticSync = () => {
    requestAnimationFrame(() => {
      programmaticSyncRef.current = false;
    });
  };

  const runProgrammaticSync = (fn: () => void) => {
    programmaticSyncRef.current = true;
    try {
      fn();
    } finally {
      endProgrammaticSync();
    }
  };

  const readToastMarkdown = useCallback((): string => {
    return stripToastTabChromeMarkdown(getInstance()?.getMarkdown() ?? '');
  }, []);

  const getEditorDisplayMarkdown = useCallback((): string => {
    const toastRaw = readToastMarkdown();
    return bridge.mergeEditorImageStateIntoMarkdown(rootRef.current, toastRaw);
  }, [bridge, readToastMarkdown]);

  const displayMarkdownToCanonical = useCallback(
    (displayMd: string): string => {
      const restored = toastMarkdownToCanonical(displayMd);
      return canonicalizeActivityMentionsInMarkdown(mergeMentions(restored));
    },
    [mergeMentions, toastMarkdownToCanonical],
  );

  const bootstrapEditorContent = useCallback(
    async (canonicalMarkdown: string) => {
      await bridge.hydrateEditorImages(rootRef.current);
      await bridge.hydrateEditorMacros?.(rootRef.current, canonicalMarkdown);
      bridge.applyLayoutFromMarkdownToDom(rootRef.current, canonicalMarkdown);
      // Mentions render via Toast widgetRules (NG-788-P2B); no unmanaged React hydrate.
    },
    [bridge],
  );

  const mentionWidgetRules = useRef(createMentionToastWidgetRules()).current;
  const mentionMarkdownRenderer = useRef(createMentionToastMarkdownRenderer()).current;

  useEffect(() => {
    return () => {
      bumpMentionWidgetLookupGeneration();
    };
  }, []);

  const scheduleHydrateAndLayout = (canonicalMarkdown: string) => {
    requestAnimationFrame(() => {
      void bootstrapEditorContent(canonicalMarkdown);
    });
  };

  const buildCanonicalMarkdown = (preferredMd?: string): string => {
    const seed = preferredMd ?? readToastMarkdown();
    if (isCorruptedEditorMarkdown(seed)) {
      return bridge.mergeEditorImageStateIntoMarkdown(rootRef.current, mentionTrustedRef.current);
    }
    const merged = mergeMentions(toastMarkdownToCanonical(seed));
    const withLayout = mentionTrustedRef.current || merged;
    bridge.applyLayoutFromMarkdownToDom(rootRef.current, withLayout);
    return bridge.mergeEditorImageStateIntoMarkdown(
      rootRef.current,
      canonicalizeActivityMentionsInMarkdown(merged),
    );
  };

  const publishCanonical = (md: string) => {
    const merged = mergeMentions(toastMarkdownToCanonical(md));
    const canonical = bridge.mergeEditorImageStateIntoMarkdown(
      rootRef.current,
      canonicalizeActivityMentionsInMarkdown(merged),
    );
    lastCanonicalMdRef.current = canonical;
    mentionTrustedRef.current = canonical;
    onMarkdownChange(canonical);
  };

  const publishTrustedMarkdown = (md: string) => {
    const canonical = canonicalizeActivityMentionsInMarkdown(md);
    mentionTrustedRef.current = canonical;
    lastCanonicalMdRef.current = canonical;
    onMarkdownChange(canonical);
  };

  const syncMarkdownToParent = (md: string) => {
    publishCanonical(md);
    return lastCanonicalMdRef.current;
  };

  const exportMarkdown = () => buildCanonicalMarkdown();

  const applyImagePatch = useCallback(
    (
      img: HTMLImageElement,
      node: RichImageNode,
      patch: { width?: number; align?: RichImageAlign; crop?: RichImageCrop | null },
    ) => {
      runProgrammaticSync(() => {
        const inst = getInstance();
        if (!inst) return;

        if (patch.width != null) {
          const w = snapImageWidth(patch.width);
          img.setAttribute('width', String(w));
          img.style.width = `${w}px`;
        }
        if (patch.align) {
          bridge.setImageAlignOnElement(img, patch.align);
        }
        if (patch.crop !== undefined) {
          bridge.setImageCropOnElement(img, patch.crop);
        }

        const rawMd = readToastMarkdown();
        let md = bridge.patchMarkdownImageByPersistSrc(rawMd, node.persistSrc, patch, {
          alt: node.alt ?? (img.getAttribute('alt') || undefined),
          attachmentId: node.attachmentId,
        });
        md = bridge.mergeEditorImageStateIntoMarkdown(rootRef.current, md);
        lastCanonicalMdRef.current = md;
        mentionTrustedRef.current = md;
        setEditorCanonicalMarkdown(inst, md);
        publishTrustedMarkdown(md);
        void bootstrapEditorContent(md);
      });
    },
    [bridge, bootstrapEditorContent, readToastMarkdown, setEditorCanonicalMarkdown],
  );

  useImperativeHandle(
    ref,
    () => ({
      getMarkdown: () => readToastMarkdown(),
      getMarkdownForSave: () => exportMarkdown(),
      flushMarkdownForTab: async () => {
        programmaticSyncRef.current = true;
        try {
          await bootstrapEditorContent(lastCanonicalMdRef.current);
          const raw = readToastMarkdown();
          if (isCorruptedEditorMarkdown(raw)) {
            const trusted = bridge.mergeEditorImageStateIntoMarkdown(
              rootRef.current,
              mentionTrustedRef.current,
            );
            mentionTrustedRef.current = trusted;
            lastCanonicalMdRef.current = trusted;
            onMarkdownChange(trusted);
            return trusted;
          }
          const merged = mergeMentions(toastMarkdownToCanonical(raw));
          const md = bridge.mergeEditorImageStateIntoMarkdown(
            rootRef.current,
            canonicalizeActivityMentionsInMarkdown(merged),
          );
          mentionTrustedRef.current = md;
          lastCanonicalMdRef.current = md;
          onMarkdownChange(md);
          return md;
        } finally {
          endProgrammaticSync();
        }
      },
      setMarkdown: (markdown: string) => {
        runProgrammaticSync(() => {
          const inst = getInstance();
          if (!inst) return;
          lastCanonicalMdRef.current = markdown;
          mentionTrustedRef.current = markdown;
          setEditorCanonicalMarkdown(inst, markdown);
          publishTrustedMarkdown(markdown);
          scheduleHydrateAndLayout(markdown);
        });
      },
      insertAtCursor: (text: string) => {
        const inst = getInstance();
        if (!inst) return;
        inst.insertText(text);
        syncMarkdownToParent(readToastMarkdown());
      },
      insertMermaid: (source: string) => {
        const trimmed = source.trim();
        if (!trimmed) return;
        const sizeCheck = validateMermaidSourceSize(trimmed);
        if (!sizeCheck.ok) return;

        runProgrammaticSync(() => {
          const inst = getInstance();
          if (!inst) return;
          inst.focus();
          const toastMd = getEditorDisplayMarkdown();
          const current = isCorruptedEditorMarkdown(toastMd)
            ? mentionTrustedRef.current
            : toastMd;
          const selection = inst.getSelection() as
            | [number, number]
            | [[number, number], [number, number]]
            | null;
          const displayMd = bridge.insertMermaidFenceInMarkdown(
            current,
            trimmed,
            selection,
            inst,
          );
          const md = displayMarkdownToCanonical(displayMd);
          lastCanonicalMdRef.current = md;
          mentionTrustedRef.current = md;
          setEditorCanonicalMarkdown(inst, md);
          publishTrustedMarkdown(md);
          void bootstrapEditorContent(md);
        });
      },
      insertMentionMarkdown: (markdownBlock: string) => {
        const block = markdownBlock.trim();
        if (!block) return;
        runProgrammaticSync(() => {
          const inst = getInstance();
          if (!inst) return;
          const toastMd = getEditorDisplayMarkdown();
          const canonicalBase = displayMarkdownToCanonical(toastMd);
          const base = isCorruptedEditorMarkdown(toastMd)
            ? mentionTrustedRef.current
            : canonicalBase;
          const selection =
            pendingMentionSelectionRef.current ??
            (inst.getSelection() as RichDocumentEditorSelection);
          pendingMentionSelectionRef.current = null;
          const displayMd = insertMentionInlineAtSelection(base, selection, block, inst);
          const md = displayMarkdownToCanonical(displayMd);
          mentionTrustedRef.current = md;
          lastCanonicalMdRef.current = md;
          setEditorCanonicalMarkdown(inst, md);
          publishTrustedMarkdown(md);
          scheduleHydrateAndLayout(md);
        });
      },
      saveMentionInsertSelection: () => {
        const inst = getInstance();
        if (!inst) return;
        const hasEditorFocus =
          inst.wwEditor?.view?.hasFocus?.() ||
          Boolean(rootRef.current?.contains(document.activeElement));
        if (!hasEditorFocus && pendingMentionSelectionRef.current) {
          return;
        }
        pendingMentionSelectionRef.current = inst.getSelection() as RichDocumentEditorSelection;
      },
      insertRichImage: ({ imageUrl, alt, width = 700, align = 'center' }) => {
        runProgrammaticSync(() => {
          const inst = getInstance();
          if (!inst) return;
          const w = snapImageWidth(width);
          const insertedId = bridge.parseAttachmentIdFromSrc(imageUrl);
          inst.focus();

          if (!insertedId) {
            if (!bridge.isAllowedExternalImageSrc(imageUrl)) return;
            const persistSrc = imageUrl.trim();
            inst.exec('addImage', { imageUrl: persistSrc, altText: alt });
            let md = bridge.replaceMarkdownImageLinkWithFigureBlock(
              readToastMarkdown(),
              persistSrc,
              alt,
              w,
              align,
            );
            md = bridge.promoteBareAllowedImgToFigureBlocks(md);
            if (!md.includes(persistSrc)) {
              md = `${md.trimEnd()}${bridge.buildExternalImageMarkup(persistSrc, alt, w, align)}`;
            }
            md = bridge.promoteBareAllowedImgToFigureBlocks(md);
            lastCanonicalMdRef.current = md;
            mentionTrustedRef.current = md;
            setEditorCanonicalMarkdown(inst, md);
            publishTrustedMarkdown(md);
            void bootstrapEditorContent(md);
            return;
          }

          const persistSrc = bridge.toStoredImageSrc(imageUrl);
          const editorUrl = bridge.toEditorImageUrl(imageUrl);
          inst.exec('addImage', { imageUrl: editorUrl, altText: alt });
          const currentMd = readToastMarkdown();
          let md = bridge.patchMarkdownImageByAttachmentId(
            currentMd,
            insertedId,
            { width: w, align },
            { persistSrc, alt },
          );
          if (md === currentMd) {
            md = bridge.replaceMarkdownImageLinkWithFigureBlock(
              currentMd,
              editorUrl,
              alt,
              w,
              align,
            );
          }
          lastCanonicalMdRef.current = md;
          mentionTrustedRef.current = md;
          setEditorCanonicalMarkdown(inst, md);
          publishTrustedMarkdown(md);
          void bootstrapEditorContent(md);
        });
      },
      exec: (command: string, payload?: Record<string, unknown>) => {
        const inst = getInstance() as ToastEditorInstance | undefined;
        if (!inst) return;
        inst.focus();
        if (command === 'paragraph' || command === 'normalText') {
          setNormalParagraph(inst);
        } else if (command === 'blockQuote') {
          inst.exec('blockQuote', payload);
          ensureTrailingParagraphAfterBlockQuote(inst, () => {
            syncMarkdownToParent(readToastMarkdown());
          });
          return;
        } else if (command === 'underline') {
          if (runWysiwygDocumentCommand(inst, 'underline')) {
            syncMarkdownToParent(readToastMarkdown());
          }
          return;
        } else if (command === 'align') {
          const align = payload?.align as string | undefined;
          const execName =
            align === 'center'
              ? 'justifyCenter'
              : align === 'end' || align === 'right'
                ? 'justifyRight'
                : 'justifyLeft';
          if (runWysiwygDocumentCommand(inst, execName)) {
            syncMarkdownToParent(readToastMarkdown());
          }
          return;
        } else {
          inst.exec(command, payload);
        }
        syncMarkdownToParent(readToastMarkdown());
      },
      focus: () => {
        getInstance()?.focus();
      },
      patchImageByAttachmentId: (attachmentId, patch, hints = {}) => {
        const persistSrc =
          hints.persistSrc || bridge.defaultPersistSrcForAttachment(attachmentId);
        const live = bridge.resolveLiveEditorImage(rootRef.current, attachmentId);
        if (live) {
          getInstance()?.focus();
          const node = richImageNodeFromElement(live);
          if (node) {
            applyImagePatch(live, node, patch);
            return;
          }
        }
        runProgrammaticSync(() => {
          const inst = getInstance();
          if (!inst) return;
          const rawMd = readToastMarkdown();
          const patched = bridge.patchMarkdownImageByPersistSrc(rawMd, persistSrc, patch, {
            alt: hints.alt,
            attachmentId,
          });
          const md = bridge.mergeEditorImageStateIntoMarkdown(rootRef.current, patched);
          lastCanonicalMdRef.current = md;
          mentionTrustedRef.current = md;
          setEditorCanonicalMarkdown(inst, md);
          publishTrustedMarkdown(md);
          void bootstrapEditorContent(md);
        });
      },
      patchImageFromElement: (img, patch) => {
        const node = richImageNodeFromElement(img);
        if (!node?.persistSrc) return;
        const live = node.attachmentId
          ? bridge.resolveLiveEditorImage(rootRef.current, node.attachmentId) ?? img
          : img;
        getInstance()?.focus();
        applyImagePatch(live, node, patch);
      },
      getSlashCommandContext: (): RichDocumentSlashCommandContext | null => {
        const inst = getInstance() as ToastEditorInstance | undefined;
        if (!inst) return null;
        const markdown = getEditorDisplayMarkdown();
        const selection = inst.getSelection() as RichDocumentEditorSelection;
        return getSlashCommandContextFromToastEditor({
          markdown,
          selection,
          editorInstance: inst,
          fallbackEl: rootRef.current,
        });
      },
      getMentionTriggerContext: (): RichDocumentMentionTriggerContext | null => {
        const inst = getInstance() as ToastEditorInstance | undefined;
        if (!inst) return null;
        const markdown = getEditorDisplayMarkdown();
        const selection = inst.getSelection() as RichDocumentEditorSelection;
        return getMentionTriggerContextFromToastEditor({
          markdown,
          selection,
          editorInstance: inst,
          fallbackEl: rootRef.current,
        });
      },
      removeSlashCommandAtCaret: () => {
        runProgrammaticSync(() => {
          const inst = getInstance();
          if (!inst) return;
          const selection = inst.getSelection() as RichDocumentEditorSelection;
          const toastMd = getEditorDisplayMarkdown();
          const { markdown: stripped, removed } = stripSlashCommandBeforeSelection(
            toastMd,
            selection,
            inst,
          );
          if (removed === 0) return;
          const md = displayMarkdownToCanonical(stripped);
          lastCanonicalMdRef.current = md;
          mentionTrustedRef.current = md;
          setEditorCanonicalMarkdown(inst, md);
          publishTrustedMarkdown(md);
          void bootstrapEditorContent(md);
        });
      },
      splitMarkdownAtSlashCommand: (): RichDocumentSlashCommandSplit | null => {
        const inst = getInstance();
        if (!inst) return null;
        const selection =
          pendingMentionSelectionRef.current ??
          (inst.getSelection() as RichDocumentEditorSelection);
        const toastMd = getEditorDisplayMarkdown();
        const start = markdownSelectionStartOffset(toastMd, selection, inst);
        const { markdown: stripped, removed } = stripSlashCommandBeforeSelection(
          toastMd,
          selection,
          inst,
        );
        if (removed === 0) return null;
        const insertAt = start - removed;
        return {
          before: displayMarkdownToCanonical(stripped.slice(0, insertAt)),
          after: displayMarkdownToCanonical(stripped.slice(insertAt)),
        };
      },
      splitMarkdownAtCursor: (): RichDocumentSlashCommandSplit | null => {
        const inst = getInstance();
        if (!inst) return null;
        const selection =
          pendingMentionSelectionRef.current ??
          (inst.getSelection() as RichDocumentEditorSelection);
        const toastMd = getEditorDisplayMarkdown();
        const start = markdownSelectionStartOffset(toastMd, selection, inst);
        return {
          before: displayMarkdownToCanonical(toastMd.slice(0, start)),
          after: displayMarkdownToCanonical(toastMd.slice(start)),
        };
      },
      splitMarkdownForBlockInsert: (): RichDocumentSlashCommandSplit | null => {
        const inst = getInstance();
        if (!inst) return null;
        const selection =
          pendingMentionSelectionRef.current ??
          (inst.getSelection() as RichDocumentEditorSelection);
        pendingMentionSelectionRef.current = null;
        const toastMd = getEditorDisplayMarkdown();
        const offset = markdownSelectionStartOffset(toastMd, selection, inst);
        const split = splitMarkdownAtOffset(toastMd, offset);
        return {
          before: displayMarkdownToCanonical(split.before),
          after: displayMarkdownToCanonical(split.after),
        };
      },
    }),
    [
      bridge,
      applyImagePatch,
      bootstrapEditorContent,
      displayMarkdownToCanonical,
      getEditorDisplayMarkdown,
      readToastMarkdown,
      setEditorCanonicalMarkdown,
    ],
  );

  useEffect(() => {
    const sanitized = sanitizeActivityMentionsForLoad(initialMarkdown);
    lastCanonicalMdRef.current = sanitized;
    mentionTrustedRef.current = sanitized;
  }, [initialMarkdown]);

  useEffect(() => {
    return () => {
      bridge.unmountEditorMacros?.(rootRef.current);
      bridge.revokeEditorImageBlobs(rootRef.current);
    };
  }, [bridge]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || !onTableCellClick) return;

    const onClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (target.tagName === 'IMG' && root.contains(target)) {
        onImageClick?.(target as HTMLImageElement);
        onTableCellClick?.(null);
        return;
      }
      const cell = target.closest('td, th');
      if (cell && root.contains(cell)) {
        onTableCellClick(cell as HTMLTableCellElement);
        onImageClick?.(null);
        return;
      }
      const outside = bridge.clickOutsideSelectors.some((sel) => target.closest(sel));
      if (!outside) {
        onTableCellClick(null);
        onImageClick?.(null);
      }
    };

    root.addEventListener('click', onClick);
    return () => root.removeEventListener('click', onClick);
  }, [bridge, onTableCellClick, onImageClick]);

  /** NG-770 — empty composers can surface Toast Write/Preview tab labels as WW paragraphs. */
  const clearToastTabChromeIfNeeded = () => {
    if (sanitizedInitial.trim()) return;
    const inst = getInstance();
    if (!inst) return;
    const raw = inst.getMarkdown() ?? '';
    const domText = (rootRef.current?.querySelector('.ProseMirror') as HTMLElement | null)?.innerText ?? '';
    if (!isToastTabChromeMarkdown(raw) && !isToastTabChromeMarkdown(domText)) return;
    runProgrammaticSync(() => {
      inst.setMarkdown('');
    });
    syncMarkdownToParent('');
  };

  const onEditorLoad = () => {
    clearToastTabChromeIfNeeded();
    const local = stripToastTabChromeMarkdown(getInstance()?.getMarkdown() ?? '');
    // Prefer newer local WW text if the user typed during Toast boot (NG-769).
    if (!(local && local.length > sanitizedInitial.length)) {
      void bootstrapEditorContent(sanitizedInitial);
    }
    requestAnimationFrame(() => {
      clearToastTabChromeIfNeeded();
      const inst = getInstance();
      try {
        inst?.moveCursorToEnd(true);
      } catch {
        /* Toast may not expose moveCursorToEnd in every build */
      }
      // Not consumed: Toast can fire load twice on mount and the second pass must not reset to end.
      const point = initialCaretPointRef.current;
      if (inst && point) placeCaretAtPoint(inst, point);
    });
  };

  /** Toast lays out over a few frames after load; retry until the point resolves inside the document. */
  const placeCaretAtPoint = (inst: ToastEditorInstance, point: { x: number; y: number }, attempt = 0) => {
    const view = inst.wwEditor?.view;
    const hit = view?.posAtCoords({ left: point.x, top: point.y });    if (!view || !hit) {
      if (attempt < 6) requestAnimationFrame(() => placeCaretAtPoint(inst, point, attempt + 1));
      return;
    }
    try {
      const { state } = view;
      const SelectionType = state.selection.constructor as unknown as {
        near: (pos: ReturnType<typeof state.doc.resolve>) => typeof state.selection;
      };
      view.dispatch(state.tr.setSelection(SelectionType.near(state.doc.resolve(hit.pos))));
      view.focus();
    } catch {
      /* keep end-of-block caret */
    }
  };

  useEffect(() => {
    // NG-769: parent often echoes onMarkdownChange back as initialMarkdown.
    // Re-bootstrapping while focused resets the caret (xxxy → xxx|y).
    const root = rootRef.current;
    const focused = Boolean(root?.contains(document.activeElement));
    const local = stripToastTabChromeMarkdown(getInstance()?.getMarkdown() ?? '');
    if (
      focused &&
      (local === sanitizedInitial ||
        lastCanonicalMdRef.current === sanitizedInitial ||
        mentionTrustedRef.current === sanitizedInitial)
    ) {
      return;
    }
    if (focused && local.length > 0 && sanitizedInitial.length <= local.length) {
      // Prefer newer local edits over a lagging seed.
      if (local.startsWith(sanitizedInitial) || sanitizedInitial.startsWith(local.slice(0, Math.min(local.length, sanitizedInitial.length)))) {
        return;
      }
    }

    programmaticSyncRef.current = true;
    clearToastTabChromeIfNeeded();
    void bootstrapEditorContent(sanitizedInitial).finally(() => {
      endProgrammaticSync();
    });
  }, [initialMarkdown, bootstrapEditorContent, sanitizedInitial]);

  return (
    <div
      ref={rootRef}
      className={`${bridge.rootClassName} ${bridge.embeddedClassName}`}
    >
      <Editor
        ref={editorRef}
        initialValue={toDisplayMarkdown(sanitizedInitial)}
        initialEditType="wysiwyg"
        previewStyle="vertical"
        height={editorHeight}
        usageStatistics={false}
        hideModeSwitch
        toolbarItems={[]}
        customHTMLSanitizer={sanitizePastedHtml}
        widgetRules={[...mentionWidgetRules, ...(bridge.editorWidgetRules ?? [])]}
        customMarkdownRenderer={mentionMarkdownRenderer}
        onLoad={onEditorLoad}
        onChange={() => {
          if (programmaticSyncRef.current) return;
          const inst = getInstance();
          const raw = stripToastTabChromeMarkdown(inst?.getMarkdown() ?? '');
          if (isCorruptedEditorMarkdown(raw)) {
            runProgrammaticSync(() => {
              inst?.setMarkdown(toDisplayMarkdown(mentionTrustedRef.current));
            });
            syncMarkdownToParent(mentionTrustedRef.current);
            return;
          }
          syncMarkdownToParent(raw);
          scheduleHydrateAndLayout(lastCanonicalMdRef.current);
          onEditorInput?.();
        }}
      />
    </div>
  );
});

export default RichDocumentEditor;
