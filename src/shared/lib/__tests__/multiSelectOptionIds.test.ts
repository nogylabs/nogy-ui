import { optionIdsFromMultiSelectValue, optionLabelForId } from '../multiSelectOptionIds';

function assert(ok: boolean, description: string) {
  if (!ok) throw new Error(description);
}

function test(description: string, run: () => void) {
  run();
  console.log(`PASS: ${description}`);
}

const options = [
  { id: 'opt-a', label: 'Alpha' },
  { id: 'opt-b', label: 'Beta' },
];

test('maps stored option ids and labels back to ids', () => {
  const ids = optionIdsFromMultiSelectValue(['opt-a', 'Beta'], options);
  assert(ids.includes('opt-a') && ids.includes('opt-b'), 'expected both option ids');
});

test('keeps unknown ids visible', () => {
  assert(optionLabelForId('missing-id', options) === 'missing-id', 'unknown id should render as itself');
});
