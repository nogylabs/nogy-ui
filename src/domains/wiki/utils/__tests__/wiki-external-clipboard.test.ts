import {
  applyTablePasteAt,
  classifyWikiClipboard,
  extractWikiImageFromHtml,
  htmlTableToTableData,
  looksLikeTsv,
  tsvToTableData,
} from '../wiki-external-clipboard';

function assert(cond: unknown, msg: string) {
  if (!cond) throw new Error(msg);
}

assert(looksLikeTsv('a\tb\nc\td'), 'tsv detect');
assert(!looksLikeTsv('hello world'), 'not tsv');
assert(!looksLikeTsv('a\tb'), 'single row not table');

const tsv = tsvToTableData('Name\tAge\nAda\t36\nBob\t41');
assert(tsv && tsv.rows.length === 3 && tsv.rows[1][0] === 'Ada', 'tsv parse');

const html = htmlTableToTableData(
  '<table><tr><th>A</th><th>B</th></tr><tr><td>1</td><td>2</td></tr></table>'
);
assert(html && html.rows[0][0] === 'A' && html.rows[1][1] === '2', 'html table parse');

const expanded = applyTablePasteAt(
  {
    rows: [
      ['', ''],
      ['', ''],
    ],
    align: [null, null],
    headerRow: true,
    headerColumn: false,
  },
  {
    rows: [
      ['x', 'y', 'z'],
      ['1', '2', '3'],
    ],
    align: [null, null, null],
    headerRow: true,
    headerColumn: false,
  },
  0,
  0
);
assert(expanded.rows.length === 2 && expanded.rows[0].length === 3, 'paste expands cols');
assert(expanded.rows[1][2] === '3', 'paste fills cells');

// DataTransfer is not available in plain node — exercise extract via classify with a stub.
const stub = {
  files: [] as File[],
  items: [] as DataTransferItem[],
  getData(type: string) {
    if (type === 'text/plain') return 'A\tB\nC\tD';
    return '';
  },
} as unknown as DataTransfer;
const classified = classifyWikiClipboard(stub);
assert(classified.kind === 'table' && classified.table?.rows[1][1] === 'D', 'classify tsv');

const wikiHtml = `<figure class="wiki-block wiki-image-block nogira-img-align-center"><img data-wiki-persist-src="/api/wiki/attachments/7213c9d1-18d1-481f-83e8-dcc3b7077b07/download?variant=preview" alt="shot.png" width="800" /></figure>`;
const wikiImg = extractWikiImageFromHtml(wikiHtml);
assert(wikiImg?.src.includes('7213c9d1') && wikiImg.align === 'center', 'extract wiki image');

const excelLike = {
  files: [] as File[],
  items: [
    {
      kind: 'file',
      type: 'image/png',
      getAsFile: () => new File([new Uint8Array([1])], 'clip.png', { type: 'image/png' }),
    },
  ],
  getData(type: string) {
    if (type === 'text/html') {
      return '<html><body><table><tr><td>A</td><td>B</td></tr><tr><td>1</td><td>2</td></tr></table></body></html>';
    }
    return '';
  },
} as unknown as DataTransfer;
const excelClassified = classifyWikiClipboard(excelLike);
assert(excelClassified.kind === 'table', 'excel bitmap must not beat HTML table');

console.log('wiki-external-clipboard: ok');
