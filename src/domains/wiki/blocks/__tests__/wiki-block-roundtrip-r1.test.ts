import { blocksToMarkdown } from '../wiki-block-serialize';
import { markdownToBlocks } from '../wiki-block-parse';
import type { WikiBlock } from '../types';

type RoundtripCase = {
  name: string;
  markdown: string;
  expected?: string;
};

const cases: RoundtripCase[] = [
  {
    name: 'text and toc',
    markdown: '# Welcome\n\nIntro text.\n\n{{toc}}\n\nAfter toc.\n',
  },
  {
    name: 'callout with body',
    markdown: '{{callout type="warning"}}PostgreSQL required{{/callout}}\n',
  },
  {
    name: 'separator preserves surrounding empty lines',
    markdown: 'Before\n\n---\n\nAfter\n',
  },
  {
    name: 'asterisk separator canonicalizes to dashes',
    markdown: 'Before\n\n***\n\nAfter\n',
    expected: 'Before\n\n---\n\nAfter\n',
  },
  {
    name: 'underscore separator canonicalizes to dashes',
    markdown: 'Before\n\n___\n\nAfter\n',
    expected: 'Before\n\n---\n\nAfter\n',
  },
  {
    name: 'code fence preserves raw block',
    markdown: 'Before\n\n```bash\nnpm run build\n```\n\nAfter\n',
  },
  {
    name: 'tables round-trip',
    markdown: '| Name | Value |\n| ---- | ----- |\n| API | Ready |\n',
  },
  {
    name: 'nested lists stay text',
    markdown: '- Parent\n  - Child\n    - Grandchild\n\n1. First\n   1. Nested\n',
  },
  {
    name: 'whitespace and empty lines',
    markdown: 'Line 1\n\n\nLine 2\n  indented\n\n',
  },
  {
    name: 'unregistered macro is verbatim',
    markdown: '{{future-app-macro mode="x"}}\n',
  },
  {
    name: 'legacy activity mention token canonicalizes to nogy-mention on serialize',
    markdown:
      '{{nogira-mention:activity:b2a2faae-4e97-43b2-82ad-980ebabb96dc:ONBOARDING-16:Create a board:ba0b3345-1900-4f9d-8e4a-3ababbebf82c:ListTree:%236B7280:Open:TODO:gray}}\n',
    expected:
      '{{nogy-mention:activity:b2a2faae-4e97-43b2-82ad-980ebabb96dc:ONBOARDING-16:Create a board:ba0b3345-1900-4f9d-8e4a-3ababbebf82c:ListTree:%236B7280:Open:TODO:gray}}\n',
  },
  {
    name: 'nogy-mention activity token is verbatim',
    markdown:
      '{{nogy-mention:activity:b2a2faae-4e97-43b2-82ad-980ebabb96dc:ONBOARDING-16:Create a board:ba0b3345-1900-4f9d-8e4a-3ababbebf82c:ListTree:%236B7280:Open:TODO:gray}}\n',
  },
];

export function runWikiBlockRoundtripR1Fixtures() {
  const failures: string[] = [];

  for (const item of cases) {
    const blocks = markdownToBlocks(item.markdown);
    const actual = blocksToMarkdown(blocks);
    const expected = item.expected ?? item.markdown;
    if (actual !== expected) {
      failures.push(
        [
          `Fixture failed: ${item.name}`,
          'Expected:',
          expected,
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

runWikiBlockRoundtripR1Fixtures();

function assertEqual(actual: string, expected: string, name: string) {
  if (actual !== expected) {
    throw new Error(
      [
        `Fixture failed: ${name}`,
        'Expected:',
        expected,
        'Actual:',
        actual,
      ].join('\n')
    );
  }
}

function runEditorBoundarySerializationFixtures() {
  const cases: Array<{ name: string; blocks: WikiBlock[]; expected: string }> = [
    {
      name: 'editor split text + separator + text injects blank lines',
      blocks: [
        { id: 'b-1', position: 0, type: 'text', markdown: 'aasasda' },
        { id: 'b-2', position: 1, type: 'separator' },
        { id: 'b-3', position: 2, type: 'text', markdown: 'sd' },
      ],
      expected: 'aasasda\n\n---\n\nsd',
    },
    {
      name: 'editor split text + toc macro + heading keeps separation',
      blocks: [
        { id: 'b-1', position: 0, type: 'text', markdown: 'Intro' },
        { id: 'b-2', position: 1, type: 'macro', macroType: 'toc', attributes: {} },
        { id: 'b-3', position: 2, type: 'text', markdown: '### Next' },
      ],
      expected: 'Intro\n\n{{toc}}\n\n### Next',
    },
  ];

  for (const item of cases) {
    assertEqual(blocksToMarkdown(item.blocks), item.expected, item.name);
  }
}

runEditorBoundarySerializationFixtures();
