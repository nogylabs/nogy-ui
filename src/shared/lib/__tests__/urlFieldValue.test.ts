import { applyUrlHttpsPrefix, urlFieldHref } from '../urlFieldValue';

function assert(ok: boolean, description: string) {
  if (!ok) throw new Error(description);
}

function test(description: string, run: () => void) {
  run();
  console.log(`PASS: ${description}`);
}

test('prefixes a typed host with https://', () => {
  assert(applyUrlHttpsPrefix('example.com') === 'https://example.com', 'expected https prefix');
});

test('keeps an existing scheme and a partial scheme', () => {
  assert(applyUrlHttpsPrefix('https://nogy.app') === 'https://nogy.app', 'https should stay');
  assert(applyUrlHttpsPrefix('http://nogy.app') === 'http://nogy.app', 'http should stay');
  assert(applyUrlHttpsPrefix('https:') === 'https:', 'partial scheme should stay');
});

test('builds a safe href for open in new tab', () => {
  assert(urlFieldHref('example.com') === 'https://example.com/', 'host should become https href');
  assert(urlFieldHref('javascript:alert(1)') === null, 'unsafe scheme should not become href');
});
