import { readFileSync } from 'node:fs';
import {
  createSnapshot,
  deleteBlock,
  duplicateBlock,
  editFirstTextParagraph,
  flushActiveText,
  insertBlocks,
  isDirty,
  markClean,
  moveBlock,
  moveBlockToColumn,
  serializeCanonicalMarkdown,
} from '../wiki-editor-adapter';
import { blocksToMarkdown } from '../../blocks/wiki-block-serialize';
import { markdownToBlocks } from '../../blocks/wiki-block-parse';

const FIXTURE_DIR = 'src/domains/wiki/blocks/__tests__/fixtures';

function nextIdFactory() {
  let n = 0;
  return () => `adapter-test-${n++}`;
}

function assert(condition: boolean, message: string) {
  if (!condition) throw new Error(message);
}

export function runWikiEditorAdapterTests() {
  const nextId = nextIdFactory();

  // insert / delete / move are deterministic
  {
    let snap = createSnapshot('Hello\n\nWorld\n', nextId);
    const sep = { id: nextId(), position: 0, type: 'separator' as const };
    const inserted = insertBlocks(snap, [sep], nextId);
    assert(inserted.status === 'ok', 'insert should succeed');
    snap = inserted.snapshot;
    assert(
      snap.blocks.some((b) => b.type === 'separator'),
      'separator present after insert'
    );
    const moved = moveBlock(snap, sep.id, 0);
    assert(moved.status === 'ok' && moved.snapshot.blocks[0].id === sep.id, 'move to index 0');
    const deleted = deleteBlock(moved.snapshot, sep.id, nextId);
    assert(deleted.status === 'ok', 'delete should succeed');
    assert(
      !deleted.snapshot.blocks.some((b) => b.id === sep.id),
      'separator removed'
    );
  }

  // flushActiveText before delete
  {
    const snap = createSnapshot('Alpha\n', nextId);
    const textId = snap.blocks.find((b) => b.type === 'text')!.id;
    const flushed = flushActiveText({ ...snap, activeBlockId: textId }, 'Alpha edited');
    assert(
      flushed.snapshot.blocks.some(
        (b) => b.type === 'text' && b.markdown === 'Alpha edited'
      ),
      'flush writes active markdown'
    );
  }

  // duplicate + column move reserved
  {
    const snap = createSnapshot('One\n', nextId);
    const textId = snap.blocks[0].id;
    const dup = duplicateBlock(snap, textId, nextId);
    assert(dup.status === 'ok' && dup.snapshot.blocks.length === 2, 'duplicate');
    const col = moveBlockToColumn(snap, textId, 'c1', 0);
    assert(col.status === 'unsupported', 'column move reserved for P4');
  }

  // isDirty / markClean
  {
    const md = '# Title\n\nBody\n';
    let snap = createSnapshot(md, nextId);
    assert(!isDirty(snap), 'fresh snapshot is clean');
    const edited = editFirstTextParagraph(snap, '# Title\n\nBody changed\n', nextId);
    assert(isDirty(edited.snapshot), 'edit makes dirty');
    snap = markClean(edited.snapshot);
    assert(!isDirty(snap), 'markClean clears dirty');
  }

  // Fixture: edit first paragraph; unrelated tokens survive (except *** → ---)
  for (const name of [
    'legacy-long',
    'macro-catalog',
    'unknown-macro',
    'atomic-tail',
    'mcp-written',
    'unsafe-paste',
  ]) {
    const input = readFileSync(`${FIXTURE_DIR}/${name}.md`, 'utf8');
    const nextIdLocal = nextIdFactory();
    const snap = createSnapshot(input, nextIdLocal);
    const beforeBlocks = snap.blocks.map((b) =>
      b.type === 'macro' ? `macro:${b.macroType}` : b.type
    );
    const edited = editFirstTextParagraph(
      snap,
      (snap.blocks.find((b) => b.type === 'text') as { markdown: string } | undefined)
        ?.markdown
        ? `${(snap.blocks.find((b) => b.type === 'text') as { markdown: string }).markdown}\nP1-marker`
        : 'P1-marker\n',
      nextIdLocal
    );
    assert(edited.status === 'ok', `${name}: edit ok`);
    const after = serializeCanonicalMarkdown(edited.snapshot.blocks);
    assert(after.includes('P1-marker'), `${name}: marker present`);
    const afterBlocks = markdownToBlocks(after).map((b) =>
      b.type === 'macro' ? `macro:${b.macroType}` : b.type
    );
    // Non-text structure preserved (text count may stay same)
    const beforeNonText = beforeBlocks.filter((t) => t !== 'text');
    const afterNonText = afterBlocks.filter((t) => t !== 'text');
    assert(
      beforeNonText.join(',') === afterNonText.join(','),
      `${name}: non-text signature changed ${beforeNonText} → ${afterNonText}`
    );
    if (name === 'unknown-macro') {
      assert(after.includes('{{future-widget'), 'unknown void preserved');
      assert(after.includes('{{future-panel'), 'unknown body preserved');
      assert(after.includes('{{layout version="2"'), 'future layout preserved');
    }
    if (name === 'unsafe-paste') {
      assert(after.includes('<script>'), 'serializer must not strip script (P0 contract)');
    }
    if (name === 'mcp-written') {
      assert(!after.includes('\n***\n'), 'thematic break canonicalized');
      assert(after.includes('\n---\n'), '--- present');
    }
  }

  // Round-trip identity for macro-catalog via serialize path
  {
    const input = readFileSync(`${FIXTURE_DIR}/macro-catalog.md`, 'utf8');
    const blocks = markdownToBlocks(input);
    assert(blocksToMarkdown(blocks) === input, 'macro-catalog serialize identity');
  }

  console.log('wiki-editor-adapter: ok');
}

runWikiEditorAdapterTests();
