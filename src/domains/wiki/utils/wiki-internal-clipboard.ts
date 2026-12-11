import type { WikiBlock } from '../blocks/types';
import { markdownToBlocks } from '../blocks/wiki-block-parse';
import { blocksToMarkdown } from '../blocks/wiki-block-serialize';
import { stripWhitespaceTextFromInsertion } from '../editor/wiki-block-insert-normalize';

/** NG-772-P8B — lightweight versioned internal clipboard for wiki blocks. */

export const NOGY_WIKI_BLOCKS_MIME = 'application/x-nogy-wiki-blocks';
const LEGACY_WIKI_BLOCKS_MIME = 'application/x-nogira-wiki-blocks';
export const NOGY_WIKI_BLOCKS_VERSION = 1;
export const NOGY_WIKI_BLOCKS_HTML_MARKER = '<!-- nogy-wiki-blocks:v1 -->';
const LEGACY_WIKI_BLOCKS_HTML_MARKER = '<!-- nogira-wiki-blocks:v1 -->';

export type NogyWikiBlocksPayload = {
  v: number;
  markdown: string;
};

/** Same-tab fallback when ClipboardItem custom mime is unavailable (button Copy). */
let memoryWikiBlocksMarkdown: string | null = null;

export function packWikiBlocksClipboard(blocks: WikiBlock[]): NogyWikiBlocksPayload {
  const markdown = blocksToMarkdown(blocks);
  return { v: NOGY_WIKI_BLOCKS_VERSION, markdown };
}

export function serializeWikiBlocksClipboardJson(blocks: WikiBlock[]): string {
  return JSON.stringify(packWikiBlocksClipboard(blocks));
}

export function wikiBlocksClipboardHtml(markdown: string): string {
  const escaped = markdown
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  return `${NOGY_WIKI_BLOCKS_HTML_MARKER}<pre data-nogy-wiki-blocks="1">${escaped}</pre>`;
}

export function parseWikiBlocksClipboardJson(raw: string): NogyWikiBlocksPayload | null {
  try {
    const parsed = JSON.parse(raw) as NogyWikiBlocksPayload;
    if (!parsed || typeof parsed !== 'object') return null;
    if (parsed.v !== NOGY_WIKI_BLOCKS_VERSION) return null;
    if (typeof parsed.markdown !== 'string' || !parsed.markdown.trim()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function extractWikiBlocksMarkdownFromHtml(html: string): string | null {
  if (!html || !(html.includes('nogy-wiki-blocks') || html.includes('nogira-wiki-blocks'))) return null;
  if (html.includes(NOGY_WIKI_BLOCKS_HTML_MARKER) || html.includes(LEGACY_WIKI_BLOCKS_HTML_MARKER)) {
    const pre = /<pre[^>]*data-(?:nogy|nogira)-wiki-blocks="1"[^>]*>([\s\S]*?)<\/pre>/i.exec(html);
    if (pre?.[1]) {
      return pre[1]
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&amp;/g, '&');
    }
  }
  return null;
}

export function extractInternalWikiBlocksMarkdown(
  data: DataTransfer | null | undefined
): string | null {
  if (data) {
    const mimeRaw =
      data.getData(NOGY_WIKI_BLOCKS_MIME) || data.getData(LEGACY_WIKI_BLOCKS_MIME);
    if (mimeRaw) {
      const parsed = parseWikiBlocksClipboardJson(mimeRaw);
      if (parsed) return parsed.markdown;
    }
    const html = data.getData('text/html') || '';
    const fromHtml = extractWikiBlocksMarkdownFromHtml(html);
    if (fromHtml?.trim()) return fromHtml;
    const plain = data.getData('text/plain') || '';
    // Button Copy may only land as text/plain — match session memory exactly.
    if (
      memoryWikiBlocksMarkdown &&
      plain.trim() !== '' &&
      plain === memoryWikiBlocksMarkdown
    ) {
      return memoryWikiBlocksMarkdown;
    }
  }
  return null;
}

/** Clone blocks through markdown so nested table/layout data is deep-copied with new ids. */
export function cloneWikiBlocksViaMarkdown(
  blocks: WikiBlock[],
  nextId: () => string
): WikiBlock[] {
  if (blocks.length === 0) return [];
  return cloneWikiMarkdown(blocksToMarkdown(blocks), nextId);
}

export function cloneWikiMarkdown(markdown: string, nextId: () => string): WikiBlock[] {
  if (!markdown.trim()) return [];
  return stripWhitespaceTextFromInsertion(markdownToBlocks(markdown)).map((block) => {
    const next = { ...block, id: nextId() } as WikiBlock;
    if (next.type !== 'unknown' && 'raw' in next) {
      (next as { raw?: string }).raw = undefined;
    }
    return next;
  });
}

export function writeWikiBlocksToClipboardData(
  data: DataTransfer,
  blocks: WikiBlock[]
): boolean {
  if (blocks.length === 0) return false;
  const payload = packWikiBlocksClipboard(blocks);
  const json = JSON.stringify(payload);
  data.setData(NOGY_WIKI_BLOCKS_MIME, json);
  data.setData('text/plain', payload.markdown);
  data.setData('text/html', wikiBlocksClipboardHtml(payload.markdown));
  memoryWikiBlocksMarkdown = payload.markdown;
  return true;
}

export function peekMemoryWikiBlocksMarkdown(): string | null {
  return memoryWikiBlocksMarkdown;
}

/** Async Copy button — plain + HTML marker (paste extracts marker); also seeds memory. */
export async function copyWikiBlocksToSystemClipboard(blocks: WikiBlock[]): Promise<boolean> {
  if (blocks.length === 0) return false;
  const payload = packWikiBlocksClipboard(blocks);
  memoryWikiBlocksMarkdown = payload.markdown;
  const plain = payload.markdown;
  const html = wikiBlocksClipboardHtml(payload.markdown);
  try {
    if (typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
      await navigator.clipboard.write([
        new ClipboardItem({
          'text/plain': new Blob([plain], { type: 'text/plain' }),
          'text/html': new Blob([html], { type: 'text/html' }),
        }),
      ]);
      return true;
    }
  } catch {
    /* fall through */
  }
  try {
    await navigator.clipboard.writeText(plain);
    return true;
  } catch {
    return false;
  }
}

export function hasCollapsedDomSelection(): boolean {
  const sel = typeof window !== 'undefined' ? window.getSelection() : null;
  if (!sel || sel.rangeCount === 0) return true;
  return sel.isCollapsed;
}
