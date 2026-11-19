import {
  createEmptyLayoutMacroMarkdown,
  escapeLayoutJsonBody,
  parseLayoutMacroBody,
  serializeLayoutMacroBody,
  convertLayoutPreset,
  emptyLayoutPayload,
  layoutGridTemplate,
  layoutPayloadToMarkdown,
  markdownToColumnBlocks,
  parseLayoutRatio,
  wrapMarkdownInLayoutPayload,
} from '../wiki-layout-contract';
import { formatCanonicalImageBlock } from '../../../../../shared/rich-document/serializer/format-canonical-image-block';
import { ensureFigureBlockSpacing } from '../../../../../shared/rich-document/serializer/image-markdown-helpers';
import { normalizeWikiMarkdown } from '../../../utils/normalize-wiki-markdown';
function assert(cond: unknown, msg: string) {
  if (!cond) throw new Error(msg);
}

const empty = createEmptyLayoutMacroMarkdown('50/50');
assert(empty.includes('{{layout version="1" preset="50/50"}}'), 'open token');
assert(empty.includes('{{/layout}}'), 'close token');
assert(escapeLayoutJsonBody('{{x}}').includes('\\u007b\\u007b'), 'escape helper');

const emptyBody = serializeLayoutMacroBody(emptyLayoutPayload('50/50'));
const parsed = parseLayoutMacroBody({ version: '1', preset: '50/50' }, `\n${emptyBody}\n`);
assert(parsed.ok, 'parse empty layout');
if (parsed.ok) {
  assert(parsed.payload.columns.length === 2, 'two columns');
  const again = parseLayoutMacroBody(
    { version: '1', preset: '50/50' },
    `\n${serializeLayoutMacroBody(parsed.payload)}\n`
  );
  assert(again.ok, 'reparse serialized');
}

const braces = serializeLayoutMacroBody({
  columns: [
    { id: 'c1', blocks: [{ id: 'b1', type: 'text', markdown: 'Has {{toc}} inside' }] },
    { id: 'c2', blocks: [] },
  ],
});
assert(!braces.includes('{{'), 'no raw open braces in body');
assert(!braces.includes('}}'), 'no raw close braces in body');
const bracedParse = parseLayoutMacroBody({ version: '1', preset: '50/50' }, braces);
assert(bracedParse.ok, 'parse escaped braces');
if (bracedParse.ok) {
  assert(
    String(bracedParse.payload.columns[0].blocks[0].markdown).includes('{{toc}}'),
    'restores braces'
  );
}

const nested = parseLayoutMacroBody(
  { version: '1', preset: '50/50' },
  JSON.stringify({
    columns: [
      { id: 'c1', blocks: [{ id: 'b1', type: 'layout', content: 'nope' }] },
      { id: 'c2', blocks: [] },
    ],
  })
);
assert(!nested.ok, 'rejects nested layout type');

const merged = convertLayoutPreset(emptyLayoutPayload('33/33/33'), '50/50');
assert(merged.columns.length === 2, 'contract to two columns');

const unknownV2 = parseLayoutMacroBody(
  { version: '2', preset: '25/75' },
  '\n{"columns":[]}\n'
);
assert(!unknownV2.ok, 'v2 remains unsupported by contract');

const { markdownToBlocks } = await import('../../wiki-block-parse');
const { blocksToMarkdown } = await import('../../wiki-block-serialize');
const fixture = `# X\n\n{{layout version="2" preset="25/75"}}\n{"columns":[]}\n{{/layout}}\n\nTail\n`;
const out = blocksToMarkdown(markdownToBlocks(fixture));
assert(out.includes('{{layout version="2" preset="25/75"}}'), 'v2 open preserved via registry');
assert(out.includes('{"columns":[]}'), 'v2 body preserved via registry');

// NG-772-P7 — 2-column ratio attribute
assert(parseLayoutRatio('50/50', '40') === 40, 'ratio parsed for 2 columns');
assert(parseLayoutRatio('33/33/33', '40') === null, 'ratio ignored for 3 columns');
assert(parseLayoutRatio('50/50', '95') === null, 'ratio out of range ignored');
assert(parseLayoutRatio('50/50', undefined) === null, 'missing ratio');
assert(layoutGridTemplate('50/50', 40).includes('40fr'), 'ratio grid');
assert(layoutGridTemplate('50/50') === 'minmax(0,1fr) minmax(0,1fr)', 'preset grid unchanged');

const ratioMd = `{{layout version="1" preset="50/50" ratio="35"}}\n${emptyBody}\n{{/layout}}\n`;
const ratioOut = blocksToMarkdown(markdownToBlocks(ratioMd));
assert(ratioOut.includes('ratio="35"'), 'ratio round-trips');
const noRatioOut = blocksToMarkdown(markdownToBlocks(empty));
assert(!noRatioOut.includes('ratio='), 'v1 without ratio stays unchanged');

// NG-772-P7 — wrap one section, then unwrap back
const wrapped = wrapMarkdownInLayoutPayload('Hello {{toc}}', '33/33/33');
assert(wrapped.columns.length === 3, 'wrap creates preset columns');
assert(String(wrapped.columns[0].blocks[0].markdown) === 'Hello {{toc}}', 'content in column 1');
assert(wrapped.columns[1].blocks.length === 0, 'other columns empty');
const filled = {
  columns: [
    { id: 'a', blocks: markdownToColumnBlocks('Left') },
    { id: 'b', blocks: markdownToColumnBlocks('Right') },
  ],
};
assert(layoutPayloadToMarkdown(filled) === 'Left\n\nRight', 'unwrap keeps column order');
assert(layoutPayloadToMarkdown(emptyLayoutPayload('50/50')) === '', 'unwrap empty layout');

// NG-773-P6 — figure inside column survives normalizeWikiMarkdown; corrupt body repairs
{
  const figure = formatCanonicalImageBlock({
    src: '/api/wiki/attachments/x/download?variant=preview',
    alt: 'img',
    width: 700,
    align: 'center',
  });
  const withImage = {
    columns: [
      { id: 'c1', blocks: markdownToColumnBlocks(`Sample Image${figure}`) },
      { id: 'c2', blocks: markdownToColumnBlocks('Free text') },
    ],
  };
  const page = `{{layout version="1" preset="50/50"}}\n${serializeLayoutMacroBody(withImage)}\n{{/layout}}\n`;
  const normalized = normalizeWikiMarkdown(page);
  const bodyMatch = normalized.match(/\{\{layout[^}]*\}\}([\s\S]*?)\{\{\/layout\}\}/);
  assert(bodyMatch, 'layout still present after normalize');
  const afterNorm = parseLayoutMacroBody({ version: '1', preset: '50/50' }, bodyMatch![1]);
  assert(afterNorm.ok, 'layout+figure still valid after normalizeWikiMarkdown');

  const corrupted = ensureFigureBlockSpacing(page);
  const corruptMatch = corrupted.match(/\{\{layout[^}]*\}\}([\s\S]*?)\{\{\/layout\}\}/);
  assert(corruptMatch, 'corrupt fixture still has layout');
  const brokenDirect = (() => {
    try {
      JSON.parse(corruptMatch![1].trim());
      return false;
    } catch {
      return true;
    }
  })();
  assert(brokenDirect, 'ensureFigureBlockSpacing alone would break JSON');
  const repaired = parseLayoutMacroBody({ version: '1', preset: '50/50' }, corruptMatch![1]);
  assert(repaired.ok, 'parseLayoutMacroBody repairs raw newlines in JSON strings');
}

console.log('wiki-layout-contract: ok');
