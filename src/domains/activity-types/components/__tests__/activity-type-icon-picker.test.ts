import * as lucide from 'lucide-react';
import { curatedIcons } from '../../../../shared/components/curatedIcons';
import { getIconPage } from '../../../../shared/components/iconPickerCatalog';
import { activityTypeIconCatalog } from '../activityTypeIconCatalog';

function assert(ok: boolean, description: string) {
  if (!ok) throw new Error(description);
}

function test(description: string, run: () => void) {
  run();
  console.log(`PASS: ${description}`);
}

test('activity types offer every canonical glyph once and retain existing picker names', () => {
  const entries = Object.entries(activityTypeIconCatalog);
  const glyphs = new Set(entries.map(([, Icon]) => Icon));

  assert(glyphs.size === entries.length, 'Catalogue contains duplicate glyphs');
  assert(glyphs.size === Object.keys(lucide.icons).length, 'Wrong number of canonical glyphs');
  for (const [name, Icon] of Object.entries(lucide.icons)) {
    assert(glyphs.has(Icon), `Missing canonical glyph: ${name}`);
  }
  for (const [name, Icon] of Object.entries(curatedIcons)) {
    assert(activityTypeIconCatalog[name] === Icon, `Existing picker name changed: ${name}`);
  }
  for (const [name, Icon] of entries) {
    assert(lucide[name as keyof typeof lucide] === Icon, `Saved icon name would not render: ${name}`);
  }
});

test('name search finds newly available glyphs and existing aliases', () => {
  const names = (search: string) => getIconPage(activityTypeIconCatalog, search, 0)
    .entries.map(([name]) => name);

  assert(names('cAMERa').includes('Camera'), 'Camera should match regardless of case');
  assert(names('telescope').includes('Telescope'), 'Telescope should be searchable');
  assert(names('square-check big').includes('CheckSquare'), 'Canonical name with separators should match');
  assert(names('CheckSquare').includes('CheckSquare'), 'Legacy name should still match');
  const noMatch = getIconPage(activityTypeIconCatalog, 'no_such_icon', 0);
  assert(noMatch.entries.length === 0 && noMatch.totalPages === 0, 'Unmatched search should have no pages');
});

test('paging reaches the entire catalogue without expanding the shortlist', () => {
  const { entries: firstPage, totalPages } = getIconPage(activityTypeIconCatalog, '', 0);
  assert(firstPage.length === 25, 'Expected 25 icons on the first page');
  assert(totalPages > 3, 'Expected more than three pages');

  const allPages = Array.from({ length: totalPages }, (_, page) =>
    getIconPage(activityTypeIconCatalog, '', page).entries.map(([name]) => name)
  );
  assert(allPages.flat().join(',') === Object.keys(activityTypeIconCatalog).join(','), 'Paging omitted or repeated icons');

  assert(getIconPage(curatedIcons, '', 0).totalPages === 3, 'Shortlist should still have three pages');
  assert(getIconPage(curatedIcons, 'telescope', 0).totalPages === 0, 'Shortlist should not offer Telescope');
});
