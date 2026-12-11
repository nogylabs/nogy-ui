import {
  createEmptyTable,
  type TableData,
} from '../blocks/table/wiki-table-model';

/** NG-772-P8A — external clipboard classification and converters. */

export const WIKI_CLIPBOARD_IMAGE_MIME = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/gif',
  'image/webp',
]);

export type WikiClipboardKind = 'wiki-image' | 'table' | 'image' | 'rich-html' | 'plain' | 'empty';

export type WikiImagePastePayload = {
  src: string;
  alt: string;
  width?: number;
  align: 'left' | 'center' | 'right';
};

export type WikiClipboardClassification = {
  kind: WikiClipboardKind;
  imageFile?: File;
  wikiImage?: WikiImagePastePayload;
  table?: TableData;
  html?: string;
  plain?: string;
};

function extensionForMime(mime: string): string {
  if (mime.includes('jpeg') || mime.includes('jpg')) return 'jpg';
  if (mime.includes('gif')) return 'gif';
  if (mime.includes('webp')) return 'webp';
  return 'png';
}

/** Prefer clipboard files, then items with image/* blobs. */
export function extractClipboardImageFile(data: DataTransfer | null | undefined): File | null {
  if (!data) return null;
  for (const file of Array.from(data.files || [])) {
    if (WIKI_CLIPBOARD_IMAGE_MIME.has(file.type.toLowerCase())) return file;
  }
  const items = data.items ? Array.from(data.items) : [];
  for (const item of items) {
    if (item.kind !== 'file') continue;
    const type = (item.type || '').toLowerCase();
    if (!WIKI_CLIPBOARD_IMAGE_MIME.has(type)) continue;
    const blob = item.getAsFile();
    if (!blob) continue;
    if (blob instanceof File && blob.name) return blob;
    return new File([blob], `pasted-image.${extensionForMime(type)}`, {
      type: type || 'image/png',
      lastModified: Date.now(),
    });
  }
  return null;
}

export function looksLikeTsv(text: string): boolean {
  const trimmed = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (!trimmed || !trimmed.includes('\t')) return false;
  const lines = trimmed.split('\n').filter((l) => l.length > 0);
  if (lines.length < 2) return false;
  const cols = lines[0].split('\t').length;
  if (cols < 2) return false;
  return lines.every((line) => line.split('\t').length === cols);
}

export function tsvToTableData(text: string): TableData | null {
  const trimmed = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  if (!looksLikeTsv(trimmed)) return null;
  const rows = trimmed.split('\n').map((line) => line.split('\t').map((c) => c.trim()));
  const cols = rows[0]?.length ?? 0;
  if (cols < 1 || rows.length < 1) return null;
  return {
    rows,
    align: Array.from({ length: cols }, () => null),
    headerRow: true,
    headerColumn: false,
  };
}

function stripTagsToText(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/(p|div|li|tr)>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, ' ')
    .trim();
}

function cellTextFromElement(el: Element): string {
  return stripTagsToText((el as HTMLElement).innerHTML || '');
}

/** Node-safe fallback when DOMParser is unavailable (unit tests). */
function htmlTableToTableDataRegex(html: string): TableData | null {
  const tableMatch = /<table\b[^>]*>([\s\S]*?)<\/table>/i.exec(html);
  if (!tableMatch) return null;
  const rows: string[][] = [];
  const rowRe = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi;
  let rowMatch: RegExpExecArray | null;
  let maxCols = 0;
  while ((rowMatch = rowRe.exec(tableMatch[1])) !== null) {
    const cells: string[] = [];
    const cellRe = /<(th|td)\b[^>]*>([\s\S]*?)<\/\1>/gi;
    let cellMatch: RegExpExecArray | null;
    while ((cellMatch = cellRe.exec(rowMatch[1])) !== null) {
      cells.push(stripTagsToText(cellMatch[2]));
    }
    if (cells.length === 0) continue;
    maxCols = Math.max(maxCols, cells.length);
    rows.push(cells);
  }
  if (rows.length === 0 || maxCols === 0) return null;
  return {
    rows: rows.map((r) => {
      const next = [...r];
      while (next.length < maxCols) next.push('');
      return next.slice(0, maxCols);
    }),
    align: Array.from({ length: maxCols }, () => null),
    headerRow: true,
    headerColumn: false,
  };
}

export function htmlTableToTableData(html: string): TableData | null {
  if (!html || !/<table\b/i.test(html)) return null;
  if (typeof DOMParser === 'undefined') return htmlTableToTableDataRegex(html);
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const table = doc.querySelector('table');
  if (!table) return htmlTableToTableDataRegex(html);
  const rowEls = Array.from(table.querySelectorAll('tr'));
  if (rowEls.length === 0) return null;
  const rows: string[][] = [];
  let maxCols = 0;
  for (const tr of rowEls) {
    const cells = Array.from(tr.querySelectorAll('th,td'));
    if (cells.length === 0) continue;
    const values = cells.map((c) => cellTextFromElement(c));
    maxCols = Math.max(maxCols, values.length);
    rows.push(values);
  }
  if (rows.length === 0 || maxCols === 0) return null;
  const normalized = rows.map((r) => {
    const next = [...r];
    while (next.length < maxCols) next.push('');
    return next.slice(0, maxCols);
  });
  return {
    rows: normalized,
    align: Array.from({ length: maxCols }, () => null),
    headerRow: true,
    headerColumn: false,
  };
}

