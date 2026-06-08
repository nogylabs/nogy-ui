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
import { insertMentionInlineAtSelection, isCorruptedEditorMarkdown } from '../slash/insert-mention-at-selection';
import type { RichDocumentEditorSelection } from './editor-selection-offset';
import { mergeActivityMentionTokensInMarkdown } from '../mentions/mention-markdown-merge';
import {
  canonicalizeActivityMentionsInMarkdown,
  sanitizeActivityMentionsForLoad,
} from '../mentions/mention-sanitize-load';
import { parseActivityMentionBlocks } from '../mentions/mention-markdown';

export type { RichDocumentEditorHandle };

function sanitizePastedHtml(html: string): string {
  return html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, '')
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
}

type ToastEditorInstance = {
  exec: (name: string, payload?: Record<string, unknown>) => void;
  getMarkdown: () => string;
  setMarkdown: (markdown: string, cursorToEnd?: boolean) => void;
  moveCursorToEnd: (focus?: boolean) => void;
  focus: () => void;
  isWysiwygMode?: () => boolean;
  wwEditor?: { view: import('prosemirror-view').EditorView };
};

/** Toast WYSIWYG has no `paragraph` command — `heading` without level resets to `<p>` (NGB-052-B). */
function setNormalParagraph(inst: ToastEditorInstance) {
  inst.exec('heading', {});
}

type Props = {
  bridge: RichDocumentEditorImageBridge;
  initialMarkdown: string;
  onMarkdownChange: (markdown: string) => void;
  onTableCellClick?: (cell: HTMLTableCellElement | null) => void;
  onImageClick?: (img: HTMLImageElement | null) => void;
  /** Toast editor height — use `auto` for inline fields (NG-610). */
  editorHeight?: string;
};

