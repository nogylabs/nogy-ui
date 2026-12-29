import { portalMenuPosition } from '../portalMenuPosition';

function assert(ok: boolean, description: string) {
  if (!ok) throw new Error(description);
}

function test(description: string, run: () => void) {
  run();
  console.log(`PASS: ${description}`);
}

test('opens below the trigger when there is room', () => {
  const pos = portalMenuPosition(
    { top: 120, bottom: 158, left: 40, width: 240 },
    { viewportHeight: 900 },
  );
  assert(pos.openAbove === false, 'opens below');
  assert(pos.top === 162, 'top sits just below the trigger');
  assert(pos.bottom === undefined, 'below menus do not use bottom');
  assert(pos.left === 40, 'left matches the trigger');
});

test('opens above by anchoring the menu bottom to the trigger', () => {
  const pos = portalMenuPosition(
    { top: 760, bottom: 798, left: 40, width: 240 },
    { viewportHeight: 820, maxMenuHeight: 320 },
  );
  assert(pos.openAbove === true, 'opens above');
  assert(pos.top === undefined, 'above menus do not use top');
  assert(pos.bottom === 820 - 760 + 4, 'bottom anchors to the trigger top');
  assert(pos.maxHeight <= 320, 'maxHeight stays within the cap');
});