/**
 * Recover a NoGy wiki image from copied editor chrome / figure HTML
 * (data-wiki-persist-src, attachment id, or canonical /api/wiki/attachments src).
 */
export function extractWikiImageFromHtml(html: string): WikiImagePastePayload | null {
  if (!html) return null;
  const persist =
    /data-wiki-persist-src="([^"]+)"/i.exec(html)?.[1] ||
    /data-wiki-persist-src='([^']+)'/i.exec(html)?.[1];
  const attachmentId =
    /data-wiki-attachment-id="([0-9a-f-]{36})"/i.exec(html)?.[1] ||
    /data-wiki-attachment-id='([0-9a-f-]{36})'/i.exec(html)?.[1] ||
    /\/api\/wiki\/attachments\/([0-9a-f-]{36})\/download/i.exec(html)?.[1];
  let src = (persist || '').trim();
  if (!src && attachmentId) {
    const variant = /variant=(original|preview)/i.exec(html)?.[1] || 'preview';
    src = `/api/wiki/attachments/${attachmentId}/download?variant=${variant}`;
  }
  if (!src) {
    const imgSrc = /<img\b[^>]*\ssrc="([^"]+)"/i.exec(html)?.[1];
    if (imgSrc && /\/api\/wiki\/attachments\//i.test(imgSrc) && !/^blob:/i.test(imgSrc)) {
      src = imgSrc;
    }
  }
  if (!src || /^blob:/i.test(src)) return null;
  // Reject editor chrome paste that has no attachment identity.
  if (
    !/\/api\/wiki\/attachments\//i.test(src) &&
    !/wiki-image-block|data-wiki-persist-src|data-wiki-attachment-id/i.test(html)
  ) {
    return null;
  }
  if (!/\/api\/wiki\/attachments\//i.test(src)) return null;

  const alt =
    /(?:alt|aria-label)="([^"]*)"/i.exec(html)?.[1] ||
    /(?:alt|aria-label)='([^']*)'/i.exec(html)?.[1] ||
    'image';
  const widthRaw = /(?:\swidth="(\d+)"|width:\s*(\d+)px)/i.exec(html);
  const width = widthRaw ? Number(widthRaw[1] || widthRaw[2]) : undefined;
  const alignMatch = /(?:nogy|nogira)-img-align-(left|center|right)/i.exec(html);
  const align = (alignMatch?.[1]?.toLowerCase() as WikiImagePastePayload['align']) || 'center';
  return {
    src,
    alt: alt.replace(/&quot;/g, '"') || 'image',
    width: Number.isFinite(width) ? width : undefined,
    align,
  };
}

/**
 * MIME priority (P8A fix):
 * 1) Wiki image HTML (rehydrate)
 * 2) HTML/TSV table — wins over Excel bitmap `image/*`
 * 3) Clipboard image file (screenshot)
 * 4) Rich HTML / plain
 */
export function classifyWikiClipboard(data: DataTransfer | null | undefined): WikiClipboardClassification {
  if (!data) return { kind: 'empty' };

  const html = data.getData('text/html') || '';
  const plain = data.getData('text/plain') || '';

  const wikiImage = extractWikiImageFromHtml(html) || extractWikiImageFromHtml(plain);
  if (wikiImage) return { kind: 'wiki-image', wikiImage, html, plain };

  const fromHtml = htmlTableToTableData(html);
  if (fromHtml) return { kind: 'table', table: fromHtml, html, plain };

  const fromTsv = tsvToTableData(plain);
  if (fromTsv) return { kind: 'table', table: fromTsv, plain };

  // Excel often ships a preview bitmap alongside HTML table — only use image when no table.
  const imageFile = extractClipboardImageFile(data);
  if (imageFile) return { kind: 'image', imageFile, html, plain };

  if (html.trim()) return { kind: 'rich-html', html, plain };
  if (plain) return { kind: 'plain', plain };
  return { kind: 'empty' };
}

/** Expand `base` so paste grid fits starting at (row, col). */
export function applyTablePasteAt(
  base: TableData,
  paste: TableData,
  startRow: number,
  startCol: number
): TableData {
  const needRows = startRow + paste.rows.length;
  const needCols = startCol + (paste.rows[0]?.length ?? 0);
  let next = base;
  while (next.rows.length < needRows) {
    next = {
      ...next,
      rows: [...next.rows, Array.from({ length: next.rows[0]?.length ?? 1 }, () => '')],
    };
  }
  const colCount = Math.max(needCols, next.rows[0]?.length ?? 0);
  if ((next.rows[0]?.length ?? 0) < colCount) {
    const add = colCount - (next.rows[0]?.length ?? 0);
    next = {
      ...next,
      align: [...next.align, ...Array.from({ length: add }, () => null)],
      rows: next.rows.map((r) => [...r, ...Array.from({ length: add }, () => '')]),
    };
  }
  const rows = next.rows.map((r) => [...r]);
  for (let r = 0; r < paste.rows.length; r += 1) {
    for (let c = 0; c < paste.rows[r].length; c += 1) {
      rows[startRow + r][startCol + c] = paste.rows[r][c];
    }
  }
  return { ...next, rows };
}

export function emptyTableSized(rows: number, cols: number): TableData {
  return createEmptyTable(rows, cols);
}
