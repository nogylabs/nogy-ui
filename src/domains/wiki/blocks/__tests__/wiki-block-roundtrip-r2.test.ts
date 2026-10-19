import { blocksToMarkdown } from '../wiki-block-serialize';
import { markdownToBlocks } from '../wiki-block-parse';

const cases = [
  '{{child-pages view="cards" depth="2"}}\n',
  '{{child-pages view="list" depth="1" sort="title" direction="asc"}}\n',
  '{{attachments-list sort="name" direction="asc"}}\n',
  '{{activity-list status="open" sort="updated" direction="desc"}}\n',
].map((markdown, index) => ({ name: `r2-${index + 1}`, markdown }));

export function runWikiBlockRoundtripR2Fixtures() {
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

runWikiBlockRoundtripR2Fixtures();
