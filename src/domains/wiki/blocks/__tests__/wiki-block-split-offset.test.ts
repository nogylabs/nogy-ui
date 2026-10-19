import { blocksToMarkdown } from '../wiki-block-serialize';
import { splitMarkdownAtOffset } from '../../../../shared/rich-document/editor/block-insert-split';
import { selectionStartOffset } from '../../../../shared/rich-document/editor/editor-selection-offset';
import type { WikiBlock } from '../types';

function assertEqual(actual: string, expected: string, name: string) {
  if (actual !== expected) {
    throw new Error(
      [`Fixture failed: ${name}`, 'Expected:', expected, 'Actual:', actual].join('\n')
    );
  }
}

function simulateBlockInsertSplit(
  markdown: string,
  offset: number,
  insertion: WikiBlock[],
): WikiBlock[] {
  const split = splitMarkdownAtOffset(markdown, offset);
  const blocks: WikiBlock[] = [];
  if (split.before.length > 0 || split.before.trim().length > 0) {
    blocks.push({ id: 'before', position: 0, type: 'text', markdown: split.before });
  }
  blocks.push(...insertion);
  blocks.push({ id: 'after', position: 0, type: 'text', markdown: split.after });
  return blocks;
}

function roundTripAfterSeparatorRemoval(blocks: WikiBlock[]): string {
  const textParts = blocks
    .filter((block) => block.type === 'text')
    .map((block) => (block.type === 'text' ? block.markdown : ''));
  return textParts.join('');
}

const splitCases = [
  {
    name: 'blank line between paragraphs preserves both sides',
    markdown: 'text1\n\ntext2',
    offset: 7,
    expectedBefore: 'text1\n\n',
    expectedAfter: 'text2',
  },
  {
    name: 'abc/def boundary',
    markdown: 'abc\ndef',
    offset: 4,
    expectedBefore: 'abc\n',
    expectedAfter: 'def',
  },
  {
    name: 'slash trigger stripped without consuming next paragraph',
    markdown: 'text1\n\n/separator',
    offset: 17,
    expectedBefore: 'text1\n\n',
    expectedAfter: '',
  },
];

for (const item of splitCases) {
  const split = splitMarkdownAtOffset(item.markdown, item.offset);
  assertEqual(split.before, item.expectedBefore, `${item.name} (before)`);
  assertEqual(split.after, item.expectedAfter, `${item.name} (after)`);
}

const correctSplit = splitMarkdownAtOffset('text1\n\ntext2', 7);
assertEqual(correctSplit.before, 'text1\n\n', 'correct offset before');
assertEqual(correctSplit.after, 'text2', 'correct offset after');

const wrongOffsetSplit = splitMarkdownAtOffset('text1\n\ntext2', 8);
assertEqual(wrongOffsetSplit.before, 'text1\n\nt', 'off-by-one failure mode (before)');
assertEqual(wrongOffsetSplit.after, 'ext2', 'off-by-one failure mode (after)');

const roundTripInput = 'abc\ndef';
const roundTripBlocks = simulateBlockInsertSplit(roundTripInput, 4, [
  { id: 'sep', position: 0, type: 'separator' },
]);
assertEqual(
  roundTripAfterSeparatorRemoval(roundTripBlocks),
  roundTripInput,
  'exact round-trip after separator removal'
);

const insertionMatrix: Array<{ name: string; insertion: WikiBlock[] }> = [
  { name: 'Separator', insertion: [{ id: 'sep', position: 0, type: 'separator' }] },
  {
    name: 'TOC macro',
    insertion: [{ id: 'm1', position: 0, type: 'macro', macroType: 'toc', attributes: {} }],
  },
  {
    name: 'Image',
    insertion: [
      {
        id: 'img',
        position: 0,
        type: 'image',
        src: '/api/wiki/attachments/x/download',
        alt: 'img',
      },
    ],
  },
  {
    name: 'Callout',
    insertion: [
      {
        id: 'c1',
        position: 0,
        type: 'macro',
        macroType: 'callout',
        attributes: { type: 'info' },
        body: 'Note',
      },
    ],
  },
  {
    name: 'Child pages',
    insertion: [
      {
        id: 'cp',
        position: 0,
        type: 'macro',
        macroType: 'child-pages',
        attributes: {},
      },
    ],
  },
];