const RichDocumentEditor = forwardRef<RichDocumentEditorHandle, Props>(function RichDocumentEditor(
  {
    bridge,
    initialMarkdown,
    onMarkdownChange,
    onTableCellClick,
    onImageClick,
    editorHeight = '100%',
  },
  ref,
) {
  const editorRef = useRef<Editor>(null);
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

  const scheduleHydrateAndLayout = (markdown: string) => {
    requestAnimationFrame(() => {
      void (async () => {
        await bridge.hydrateEditorImages(rootRef.current);
        bridge.applyLayoutFromMarkdownToDom(rootRef.current, markdown);
      })();
    });
  };

  const buildCanonicalMarkdown = (preferredMd?: string): string => {
    const seed = preferredMd ?? getInstance()?.getMarkdown() ?? '';
    if (isCorruptedEditorMarkdown(seed)) {
      return bridge.mergeEditorImageStateIntoMarkdown(rootRef.current, mentionTrustedRef.current);
    }
    const merged = mergeMentions(seed);
    const withLayout = mentionTrustedRef.current || merged;
    bridge.applyLayoutFromMarkdownToDom(rootRef.current, withLayout);
    return bridge.mergeEditorImageStateIntoMarkdown(
      rootRef.current,
      canonicalizeActivityMentionsInMarkdown(merged),
    );
  };

  const publishCanonical = (md: string) => {
    const merged = mergeMentions(md);
    const canonical = bridge.mergeEditorImageStateIntoMarkdown(
      rootRef.current,
      canonicalizeActivityMentionsInMarkdown(merged),
    );
    lastCanonicalMdRef.current = canonical;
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

  const bootstrapEditorImages = useCallback(
    async (markdown: string) => {
      await bridge.hydrateEditorImages(rootRef.current);
      bridge.applyLayoutFromMarkdownToDom(rootRef.current, markdown);
    },
    [bridge],
  );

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

        const rawMd = inst.getMarkdown();
        let md = bridge.patchMarkdownImageByPersistSrc(rawMd, node.persistSrc, patch, {
          alt: node.alt ?? (img.getAttribute('alt') || undefined),
          attachmentId: node.attachmentId,
        });
        md = bridge.mergeEditorImageStateIntoMarkdown(rootRef.current, md);
        lastCanonicalMdRef.current = md;
        inst.setMarkdown(md);
        publishTrustedMarkdown(md);
        void bootstrapEditorImages(md);
      });
    },
    [bridge, bootstrapEditorImages],
  );

  useImperativeHandle(
    ref,
    () => ({
      getMarkdown: () => getInstance()?.getMarkdown() ?? '',
      getMarkdownForSave: () => exportMarkdown(),
      flushMarkdownForTab: async () => {
        programmaticSyncRef.current = true;
        try {
          await bridge.hydrateEditorImages(rootRef.current);
          bridge.applyLayoutFromMarkdownToDom(rootRef.current, lastCanonicalMdRef.current);
          const raw = getInstance()?.getMarkdown() ?? '';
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
          const merged = mergeMentions(raw);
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
          inst.setMarkdown(markdown);
          const canonical = syncMarkdownToParent(markdown);
          scheduleHydrateAndLayout(canonical);
        });
      },
      insertAtCursor: (text: string) => {
        const inst = getInstance();
        if (!inst) return;
        inst.insertText(text);
        syncMarkdownToParent(inst.getMarkdown());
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
          const current = bridge.mergeEditorImageStateIntoMarkdown(
            rootRef.current,
            inst.getMarkdown(),
          );
          const selection = inst.getSelection() as
            | [number, number]
            | [[number, number], [number, number]]
            | null;
          const md = bridge.insertMermaidFenceInMarkdown(current, trimmed, selection);
          lastCanonicalMdRef.current = md;
          inst.setMarkdown(md);
          publishTrustedMarkdown(md);
          void bootstrapEditorImages(md);
        });
      },
      insertMentionMarkdown: (markdownBlock: string) => {
        const block = markdownBlock.trim();
        if (!block) return;
        runProgrammaticSync(() => {
          const inst = getInstance();
          if (!inst) return;
          const toastRaw = inst.getMarkdown();
          const toastMerged = bridge.mergeEditorImageStateIntoMarkdown(rootRef.current, toastRaw);
          const base = isCorruptedEditorMarkdown(toastMerged)
            ? mentionTrustedRef.current
            : mergeMentions(toastMerged);
          const selection =
            pendingMentionSelectionRef.current ??
            (inst.getSelection() as RichDocumentEditorSelection);
          pendingMentionSelectionRef.current = null;
          const md = canonicalizeActivityMentionsInMarkdown(
            insertMentionInlineAtSelection(base, selection, block),
          );
          mentionTrustedRef.current = md;
          lastCanonicalMdRef.current = md;
          inst.setMarkdown(md);
          publishTrustedMarkdown(md);
          void bootstrapEditorImages(md);
        });
      },
      saveMentionInsertSelection: () => {
        const inst = getInstance();
        if (!inst) return;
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
              inst.getMarkdown(),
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
            inst.setMarkdown(md);
            publishTrustedMarkdown(md);
            void bootstrapEditorImages(md);
            return;
          }

          const persistSrc = bridge.toStoredImageSrc(imageUrl);
          const editorUrl = bridge.toEditorImageUrl(imageUrl);
          inst.exec('addImage', { imageUrl: editorUrl, altText: alt });
          let md = bridge.patchMarkdownImageByAttachmentId(
            inst.getMarkdown(),
            insertedId,
            { width: w, align },
            { persistSrc, alt },
          );
          if (md === inst.getMarkdown()) {
            md = bridge.replaceMarkdownImageLinkWithFigureBlock(
              inst.getMarkdown(),
              editorUrl,
              alt,
              w,
              align,
            );
          }
          lastCanonicalMdRef.current = md;
          inst.setMarkdown(md);
          publishTrustedMarkdown(md);
          void bootstrapEditorImages(md);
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
            syncMarkdownToParent(inst.getMarkdown());
          });
          return;
        } else {
          inst.exec(command, payload);
        }
        syncMarkdownToParent(inst.getMarkdown());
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
          const rawMd = inst.getMarkdown();
          const patched = bridge.patchMarkdownImageByPersistSrc(rawMd, persistSrc, patch, {
            alt: hints.alt,
            attachmentId,
          });
          const md = bridge.mergeEditorImageStateIntoMarkdown(rootRef.current, patched);
          lastCanonicalMdRef.current = md;
          inst.setMarkdown(md);
          publishTrustedMarkdown(md);
          void bootstrapEditorImages(md);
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
    }),
    [bridge, applyImagePatch, bootstrapEditorImages],
  );

  useEffect(() => {
    const sanitized = sanitizeActivityMentionsForLoad(initialMarkdown);
    lastCanonicalMdRef.current = sanitized;
    mentionTrustedRef.current = sanitized;
  }, [initialMarkdown]);

  useEffect(() => {
    return () => bridge.revokeEditorImageBlobs(rootRef.current);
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

  const onEditorLoad = () => {
    void bootstrapEditorImages(initialMarkdown);
  };

  useEffect(() => {
    programmaticSyncRef.current = true;
    void bootstrapEditorImages(sanitizedInitial).finally(() => {
      endProgrammaticSync();
    });
  }, [initialMarkdown, bootstrapEditorImages, sanitizedInitial]);

  return (
    <div
      ref={rootRef}
      className={`${bridge.rootClassName} ${bridge.embeddedClassName}`}
    >
      <Editor
        ref={editorRef}
        initialValue={sanitizedInitial}
        initialEditType="wysiwyg"
        previewStyle="tab"
        height={editorHeight}
        usageStatistics={false}
        hideModeSwitch
        toolbarItems={[]}
        customHTMLSanitizer={sanitizePastedHtml}
        onLoad={onEditorLoad}
        onChange={() => {
          if (programmaticSyncRef.current) return;
          const inst = getInstance();
          const raw = inst?.getMarkdown() ?? '';
          if (isCorruptedEditorMarkdown(raw)) {
            runProgrammaticSync(() => {
              inst?.setMarkdown(mentionTrustedRef.current);
            });
            syncMarkdownToParent(mentionTrustedRef.current);
            return;
          }
          const merged = mergeMentions(raw);
          syncMarkdownToParent(merged);
          scheduleHydrateAndLayout(mentionTrustedRef.current);
        }}
      />
    </div>
  );
});

export default RichDocumentEditor;
