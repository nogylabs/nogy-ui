import { blocksToMarkdown } from '../../wiki-block-serialize';
import { markdownToBlocks } from '../../wiki-block-parse';
import type { TableBlock } from '../../types';
import {
  createEmptyTable,
  deleteColumn,
  deleteRow,
  findGfmTable,
  inlineCellHtml,
  insertColumn,
  insertRow,
  moveColumn,
  moveRow,
  setColumnAlign,
  setHeaderColumn,
  setHeaderRow,
  tableToMarkdown,
  type TableData,
} from '../wiki-table-model';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

function eq(actual: unknown, expected: unknown, message: string) {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a !== e) throw new Error(`${message}\n  expected ${e}\n  actual   ${a}`);
}

const basic = '| A | B |\n| --- | :---: |\n| 1 | 2 |\n| 3 | x \\| y |';

{
  const match = findGfmTable(basic, 0);
  assert(match, 'basic table found');
  eq(match.data.rows, [['A', 'B'], ['1', '2'], ['3', 'x | y']], 'rows parsed, pipe unescaped');
  eq(match.data.align, [null, 'center'], 'align parsed');
  eq(match.end, basic.length, 'table end');
}

{
  const md = `Intro\n\n${basic}\n\nAfter`;
  const blocks = markdownToBlocks(md);
  eq(blocks.map((b) => b.type), ['text', 'table', 'text'], 'table splits from text');
  eq(blocksToMarkdown(blocks), md, 'untouched table round-trips byte-identical');
}

{
  const blocks = markdownToBlocks(`Intro\n\n${basic}\n\nAfter`).map((block) =>
    block.type === 'text' ? { ...block, markdown: block.markdown.trim() } : block
  );
  eq(
    blocksToMarkdown(blocks),
    `Intro\n\n${basic}\n\nAfter`,
    'blank lines restored around a table when text blocks lose them'
  );
}

{
  const md = 'Paragraph line\n| not | a table |\n| --- | --- |';
  eq(markdownToBlocks(md).map((b) => b.type), ['text'], 'table glued to a paragraph stays text');
}

{
  const md = '```\n| a | b |\n| - | - |\n```';
  eq(markdownToBlocks(md).map((b) => b.type), ['code'], 'table inside a code fence stays code');
}

{
  const md = '<!-- ng-table header-row="off" header-column="on" -->\n| A | B |\n| --- | --- |\n| 1 | 2 |';
  const blocks = markdownToBlocks(md);
  eq(blocks.map((b) => b.type), ['table'], 'comment belongs to the table block');
  const table = blocks[0] as TableBlock;
  eq([table.headerRow, table.headerColumn], [false, true], 'flags parsed');
  eq(blocksToMarkdown(blocks), md, 'flagged table round-trips');
}

{
  const data = createEmptyTable(2, 2);
  eq(tableToMarkdown(data), '|  |  |\n| --- | --- |\n|  |  |', 'empty table markdown');
  const reparsed = findGfmTable(tableToMarkdown(data), 0);
  eq(reparsed?.data.rows, data.rows, 'empty table re-parses');
}

{
  const data: TableData = {
    rows: [['A', 'B', 'C'], ['1', '2', '3'], ['4', '5', '6']],
    align: [null, null, 'right'],
    headerRow: true,
    headerColumn: false,
  };
  eq(insertColumn(data, 1).rows[0], ['A', '', 'B', 'C'], 'insert column');
  eq(insertColumn(data, 1).align, [null, null, null, 'right'], 'insert column align');
  eq(deleteColumn(data, 2).rows[1], ['1', '2'], 'delete column');
  eq(moveColumn(data, 2, -1).rows[0], ['A', 'C', 'B'], 'move column left');
  eq(moveColumn(data, 2, -1).align, [null, 'right', null], 'move column keeps align');
  eq(moveColumn(data, 2, 1), data, 'move past edge is a no-op');
  eq(insertRow(data, 1).rows.map((r) => r[0]), ['A', '', '1', '4'], 'insert row');
  eq(deleteRow(data, 1).rows.map((r) => r[0]), ['A', '4'], 'delete row');
  eq(moveRow(data, 2, -1).rows.map((r) => r[0]), ['A', '4', '1'], 'move row up');
  const headerRow = setHeaderRow({ ...data, headerRow: false }, 2);
  eq([headerRow.rows[0][0], headerRow.headerRow], ['4', true], 'set header row');
  const headerCol = setHeaderColumn(data, 2);
  eq([headerCol.rows[0], headerCol.headerColumn], [['C', 'A', 'B'], true], 'set header column');
  eq(setColumnAlign(data, 0, 'center').align[0], 'center', 'align column');
  eq(deleteColumn(createEmptyTable(2, 1), 0).rows[0].length, 1, 'last column kept');
  eq(deleteRow(createEmptyTable(1, 2), 0).rows.length, 1, 'last row kept');
}

{
  const edited = tableToMarkdown({ ...createEmptyTable(1, 1), rows: [['a | b\nc']] });
  eq(edited.split('\n')[0], '| a \\| b<br>c |', 'cell pipes and newlines escaped');
}

{
  eq(inlineCellHtml('**bold** and `a|b`'), '<strong>bold</strong> and <code>a|b</code>', 'inline bold + code');
  eq(inlineCellHtml('<script>x</script>'), '&lt;script&gt;x&lt;/script&gt;', 'html escaped');
  eq(inlineCellHtml('a<br>b'), 'a<br>b', 'br kept');
  eq(
    inlineCellHtml('[x](javascript:alert(1))'),
    '[x](javascript:alert(1))',
    'unsafe link not linked'
  );
  assert(inlineCellHtml('[x](https://a.b)').startsWith('<a href="https://a.b"'), 'safe link');
}

console.log('wiki-table-model: ok');
