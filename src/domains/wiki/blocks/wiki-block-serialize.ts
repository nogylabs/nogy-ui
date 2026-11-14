import { blockRegistry } from './registry/macro-registry';
import type { WikiBlock } from './types';
import { tableToMarkdown } from './table/wiki-table-model';
import { formatCanonicalImageBlock } from '../../../shared/rich-document/serializer/format-canonical-image-block';

function serializeCodeBlock(block: Extract<WikiBlock, { type: 'code' }>) {
  return block.raw ?? `\`\`\`${block.lang}\n${block.source}\n\`\`\``;
}

function serializeDiagramBlock(block: Extract<WikiBlock, { type: 'diagram' }>) {
  return block.raw ?? `\`\`\`mermaid\n${block.source}\n\`\`\``;
}

function serializeImageBlock(block: Extract<WikiBlock, { type: 'image' }>) {
  return (
    block.raw ??
    formatCanonicalImageBlock({
      src: block.src,
      alt: block.alt ?? 'image',
      width: block.width,
      align: block.align ?? 'center',
      crop: block.crop,
    })
  );
}

function serializeBlock(block: WikiBlock) {
  switch (block.type) {
    case 'text':
      return block.markdown;
    case 'separator':
      return '---';
    case 'code':
      return serializeCodeBlock(block);
    case 'diagram':
      return serializeDiagramBlock(block);
    case 'image':
      return serializeImageBlock(block);
    case 'table':
      return block.raw ?? tableToMarkdown(block);
    case 'macro':
      return blockRegistry.resolve(block.macroType).serialize(block);
    case 'unknown':
      return block.raw;
    default: {
      const exhaustive: never = block;
      return exhaustive;
    }
  }
}

function isTextBlock(block: WikiBlock) {
  return block.type === 'text';
}

function hasDoubleNewlineSuffix(value: string) {
  return /\n\n$/.test(value);
}

function hasDoubleNewlinePrefix(value: string) {
  return /^\n\n/.test(value);
}

/** GFM tables only parse as a block when separated from surrounding text by a blank line. */
function tableGap(prevChunk: string, nextChunk: string) {
  if (prevChunk.trim() === '' || nextChunk.trim() === '') return '';
  const trailing = /\n*$/.exec(prevChunk)?.[0].length ?? 0;
  const leading = /^\n*/.exec(nextChunk)?.[0].length ?? 0;
  return '\n'.repeat(Math.max(0, 2 - trailing - leading));
}

function interBlockGap(prev: WikiBlock, next: WikiBlock, prevChunk: string, nextChunk: string) {
  if (prev.type === 'table' || next.type === 'table') return tableGap(prevChunk, nextChunk);
  if (isTextBlock(prev) && isTextBlock(next)) return '';
  if (hasDoubleNewlineSuffix(prevChunk) || hasDoubleNewlinePrefix(nextChunk)) return '';
  if (prevChunk.endsWith('\n') || nextChunk.startsWith('\n')) return '';
  return '\n\n';
}

export function blocksToMarkdown(blocks: WikiBlock[]): string {
  const ordered = [...blocks].sort((a, b) => a.position - b.position);
  if (ordered.length === 0) return '';

  let output = '';
  let prevBlock: WikiBlock | null = null;
  let prevChunk = '';

  for (const block of ordered) {
    const chunk = serializeBlock(block);
    if (prevBlock) {
      output += interBlockGap(prevBlock, block, prevChunk, chunk);
    }
    output += chunk;
    prevBlock = block;
    prevChunk = chunk;
  }

  return output;
}
