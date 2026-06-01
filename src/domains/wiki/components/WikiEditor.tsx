import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef } from 'react';
import { Editor } from '@toast-ui/react-editor';
import '@toast-ui/editor/dist/toastui-editor.css';
import '../styles/wiki-editor.css';
import {
  buildWikiExternalImageMarkup,
  isAllowedExternalImageSrc,
  parseWikiAttachmentIdFromSrc,
  patchMarkdownImageByAttachmentId,
  patchMarkdownImageByPersistSrc,
  promoteBareAllowedImgToFigureBlocks,
  replaceMarkdownImageLinkWithFigureBlock,
  toWikiEditorImageUrl,
  toWikiStoredImageSrc,
  type WikiImageAlign,
  type WikiImageCrop,
} from '../utils/wiki-image-markdown';
import { richImageNodeFromElement } from '../../../shared/rich-document/image/rich-image-node';
import type { RichImageNode } from '../../../shared/rich-document/types';
import {
  applyLayoutFromMarkdownToDom,
  hydrateWikiEditorImages,
  mergeWikiEditorImageStateIntoMarkdown,
  resolveLiveEditorImage,
  revokeWikiEditorImageBlobs,
  setWikiImageAlignOnElement,
  setWikiImageCropOnElement,
} from '../utils/wiki-editor-image-hydrate';
import { snapImageWidth } from '../../../shared/rich-document/image/rich-image-layout';
import { validateMermaidSourceSize } from '../../../shared/rich-document/mermaid/mermaid-validation';
import { insertMermaidFenceInMarkdown } from '../utils/wiki-mermaid-markdown';

/** Strip dangerous HTML on paste — only getMarkdown() is persisted (NG-512). */
function sanitizePastedHtml(html: string): string {
  return html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, '')
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
}

export type WikiEditorHandle = {
  getMarkdown: () => string;
  /** Persistable markdown: merges DOM width/align over Toast blob serialization (NGB-044). */
  getMarkdownForSave: () => string;
  /** Hydrate + layout bootstrap + canonical serialize (NG-517 P2.5). */
  flushMarkdownForTab: () => Promise<string>;
  setMarkdown: (markdown: string) => void;
  insertAtCursor: (text: string) => void;
  insertWikiImage: (params: {
    imageUrl: string;
    alt: string;
    width?: number;
    align?: WikiImageAlign;
  }) => void;
  /** Canonical ```mermaid fence via setMarkdown (NG-607). */
  insertWikiMermaid: (source: string) => void;
  exec: (command: string, payload?: Record<string, unknown>) => void;
  focus: () => void;
  patchImageFromElement: (
    img: HTMLImageElement,
    patch: { width?: number; align?: WikiImageAlign; crop?: WikiImageCrop | null }
  ) => void;
  patchImageByAttachmentId: (
    attachmentId: string,
    patch: { width?: number; align?: WikiImageAlign; crop?: WikiImageCrop | null },
    hints?: { persistSrc?: string; alt?: string }
  ) => void;
};

type Props = {
  initialMarkdown: string;
  onMarkdownChange: (markdown: string) => void;
  onTableCellClick?: (cell: HTMLTableCellElement | null) => void;
  onImageClick?: (img: HTMLImageElement | null) => void;
};

/**
 * WYSIWYG edit surface only (NG-512). Markdown tab uses plain textarea in WikiPageEditor (NG-514).
 */
