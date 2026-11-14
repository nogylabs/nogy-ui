export type TableAlign = 'left' | 'center' | 'right' | null;

export type TableData = {
  /** rows[0] is the GFM header row (shown as body when `headerRow` is false). */
  rows: string[][];
  align: TableAlign[];
  headerRow: boolean;
  headerColumn: boolean;
};

export type GfmTableMatch = {
  index: number;
  end: number;
  data: TableData;
};

const DELIM_CELL_RE = /^:?-+:?$/;
const TABLE_COMMENT_RE = /^<!--\s*ng-table\b([^>]*?)-->[ \t]*$/;
const ATTR_RE = /([\w-]+)="([^"]*)"/g;

function splitRow(line: string): string[] {
  let body = line.trim();
  if (body.startsWith('|')) body = body.slice(1);
  if (body.endsWith('|') && !body.endsWith('\\|')) body = body.slice(0, -1);
  return body.split(/(?<!\\)\|/).map((cell) => cell.trim().replace(/\\\|/g, '|'));
}

function hasUnescapedPipe(line: string): boolean {
  return /(?<!\\)\|/.test(line);
}

function parseDelimiter(line: string, expected: number): TableAlign[] | null {
  if (!hasUnescapedPipe(line) && expected > 1) return null;
  const cells = splitRow(line);
  if (cells.length !== expected) return null;
  const align: TableAlign[] = [];
  for (const cell of cells) {
    if (!DELIM_CELL_RE.test(cell)) return null;
    const left = cell.startsWith(':');
    const right = cell.endsWith(':');
    align.push(left && right ? 'center' : right ? 'right' : left ? 'left' : null);
  }
  return align;
}

function parseCommentFlags(raw: string): Pick<TableData, 'headerRow' | 'headerColumn'> {
  const flags = { headerRow: true, headerColumn: false };
  ATTR_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = ATTR_RE.exec(raw)) !== null) {
    if (match[1] === 'header-row') flags.headerRow = match[2] !== 'off';
    if (match[1] === 'header-column') flags.headerColumn = match[2] === 'on';
  }
  return flags;
}

function isIndentOk(line: string): boolean {
  return /^ {0,3}\S/.test(line);
}

/**
 * Finds the next GFM table starting at or after `fromIndex`. A table must start a block:
 * first line of the scan, after a blank line, or after an `ng-table` comment line.
 */
export function findGfmTable(markdown: string, fromIndex: number): GfmTableMatch | null {
  let lineStart = fromIndex === 0 ? 0 : markdown.lastIndexOf('\n', fromIndex - 1) + 1;
  if (lineStart < fromIndex) {
    const nl = markdown.indexOf('\n', fromIndex);
    if (nl === -1) return null;
    lineStart = nl + 1;
  }
  let prevLine: string | null = null;
  let prevStart = -1;
  let pos = lineStart;
  while (pos < markdown.length) {
    const nl = markdown.indexOf('\n', pos);
    const lineEnd = nl === -1 ? markdown.length : nl;
    const line = markdown.slice(pos, lineEnd);
    const atBlockStart = prevLine === null || prevLine.trim() === '' || TABLE_COMMENT_RE.test(prevLine.trim());
    if (atBlockStart && isIndentOk(line) && hasUnescapedPipe(line) && nl !== -1) {
      const header = splitRow(line);
      const nl2 = markdown.indexOf('\n', nl + 1);
      const delimEnd = nl2 === -1 ? markdown.length : nl2;
      const align = parseDelimiter(markdown.slice(nl + 1, delimEnd), header.length);
      if (align) {
        const rows: string[][] = [header];
        let end = delimEnd;
        let cursor = nl2 === -1 ? markdown.length : nl2 + 1;
        while (cursor < markdown.length) {
          const next = markdown.indexOf('\n', cursor);
          const rowEnd = next === -1 ? markdown.length : next;
          const rowLine = markdown.slice(cursor, rowEnd);
          if (rowLine.trim() === '' || !hasUnescapedPipe(rowLine)) break;
          const cells = splitRow(rowLine);
          rows.push(Array.from({ length: header.length }, (_, i) => cells[i] ?? ''));
          end = rowEnd;
          if (next === -1) break;
          cursor = next + 1;
        }
        const comment = prevLine !== null ? TABLE_COMMENT_RE.exec(prevLine.trim()) : null;
        const flags = comment ? parseCommentFlags(comment[1]) : { headerRow: true, headerColumn: false };
        return {
          index: comment ? prevStart : pos,
          end,
          data: { rows, align, ...flags },
        };
      }
    }
    if (nl === -1) break;
    prevLine = line;
    prevStart = pos;
    pos = nl + 1;
  }
  return null;
}

function escapeCell(text: string): string {
  return text.replace(/\r?\n/g, '<br>').replace(/\|/g, '\\|');
}

function rowToMarkdown(cells: string[]): string {
  return `| ${cells.map(escapeCell).join(' | ')} |`;
}

function alignToDelimiter(align: TableAlign): string {
  if (align === 'center') return ':---:';
  if (align === 'right') return '---:';
  if (align === 'left') return ':---';
  return '---';
}

