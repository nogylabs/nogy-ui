import { sanitizeWikiPastedHtml } from '../wiki-paste-sanitize';

function assert(cond: unknown, msg: string) {
  if (!cond) throw new Error(msg);
}

const scripty = sanitizeWikiPastedHtml(
  '<p onclick="alert(1)">Hi</p><script>alert(2)</script><a href="javascript:alert(3)">x</a>'
);
assert(!scripty.html.includes('<script'), 'strips script');
assert(!scripty.html.includes('onclick'), 'strips handlers');
assert(!/javascript:/i.test(scripty.html), 'strips javascript urls');
assert(scripty.removedSomething, 'flags removal');

const fonts = sanitizeWikiPastedHtml('<span style="font-family: Comic Sans; color: red; margin: 4px">A</span>');
assert(!/font-family/i.test(fonts.html), 'strips font-family');
assert(!/color\s*:/i.test(fonts.html), 'strips color');
assert(/margin:\s*4px/i.test(fonts.html), 'keeps other styles');

console.log('wiki-paste-sanitize: ok');
