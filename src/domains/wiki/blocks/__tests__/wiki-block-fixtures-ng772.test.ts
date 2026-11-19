import { readFileSync } from 'node:fs';
import { blocksToMarkdown } from '../wiki-block-serialize';
import { markdownToBlocks } from '../wiki-block-parse';
import {
  WIKI_SOFT_WARN_MARKDOWN_BYTES,
  markdownByteLength,
  normalizeWikiMarkdown,
} from '../../utils/normalize-wiki-markdown';
import {
  createSnapshot,
  editFirstTextParagraph,
  serializeCanonicalMarkdown,
} from '../../editor/wiki-editor-adapter';
import type { WikiBlock } from '../types';

/** Relative to the nogira-ui package root, where `npm test` runs. */
const FIXTURE_DIR = 'src/domains/wiki/blocks/__tests__/fixtures';

function readFixture(name: string): string {
  return readFileSync(`${FIXTURE_DIR}/${name}.md`, 'utf8');
}

type FixtureCase = {
  name: string;
  /** Block type signature, `macro:<type>` for macros. */
  signature: string;
  /** Expected canonical output when serialize intentionally differs from input. */
  canonical?: (input: string) => string;
};

const cases: FixtureCase[] = [
  {
    name: 'legacy-long',
    signature: 'text,table,text,code,text,image,text,separator,text',
  },
  {
    name: 'macro-catalog',
    signature: [
      'text', 'macro:toc', 'text', 'macro:child-pages', 'text', 'macro:attachments-list',
      'text', 'macro:activity-list', 'text', 'macro:callout', 'text', 'macro:callout',
      'text', 'macro:callout', 'text', 'macro:callout', 'text', 'macro:callout',
      'text', 'diagram', 'text', 'separator', 'text',
    ].join(','),
  },
  {
    name: 'unknown-macro',
    signature: 'text,macro:future-widget,text,macro:future-panel,text,macro:layout,text',
  },
  {
    name: 'atomic-tail',
    signature: 'text,macro:callout,text,diagram,text,image,text,macro:attachments-list,text',
  },
  {
    name: 'mcp-written',
    signature: 'text,separator,text,macro:toc,text,macro:child-pages,text,macro:callout,text',
    canonical: (input) => input.replace('\n***\n', '\n---\n'),
  },
  {
    name: 'unsafe-paste',
    signature: 'text',
  },
];

function signatureOf(blocks: WikiBlock[]): string {
  return blocks
    .map((block) => (block.type === 'macro' ? `macro:${block.macroType}` : block.type))
    .join(',');
}

function buildLargePage(): string {
  const section = readFixture('legacy-long');
  const parts: string[] = [];
  let index = 0;
  while (markdownByteLength(parts.join('\n')) < WIKI_SOFT_WARN_MARKDOWN_BYTES + 10 * 1024) {
    parts.push(section.replace('# Identity platform architecture', `## Section ${index}`));
    index += 1;
  }
  return parts.join('\n');
}

function check(failures: string[], name: string, condition: boolean, detail: string) {
  if (!condition) failures.push(`${name}: ${detail}`);
}

export function runWikiBlockFixturesNg772() {
  const failures: string[] = [];

  for (const item of cases) {
    const markdown = readFixture(item.name);
    const blocks = markdownToBlocks(markdown);
    const signature = signatureOf(blocks);
    const expected = item.canonical ? item.canonical(markdown) : markdown;
    check(failures, item.name, signature === item.signature, `signature ${signature}`);
    check(
      failures,
      item.name,
      blocksToMarkdown(blocks) === expected,
      'parse → serialize drifted from the expected canonical form'
    );

    const normalized = normalizeWikiMarkdown(markdown);
    check(failures, item.name, normalized === expected, `normalize output drifted:\n${normalized}`);
    check(
      failures,
      item.name,
      normalizeWikiMarkdown(normalized) === normalized,
      'normalize is not idempotent'
    );
  }

  const large = buildLargePage();
  const started = performance.now();
  const largeBlocks = markdownToBlocks(large);
  const largeOut = blocksToMarkdown(largeBlocks);
  const elapsedMs = performance.now() - started;
  check(failures, 'large-page', largeOut === large, 'parse → serialize is not byte-identical');
  check(
    failures,
    'large-page',
    markdownByteLength(large) >= WIKI_SOFT_WARN_MARKDOWN_BYTES,
    'generated page is below the soft warning size'
  );
  console.log(
    `[ng772-p0] large-page bytes=${markdownByteLength(large)} blocks=${largeBlocks.length} parse+serialize=${elapsedMs.toFixed(1)}ms`
  );

  // NG-772-P1 — adapter edit leaves non-text tokens intact
  {
    let id = 0;
    const nextId = () => `fix-p1-${id++}`;
    const markdown = readFixture('unknown-macro');
    const snap = createSnapshot(markdown, nextId);
    const edited = editFirstTextParagraph(
      snap,
      `${(snap.blocks.find((b) => b.type === 'text') as { markdown: string }).markdown}\nP1`,
      nextId
    );
    const out = serializeCanonicalMarkdown(edited.snapshot.blocks);
    check(failures, 'adapter-unknown-macro', out.includes('P1'), 'marker missing');
    check(
      failures,
      'adapter-unknown-macro',
      out.includes('{{future-widget') && out.includes('{{layout version="2"'),
      'unknown macros lost after adapter edit'
    );
  }

  if (failures.length > 0) {
    throw new Error(failures.join('\n\n'));
  }
}

runWikiBlockFixturesNg772();
