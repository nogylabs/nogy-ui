export const LAYOUT_VERSION = '1' as const;

export const LAYOUT_PRESETS = ['100', '50/50', '30/70', '70/30', '33/33/33'] as const;
export type LayoutPreset = (typeof LAYOUT_PRESETS)[number];

export type LayoutNestedBlock = {
  id: string;
  type: string;
  content?: string;
  markdown?: string;
  raw?: string;
  [key: string]: unknown;
};

export type LayoutColumn = {
  id: string;
  blocks: LayoutNestedBlock[];
};

export type LayoutPayload = {
  columns: LayoutColumn[];
};

export type LayoutParseOk = {
  ok: true;
  version: typeof LAYOUT_VERSION;
  preset: LayoutPreset;
  payload: LayoutPayload;
};

export type LayoutParseErr = {
  ok: false;
  reason: string;
};

const PRESET_COLUMN_COUNT: Record<LayoutPreset, number> = {
  '100': 1,
  '50/50': 2,
  '30/70': 2,
  '70/30': 2,
  '33/33/33': 3,
};

const PRESET_GRID: Record<LayoutPreset, string> = {
  '100': '1fr',
  '50/50': 'minmax(0,1fr) minmax(0,1fr)',
  '30/70': 'minmax(0,3fr) minmax(0,7fr)',
  '70/30': 'minmax(0,7fr) minmax(0,3fr)',
  '33/33/33': 'repeat(3,minmax(0,1fr))',
};

const MAX_JSON_CHARS = 200_000;
const MAX_BLOCKS_PER_COLUMN = 200;

export function isLayoutPreset(value: string | undefined): value is LayoutPreset {
  return !!value && (LAYOUT_PRESETS as readonly string[]).includes(value);
}

export function layoutColumnCount(preset: LayoutPreset): number {
  return PRESET_COLUMN_COUNT[preset];
}

export const LAYOUT_RATIO_MIN = 20;
export const LAYOUT_RATIO_MAX = 80;

/** Default first-column % for 2-column presets (used by the ratio slider). */
export function presetDefaultRatio(preset: LayoutPreset): number | null {
  if (preset === '50/50') return 50;
  if (preset === '30/70') return 30;
  if (preset === '70/30') return 70;
  return null;
}

/** Optional `ratio` attribute (first column %) — only meaningful for 2-column presets. */
export function parseLayoutRatio(
  preset: LayoutPreset,
  raw: string | undefined
): number | null {
  if (layoutColumnCount(preset) !== 2 || !raw) return null;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < LAYOUT_RATIO_MIN || n > LAYOUT_RATIO_MAX) return null;
  return n;
}

export function layoutGridTemplate(preset: LayoutPreset, ratio?: number | null): string {
  if (ratio != null && layoutColumnCount(preset) === 2) {
    return `minmax(0,${ratio}fr) minmax(0,${100 - ratio}fr)`;
  }
  return PRESET_GRID[preset];
}

export function newLayoutId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

export function emptyLayoutPayload(preset: LayoutPreset): LayoutPayload {
  const count = layoutColumnCount(preset);
  return {
    columns: Array.from({ length: count }, (_, i) => ({
      id: newLayoutId(`c${i + 1}`),
      blocks: [],
    })),
  };
}

/** Escape macro delimiters inside JSON so BODY_MACRO_RE cannot close early. */
export function escapeLayoutJsonBody(json: string): string {
  return json.replace(/\{\{/g, '\\u007b\\u007b').replace(/\}\}/g, '\\u007d\\u007d');
}

