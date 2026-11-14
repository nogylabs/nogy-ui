import { formatCanonicalImageBlock } from '../../../../shared/rich-document/serializer/format-canonical-image-block';
import { createEmptyLayoutMacroMarkdown } from '../../blocks/layout/wiki-layout-contract';
import { markdownToBlocks } from '../../blocks/wiki-block-parse';
import { blocksToMarkdown } from '../../blocks/wiki-block-serialize';
import {
  cloneWikiBlocksViaMarkdown,
  extractWikiBlocksMarkdownFromHtml,
  parseWikiBlocksClipboardJson,
  serializeWikiBlocksClipboardJson,
  wikiBlocksClipboardHtml,
} from '../wiki-internal-clipboard';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

let n = 0;
const nextId = () => `clone-${n++}`;

const figure = formatCanonicalImageBlock({
  src: '/api/wiki/attachments/00000000-0000-4000-8000-000000000099/download?variant=preview',
  alt: 'shot.png',
  width: 600,
  align: 'center',
});

const md = [
  '## Hello',
  '',
  '```ts',
  'const x = 1;',
  '```',
  '',
  '| A | B |',
  '| --- | --- |',
  '| 1 | 2 |',
  '',
  '---',
  '',
  figure.trim(),
].join('\n');

const blocks = markdownToBlocks(md);
assert(blocks.length >= 4, 'fixture yields multiple blocks');

const json = serializeWikiBlocksClipboardJson(blocks);
const parsed = parseWikiBlocksClipboardJson(json);
assert(parsed?.markdown.includes('## Hello'), 'json payload keeps markdown');
assert(parsed?.markdown.includes('```ts'), 'json payload keeps code fence');

const html = wikiBlocksClipboardHtml(parsed!.markdown);
const fromHtml = extractWikiBlocksMarkdownFromHtml(html);
assert(fromHtml?.includes('| A | B |'), 'html marker round-trips table');

n = 0;
const clones = cloneWikiBlocksViaMarkdown(blocks, nextId);
assert(clones.length >= 4, 'clone keeps substantive blocks');
assert(clones.every((b) => b.id.startsWith('clone-')), 'clone regenerates ids');
assert(
  blocksToMarkdown(clones).includes('const x = 1'),
  'clone preserves code body'
);
assert(blocksToMarkdown(clones).includes('## Hello'), 'clone preserves heading');

const layoutBlocks = markdownToBlocks(createEmptyLayoutMacroMarkdown('50/50'));
assert(layoutBlocks.some((b) => b.type === 'macro'), 'layout parses as macro');
const layoutClones = cloneWikiBlocksViaMarkdown(layoutBlocks, nextId);
assert(
  blocksToMarkdown(layoutClones).includes('50/50'),
  'layout clone keeps preset'
);

console.log('wiki-internal-clipboard: ok');
