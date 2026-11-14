import {
  WIKI_SIDEBAR_WIDTH_DEFAULT,
  WIKI_SIDEBAR_WIDTH_MAX,
  WIKI_SIDEBAR_WIDTH_MIN,
  clampWikiSidebarWidth,
  parseWikiSidebarWidth,
} from '../wiki-sidebar-width';

function assert(cond: unknown, msg: string) {
  if (!cond) throw new Error(msg);
}

assert(clampWikiSidebarWidth(100) === WIKI_SIDEBAR_WIDTH_MIN, 'clamp min');
assert(clampWikiSidebarWidth(900) === WIKI_SIDEBAR_WIDTH_MAX, 'clamp max');
assert(clampWikiSidebarWidth(333.7) === 334, 'clamp round');
assert(clampWikiSidebarWidth(Number.NaN) === WIKI_SIDEBAR_WIDTH_DEFAULT, 'clamp nan');
assert(parseWikiSidebarWidth(undefined) === WIKI_SIDEBAR_WIDTH_DEFAULT, 'parse default');
assert(parseWikiSidebarWidth('280') === 280, 'parse string');
assert(parseWikiSidebarWidth(520) === WIKI_SIDEBAR_WIDTH_MAX, 'parse max');

console.log('wiki-sidebar-width: ok');