export function unescapeLayoutJsonBody(body: string): string {
  return body.replace(/\\u007b\\u007b/gi, '{{').replace(/\\u007d\\u007d/gi, '}}');
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function containsNestedLayout(blocks: LayoutNestedBlock[]): boolean {
  for (const block of blocks) {
    if (block.type === 'layout') return true;
    const md = String(block.markdown ?? block.content ?? block.raw ?? '');
    if (/\{\{\s*layout\b/i.test(md)) return true;
  }
  return false;
}

export function validateLayoutPayload(
  preset: LayoutPreset,
  payload: unknown
): LayoutParseOk | LayoutParseErr {
  if (!isPlainObject(payload) || !Array.isArray(payload.columns)) {
    return { ok: false, reason: 'payload must be { columns: [] }' };
  }
  const expected = layoutColumnCount(preset);
  if (payload.columns.length !== expected) {
    return { ok: false, reason: `preset ${preset} expects ${expected} columns` };
  }
  const columns: LayoutColumn[] = [];
  for (const col of payload.columns) {
    if (!isPlainObject(col) || typeof col.id !== 'string' || !Array.isArray(col.blocks)) {
      return { ok: false, reason: 'invalid column shape' };
    }
    if (col.blocks.length > MAX_BLOCKS_PER_COLUMN) {
      return { ok: false, reason: 'too many blocks in column' };
    }
    const blocks = col.blocks as LayoutNestedBlock[];
    if (containsNestedLayout(blocks)) {
      return { ok: false, reason: 'nested layout is not allowed' };
    }
    columns.push({
      id: col.id,
      blocks: blocks.map((b) => ({
        ...b,
        id: typeof b.id === 'string' ? b.id : newLayoutId('b'),
        type: typeof b.type === 'string' ? b.type : 'text',
      })),
    });
  }
  return {
    ok: true,
    version: LAYOUT_VERSION,
    preset,
    payload: { columns },
  };
}

/**
 * NG-773-P6 — repair layout JSON corrupted by figure normalizers that inserted
 * raw newlines inside JSON string values (e.g. before `<figure`).
 */
export function escapeRawControlCharsInJsonStrings(json: string): string {
  let out = '';
  let inString = false;
  let escape = false;
  for (let i = 0; i < json.length; i += 1) {
    const ch = json[i];
    if (inString) {
      if (escape) {
        out += ch;
        escape = false;
        continue;
      }
      if (ch === '\\') {
        out += ch;
        escape = true;
        continue;
      }
      if (ch === '"') {
        inString = false;
        out += ch;
        continue;
      }
      if (ch === '\n') {
        out += '\\n';
        continue;
      }
      if (ch === '\r') {
        out += '\\r';
        continue;
      }
      if (ch === '\t') {
        out += '\\t';
        continue;
      }
      out += ch;
      continue;
    }
    if (ch === '"') inString = true;
    out += ch;
  }
  return out;
}

export function parseLayoutMacroBody(
  attributes: Record<string, string>,
  body: string
): LayoutParseOk | LayoutParseErr {
  const version = attributes.version ?? '';
  if (version !== LAYOUT_VERSION) {
    return { ok: false, reason: `unsupported layout version ${version || '(missing)'}` };
  }
  if (!isLayoutPreset(attributes.preset)) {
    return { ok: false, reason: `unsupported preset ${attributes.preset || '(missing)'}` };
  }
  const trimmed = body.trim();
  if (!trimmed || trimmed.length > MAX_JSON_CHARS) {
    return { ok: false, reason: 'layout body empty or too large' };
  }
  const unescaped = unescapeLayoutJsonBody(trimmed);
  let parsed: unknown;
  try {
    parsed = JSON.parse(unescaped);
  } catch {
    try {
      parsed = JSON.parse(escapeRawControlCharsInJsonStrings(unescaped));
    } catch {
      return { ok: false, reason: 'invalid layout JSON' };
    }
  }
  return validateLayoutPayload(attributes.preset, parsed);
}

export function serializeLayoutMacroBody(payload: LayoutPayload): string {
  const json = JSON.stringify(payload);
  return escapeLayoutJsonBody(json);
}

export function columnBlocksToMarkdown(blocks: LayoutNestedBlock[]): string {
  return blocks
    .map((block) => {
      if (typeof block.markdown === 'string') return block.markdown;
      if (typeof block.content === 'string') {
        if (block.type === 'heading') return `### ${block.content}`;
        if (block.type === 'callout') {
          return `{{callout type="info"}}\n${block.content}\n{{/callout}}`;
        }
        return block.content;
      }
      if (typeof block.raw === 'string') return block.raw;
      return '';
    })
    .filter(Boolean)
    .join('\n\n');
}

export function markdownToColumnBlocks(markdown: string): LayoutNestedBlock[] {
  const trimmed = markdown.trim();
  if (!trimmed) return [];
  return [
    {
      id: newLayoutId('b'),
      type: 'text',
      markdown: trimmed,
    },
  ];
}

export function createEmptyLayoutMacroMarkdown(preset: LayoutPreset = '50/50'): string {
  const payload = emptyLayoutPayload(preset);
  return `\n\n{{layout version="1" preset="${preset}"}}\n${serializeLayoutMacroBody(payload)}\n{{/layout}}\n\n`;
}

/** Wrap one section's Markdown into a multi-column layout (content lands in column 1). */
export function wrapMarkdownInLayoutPayload(
  markdown: string,
  preset: LayoutPreset
): LayoutPayload {
  const payload = emptyLayoutPayload(preset);
  payload.columns[0].blocks = markdownToColumnBlocks(markdown);
  return payload;
}

/** Flatten every column back to sequential Markdown (1-column / unwrap). */
export function layoutPayloadToMarkdown(payload: LayoutPayload): string {
  return payload.columns
    .map((col) => columnBlocksToMarkdown(col.blocks).trim())
    .filter(Boolean)
    .join('\n\n');
}

export function convertLayoutPreset(
  current: LayoutPayload,
  nextPreset: LayoutPreset
): LayoutPayload {
  const nextCount = layoutColumnCount(nextPreset);
  const existing = current.columns;
  if (nextCount === existing.length) {
    return {
      columns: existing.map((col, i) => ({
        id: col.id || newLayoutId(`c${i + 1}`),
        blocks: col.blocks,
      })),
    };
  }
  if (nextCount > existing.length) {
    const columns = [...existing];
    while (columns.length < nextCount) {
      columns.push({ id: newLayoutId(`c${columns.length + 1}`), blocks: [] });
    }
    return { columns };
  }
  // Contract: merge trailing columns into the last kept column (column-major order).
  const kept = existing.slice(0, nextCount).map((col) => ({ ...col, blocks: [...col.blocks] }));
  const overflow = existing.slice(nextCount);
  for (const col of overflow) {
    kept[kept.length - 1].blocks.push(...col.blocks);
  }
  return { columns: kept };
}