const matrixInput = 'alpha\n\nbeta';
const matrixOffset = 7;

for (const item of insertionMatrix) {
  const blocks = simulateBlockInsertSplit(matrixInput, matrixOffset, item.insertion);
  assertEqual(
    roundTripAfterSeparatorRemoval(
      blocks.filter((block) => block.type !== 'separator'),
    ),
    matrixInput,
    `${item.name} preserve round-trip`
  );
  const serialized = blocksToMarkdown(blocks);
  if (!serialized.includes('alpha') || !serialized.includes('beta')) {
    throw new Error(`${item.name} serialized markdown lost paragraph text`);
  }
}

// P19-E — formatted markdown must split on markdown indices, not PM visible-text length.
const strikeCode = '~~dasads~~\n`fsfdsf`';
const strikeLineEnd = '~~dasads~~'.length;
assertEqual(
  splitMarkdownAtOffset(strikeCode, strikeLineEnd).before,
  '~~dasads~~',
  'strikethrough line intact (before)',
);
assertEqual(
  splitMarkdownAtOffset(strikeCode, strikeLineEnd).after,
  '\n`fsfdsf`',
  'strikethrough line intact (after)',
);

const pmVisibleWrongOffset = 'dasads'.length;
const corruptedStrike = splitMarkdownAtOffset(strikeCode, pmVisibleWrongOffset);
if (corruptedStrike.before === '~~dasads~~') {
  throw new Error('PM visible-text offset must not preserve strike delimiters');
}

const italicCode = '*italic*\n`code`';
const italicLineEnd = '*italic*'.length;
assertEqual(
  splitMarkdownAtOffset(italicCode, italicLineEnd).before,
  '*italic*',
  'italic line intact (before)',
);
assertEqual(
  splitMarkdownAtOffset(italicCode, italicLineEnd).after,
  '\n`code`',
  'italic line intact (after)',
);

const boldLink = '**bold**\n[link](https://example.com)';
const boldLineEnd = '**bold**'.length;
assertEqual(
  splitMarkdownAtOffset(boldLink, boldLineEnd).before,
  '**bold**',
  'bold line intact (before)',
);
assertEqual(
  splitMarkdownAtOffset(boldLink, boldLineEnd).after,
  '\n[link](https://example.com)',
  'bold line intact (after)',
);

for (const item of [
  { name: 'strike+code', markdown: strikeCode, offset: strikeLineEnd },
  { name: 'italic+code', markdown: italicCode, offset: italicLineEnd },
  { name: 'bold+link', markdown: boldLink, offset: boldLineEnd },
] as const) {
  const blocks = simulateBlockInsertSplit(item.markdown, item.offset, [
    { id: 'sep', position: 0, type: 'separator' },
  ]);
  assertEqual(
    roundTripAfterSeparatorRemoval(blocks),
    item.markdown,
    `${item.name} formatted round-trip`,
  );
}

// P20 — heading block: blank line between text1 and text2 must not split inside heading.
const headingBlock = '## sample\n\n### text1\n\n### text2\n\n### text3';
const headingSplitOffset = 22;
assertEqual(
  splitMarkdownAtOffset(headingBlock, headingSplitOffset).before,
  '## sample\n\n### text1\n\n',
  'heading blank-line split (before)',
);
assertEqual(
  splitMarkdownAtOffset(headingBlock, headingSplitOffset).after,
  '### text2\n\n### text3',
  'heading blank-line split (after)',
);

const flatOffset = selectionStartOffset(strikeCode, [strikeLineEnd, strikeLineEnd]);
if (flatOffset !== strikeLineEnd) {
  throw new Error(
    `flat Toast selection maps to markdown offset: expected ${strikeLineEnd}, got ${flatOffset}`,
  );
}

console.log('wiki-block-split-offset: ok');
