import {
  markdownSelectionStartOffset,
  selectionStartOffset,
} from '../editor-selection-offset';

function assertEqual(actual: number, expected: number, name: string) {
  if (actual !== expected) {
    throw new Error(`${name}: expected ${expected}, got ${actual}`);
  }
}

const headingBlock = '## sample\n\n### text1\n\n### text2\n\n### text3';

// Blank line between text1 and text2 — markdown line 5 col 1.
const betweenText1Text2: [[number, number], [number, number]] = [[5, 1], [5, 1]];

assertEqual(
  selectionStartOffset(headingBlock, betweenText1Text2),
  22,
  'line/col offset on blank line after ### text1',
);

const splitAt22 = headingBlock.slice(0, 22);
if (!splitAt22.endsWith('### text1\n\n')) {
  throw new Error(`split must end after text1 blank line, got: ${JSON.stringify(splitAt22)}`);
}

// P20-A failure mode: flat PM index used as markdown offset.
const pmWrong = 13;
if (!headingBlock.slice(0, pmWrong).endsWith('##')) {
  throw new Error('sanity: PM offset 13 reproduces ## | # text1 corruption');
}

// Without Toast wwEditor+convertor bridge, flat selection must not be used in WYSIWYG callers.
assertEqual(
  selectionStartOffset(headingBlock, [pmWrong, pmWrong]),
  pmWrong,
  'raw flat offset (markdown-tab/textarea only)',
);

const strikeCode = '~~dasads~~\n`fsfdsf`';
const strikeLineEnd = '~~dasads~~'.length;
assertEqual(
  selectionStartOffset(strikeCode, [strikeLineEnd, strikeLineEnd]),
  strikeLineEnd,
  'explicit markdown flat offset',
);

// WYSIWYG bridge absent → falls back to line/col or flat (callers must pass bridge in prod).
assertEqual(
  markdownSelectionStartOffset(headingBlock, betweenText1Text2, null),
  22,
  'markdown line/col without bridge',
);

console.log('editor-selection-offset: ok');