const WikiEditor = forwardRef<WikiEditorHandle, Props>(function WikiEditor(
  { initialMarkdown, onMarkdownChange, onTableCellClick, onImageClick },
  ref
) {
  const editorRef = useRef<Editor>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const programmaticSyncRef = useRef(false);
  const lastCanonicalMdRef = useRef(initialMarkdown);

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
        await hydrateWikiEditorImages(rootRef.current);
        applyLayoutFromMarkdownToDom(rootRef.current, markdown);
      })();
    });
  };

  const buildCanonicalMarkdown = (preferredMd?: string): string => {
    const seed = preferredMd ?? getInstance()?.getMarkdown() ?? '';
    const withLayout = lastCanonicalMdRef.current || seed;
    applyLayoutFromMarkdownToDom(rootRef.current, withLayout);
    return mergeWikiEditorImageStateIntoMarkdown(rootRef.current, seed);
  };

  const publishCanonical = (md: string) => {
    const canonical = mergeWikiEditorImageStateIntoMarkdown(rootRef.current, md);
    lastCanonicalMdRef.current = canonical;
    onMarkdownChange(canonical);
  };

  /** After patch+merge: do not re-merge post-setMarkdown (DOM attrs lost — drops crop). */
  const publishTrustedMarkdown = (md: string) => {
    lastCanonicalMdRef.current = md;
    onMarkdownChange(md);
  };

  const syncMarkdownToParent = (md: string) => {
    publishCanonical(md);
    return lastCanonicalMdRef.current;
  };

  const exportMarkdown = () => buildCanonicalMarkdown();

  const bootstrapEditorImages = useCallback(async (markdown: string) => {
    await hydrateWikiEditorImages(rootRef.current);
    applyLayoutFromMarkdownToDom(rootRef.current, markdown);
  }, []);

  const applyImagePatch = useCallback(
    (
      img: HTMLImageElement,
      node: RichImageNode,
      patch: { width?: number; align?: WikiImageAlign; crop?: WikiImageCrop | null }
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
          setWikiImageAlignOnElement(img, patch.align);
        }
        if (patch.crop !== undefined) {
          setWikiImageCropOnElement(img, patch.crop);
        }

        const rawMd = inst.getMarkdown();
        let md = patchMarkdownImageByPersistSrc(rawMd, node.persistSrc, patch, {
          alt: node.alt ?? (img.getAttribute('alt') || undefined),
          attachmentId: node.attachmentId,
        });
        md = mergeWikiEditorImageStateIntoMarkdown(rootRef.current, md);
        lastCanonicalMdRef.current = md;
        inst.setMarkdown(md);
        publishTrustedMarkdown(md);
        void bootstrapEditorImages(md);
      });
    },
    [bootstrapEditorImages]
  );

  useImperativeHandle(ref, () => ({
    getMarkdown: () => getInstance()?.getMarkdown() ?? '',
    getMarkdownForSave: () => exportMarkdown(),
    flushMarkdownForTab: async () => {
      programmaticSyncRef.current = true;
      try {
        await hydrateWikiEditorImages(rootRef.current);
        applyLayoutFromMarkdownToDom(rootRef.current, lastCanonicalMdRef.current);
        const raw = getInstance()?.getMarkdown() ?? '';
        const md = mergeWikiEditorImageStateIntoMarkdown(rootRef.current, raw);
        publishCanonical(md);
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
    insertWikiMermaid: (source: string) => {
      const trimmed = source.trim();
      if (!trimmed) return;
      const sizeCheck = validateMermaidSourceSize(trimmed);
      if (!sizeCheck.ok) return;

      runProgrammaticSync(() => {
        const inst = getInstance();
        if (!inst) return;
        inst.focus();
        const current = mergeWikiEditorImageStateIntoMarkdown(
          rootRef.current,
          inst.getMarkdown(),
        );
        const selection = inst.getSelection() as
          | [number, number]
          | [[number, number], [number, number]]
          | null;
        const md = insertMermaidFenceInMarkdown(current, trimmed, selection);
        lastCanonicalMdRef.current = md;
        inst.setMarkdown(md);
        publishTrustedMarkdown(md);
        void bootstrapEditorImages(md);
      });
    },
    insertWikiImage: ({ imageUrl, alt, width = 700, align = 'center' }) => {
      runProgrammaticSync(() => {
        const inst = getInstance();
        if (!inst) return;
        const w = snapImageWidth(width);
        const insertedId = parseWikiAttachmentIdFromSrc(imageUrl);
        inst.focus();

        if (!insertedId) {
          if (!isAllowedExternalImageSrc(imageUrl)) return;
          const persistSrc = imageUrl.trim();
          inst.exec('addImage', { imageUrl: persistSrc, altText: alt });
          let md = replaceMarkdownImageLinkWithFigureBlock(
            inst.getMarkdown(),
            persistSrc,
            alt,
            w,
            align
          );
          md = promoteBareAllowedImgToFigureBlocks(md);
          if (!md.includes(persistSrc)) {
            md = `${md.trimEnd()}${buildWikiExternalImageMarkup(persistSrc, alt, w, align)}`;
          }
          md = promoteBareAllowedImgToFigureBlocks(md);
          lastCanonicalMdRef.current = md;
          inst.setMarkdown(md);
          publishTrustedMarkdown(md);
          void bootstrapEditorImages(md);
          return;
        }

        const persistSrc = toWikiStoredImageSrc(imageUrl);
        const editorUrl = toWikiEditorImageUrl(imageUrl);
        inst.exec('addImage', { imageUrl: editorUrl, altText: alt });
        let md = patchMarkdownImageByAttachmentId(
          inst.getMarkdown(),
          insertedId,
          { width: w, align },
          { persistSrc, alt }
        );
        if (md === inst.getMarkdown()) {
          md = replaceMarkdownImageLinkWithFigureBlock(inst.getMarkdown(), editorUrl, alt, w, align);
        }
        lastCanonicalMdRef.current = md;
        inst.setMarkdown(md);
        publishTrustedMarkdown(md);
        void bootstrapEditorImages(md);
      });
    },
    exec: (command: string, payload?: Record<string, unknown>) => {
      const inst = getInstance();
      if (!inst) return;
      inst.exec(command, payload);
      syncMarkdownToParent(inst.getMarkdown());
    },
    focus: () => {
      getInstance()?.focus();
    },
    patchImageByAttachmentId: (attachmentId, patch, hints = {}) => {
      const persistSrc =
        hints.persistSrc || `/api/wiki/attachments/${attachmentId}/download?variant=preview`;
      const live = resolveLiveEditorImage(rootRef.current, attachmentId);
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
        const patched = patchMarkdownImageByPersistSrc(rawMd, persistSrc, patch, {
          alt: hints.alt,
          attachmentId,
        });
        const md = mergeWikiEditorImageStateIntoMarkdown(rootRef.current, patched);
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
        ? resolveLiveEditorImage(rootRef.current, node.attachmentId) ?? img
        : img;
      getInstance()?.focus();
      applyImagePatch(live, node, patch);
    },
  }));

  useEffect(() => {
    lastCanonicalMdRef.current = initialMarkdown;
  }, [initialMarkdown]);

  useEffect(() => {
    return () => revokeWikiEditorImageBlobs(rootRef.current);
  }, []);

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
      if (
        !target.closest('.wiki-table-context-bar') &&
        !target.closest('.wiki-image-overlay-toolbar') &&
        !target.closest('.wiki-image-resize-handle')
      ) {
        onTableCellClick(null);
        onImageClick?.(null);
      }
    };

    root.addEventListener('click', onClick);
    return () => root.removeEventListener('click', onClick);
  }, [onTableCellClick, onImageClick]);

  const onEditorLoad = () => {
    void bootstrapEditorImages(initialMarkdown);
  };

  useEffect(() => {
    programmaticSyncRef.current = true;
    void bootstrapEditorImages(initialMarkdown).finally(() => {
      endProgrammaticSync();
    });
  }, [initialMarkdown, bootstrapEditorImages]);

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
        onLoad={onEditorLoad}
        onChange={() => {
          if (programmaticSyncRef.current) return;
          const raw = getInstance()?.getMarkdown() ?? '';
          syncMarkdownToParent(raw);
          scheduleHydrateAndLayout(lastCanonicalMdRef.current);
        }}
      />
    </div>
  );
});

export default WikiEditor;
