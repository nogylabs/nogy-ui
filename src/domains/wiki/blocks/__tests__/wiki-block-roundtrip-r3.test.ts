import { blocksToMarkdown } from '../wiki-block-serialize';
import { markdownToBlocks } from '../wiki-block-parse';

const figure = [
  '<figure class="nogira-img-align-center">',
  '  <img',
  '    src="/api/wiki/attachments/att-1/download?variant=preview"',
  '    width="700"',
  '    alt="Architecture"',
  '  />',
  '</figure>',
].join('\n');

const cases = [
  {
    name: 'mermaid diagram fence',
    markdown: '```mermaid\ngraph TD\n  A --> B\n```\n',
  },
  {
    name: 'canonical figure block',
    markdown: `${figure}\n`,
  },
  {
    name: 'text around figure and mermaid',
    markdown: `Before\n\n${figure}\n\n\`\`\`mermaid\ngraph LR\n  A --> B\n\`\`\`\n\nAfter\n`,
  },
];

export function runWikiBlockRoundtripR3Fixtures() {
  const failures: string[] = [];

  for (const item of cases) {
    const actual = blocksToMarkdown(markdownToBlocks(item.markdown));
    if (actual !== item.markdown) {
      failures.push(
        [
          `Fixture failed: ${item.name}`,
          'Expected:',
          item.markdown,
          'Actual:',
          actual,
        ].join('\n')
      );
    }
  }

  if (failures.length > 0) {
    throw new Error(failures.join('\n\n'));
  }
}

runWikiBlockRoundtripR3Fixtures();
