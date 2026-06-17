import { blocksToMarkdown } from '../../blocks/wiki-block-serialize';
import { markdownToBlocks } from '../../blocks/wiki-block-parse';
import { normalizeWikiMarkdown } from '../normalize-wiki-markdown';
import { canonicalizeWikiHorizontalRules } from '../wiki-horizontal-rule';

function assertEqual(actual: string, expected: string, label: string) {
  if (actual !== expected) {
    throw new Error(
      [`Assertion failed: ${label}`, 'Expected:', expected, 'Actual:', actual].join('\n'),
    );
  }
}

assertEqual(
  canonicalizeWikiHorizontalRules('Before\n\n***\n\nAfter'),
  'Before\n\n---\n\nAfter',
  'standalone asterisk HR',
);

assertEqual(
  canonicalizeWikiHorizontalRules('Before\n\n___\n\nAfter'),
  'Before\n\n---\n\nAfter',
  'standalone underscore HR',
);

assertEqual(
  canonicalizeWikiHorizontalRules('```\n***\n```\n\n***'),
  '```\n***\n```\n\n---',
  'skips HR inside code fences',
);

assertEqual(
  normalizeWikiMarkdown('Line\n\n***\n\nNext\n'),
  'Line\n\n---\n\nNext\n',
  'normalizeWikiMarkdown canonicalizes HR',
);

assertEqual(
  normalizeWikiMarkdown('Keep **bold** and *italic*'),
  'Keep **bold** and *italic*\n',
  'does not touch emphasis asterisks',
);

const parsed = markdownToBlocks('A\n\n***\n\nB');
if (parsed[1]?.type !== 'separator') {
  throw new Error('Expected middle block to be separator');
}
assertEqual(blocksToMarkdown(parsed), 'A\n\n---\n\nB', 'block roundtrip emits ---');

console.log('wiki-separator-canonicalize: ok');
