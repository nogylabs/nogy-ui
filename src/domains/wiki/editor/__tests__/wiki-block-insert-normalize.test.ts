import { formatCanonicalImageBlock } from '../../../../shared/rich-document/serializer/format-canonical-image-block';
import { markdownToBlocks } from '../../blocks/wiki-block-parse';
import {
  collapseAdjacentEmptyTextBlocks,
  stripWhitespaceTextFromInsertion,
} from '../wiki-block-insert-normalize';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

const raw = formatCanonicalImageBlock({
  src: '/api/wiki/attachments/00000000-0000-4000-8000-000000000001/download?variant=preview',
  alt: 'shot.png',
  width: 600,
  align: 'center',
});

const parsed = markdownToBlocks(raw);
assert(
  parsed.some((b) => b.type === 'image'),
  'figure markdown should parse an image block'
);
assert(
  parsed.some((b) => b.type === 'text' && b.markdown.trim() === ''),
  'figure markdown with surrounding newlines should include whitespace text (bug #4 source)'
);

const cleaned = stripWhitespaceTextFromInsertion(parsed);
assert(cleaned.length === 1 && cleaned[0]?.type === 'image', 'strip leaves only the image');

const stacked = collapseAdjacentEmptyTextBlocks([
  { id: 't1', position: 0, type: 'text', markdown: 'hi' },
  { id: 'img', position: 1, type: 'image', src: '/x', alt: 'a', width: 100, align: 'center' },
  { id: 'e1', position: 2, type: 'text', markdown: '' },
  { id: 'e2', position: 3, type: 'text', markdown: '\n' },
  { id: 'e3', position: 4, type: 'text', markdown: '  ' },
]);
assert(stacked.length === 3, 'collapse adjacent empties to one');
assert(stacked[2]?.type === 'text' && stacked[2].markdown.trim() === '', 'keep one trailing empty');

console.log('wiki-block-insert-normalize: ok');