export function tableToGfm(data: TableData): string {
  const [header, ...body] = data.rows;
  return [
    rowToMarkdown(header),
    `| ${data.align.map(alignToDelimiter).join(' | ')} |`,
    ...body.map(rowToMarkdown),
  ].join('\n');
}

export function tableToMarkdown(data: TableData): string {
  const flags: string[] = [];
  if (!data.headerRow) flags.push('header-row="off"');
  if (data.headerColumn) flags.push('header-column="on"');
  const comment = flags.length ? `<!-- ng-table ${flags.join(' ')} -->\n` : '';
  return `${comment}${tableToGfm(data)}`;
}

export function createEmptyTable(rowCount: number, columnCount: number): TableData {
  const cols = Math.max(1, columnCount);
  const rows = Math.max(1, rowCount);
  return {
    rows: Array.from({ length: rows }, () => Array.from({ length: cols }, () => '')),
    align: Array.from({ length: cols }, () => null),
    headerRow: true,
    headerColumn: false,
  };
}

export function createEmptyTableMarkdown(rowCount: number, columnCount: number): string {
  return `\n\n${tableToMarkdown(createEmptyTable(rowCount, columnCount))}\n\n`;
}

export function columnCount(data: TableData): number {
  return data.rows[0]?.length ?? 0;
}

function moveItem<T>(items: T[], from: number, to: number): T[] {
  if (from === to || to < 0 || to >= items.length) return items;
  const next = [...items];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
}

export function setCell(data: TableData, row: number, col: number, text: string): TableData {
  return {
    ...data,
    rows: data.rows.map((cells, r) => (r === row ? cells.map((c, i) => (i === col ? text : c)) : cells)),
  };
}

export function insertRow(data: TableData, at: number): TableData {
  const index = Math.max(0, Math.min(at, data.rows.length));
  const rows = [...data.rows];
  rows.splice(index, 0, Array.from({ length: columnCount(data) }, () => ''));
  return { ...data, rows };
}

export function deleteRow(data: TableData, row: number): TableData {
  if (data.rows.length <= 1) return data;
  return { ...data, rows: data.rows.filter((_, r) => r !== row) };
}

export function moveRow(data: TableData, row: number, delta: number): TableData {
  return { ...data, rows: moveItem(data.rows, row, row + delta) };
}

export function insertColumn(data: TableData, at: number): TableData {
  const index = Math.max(0, Math.min(at, columnCount(data)));
  const align = [...data.align];
  align.splice(index, 0, null);
  return {
    ...data,
    align,
    rows: data.rows.map((cells) => {
      const next = [...cells];
      next.splice(index, 0, '');
      return next;
    }),
  };
}

export function deleteColumn(data: TableData, col: number): TableData {
  if (columnCount(data) <= 1) return data;
  return {
    ...data,
    align: data.align.filter((_, i) => i !== col),
    rows: data.rows.map((cells) => cells.filter((_, i) => i !== col)),
  };
}

export function moveColumn(data: TableData, col: number, delta: number): TableData {
  const to = col + delta;
  if (to < 0 || to >= columnCount(data)) return data;
  return {
    ...data,
    align: moveItem(data.align, col, to),
    rows: data.rows.map((cells) => moveItem(cells, col, to)),
  };
}

export function setHeaderRow(data: TableData, row: number): TableData {
  return { ...data, rows: moveItem(data.rows, row, 0), headerRow: true };
}

export function setHeaderColumn(data: TableData, col: number): TableData {
  return { ...moveColumn(data, col, -col), headerColumn: true };
}

export function setColumnAlign(data: TableData, col: number, align: TableAlign): TableData {
  return { ...data, align: data.align.map((a, i) => (i === col ? align : a)) };
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function safeHref(url: string): string | null {
  const trimmed = url.trim();
  if (/^(https?:|mailto:)/i.test(trimmed)) return trimmed;
  if (/^[/#?]/.test(trimmed)) return trimmed;
  if (!/^[a-z][\w+.-]*:/i.test(trimmed)) return trimmed;
  return null;
}

/** Inline Markdown subset for table cells in the editor (bold, italic, strike, code, links, `<br>`). */
export function inlineCellHtml(text: string): string {
  const codeSpans: string[] = [];
  let html = escapeHtml(text).replace(/`([^`]+)`/g, (_, code: string) => {
    codeSpans.push(`<code>${code}</code>`);
    return `\u0000${codeSpans.length - 1}\u0000`;
  });
  html = html
    .replace(/&lt;br\s*\/?&gt;/gi, '<br>')
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (match, label: string, url: string) => {
      const href = safeHref(url.replace(/&amp;/g, '&'));
      return href ? `<a href="${escapeHtml(href)}" target="_blank" rel="noreferrer">${label}</a>` : match;
    })
    .replace(/(\*\*|__)(.+?)\1/g, '<strong>$2</strong>')
    .replace(/(^|[^*\w])\*(?!\s)(.+?)\*(?!\w)/g, '$1<em>$2</em>')
    .replace(/(^|[^_\w])_(?!\s)(.+?)_(?!\w)/g, '$1<em>$2</em>')
    .replace(/~~(.+?)~~/g, '<del>$1</del>');
  return html.replace(/\u0000(\d+)\u0000/g, (_, i: string) => codeSpans[Number(i)] ?? '');
}
