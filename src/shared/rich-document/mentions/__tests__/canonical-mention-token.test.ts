import {
  CANONICAL_MENTION_TOKEN_RE,
  buildCanonicalActivityMentionToken,
  buildCanonicalUserMentionToken,
} from '../canonical-mention-token';
import { WHITEBOARD_MENTION_TOKEN_RE } from '../mention-markdown';
import { MENTION_TOKEN_PREFIX } from '../mention-token-prefix';

function assert(cond: unknown, msg: string) {
  if (!cond) throw new Error(msg);
}

const U1 = '11111111-1111-1111-1111-111111111111';
const O1 = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
const A1 = '33333333-3333-3333-3333-333333333333';
const WS = '44444444-4444-4444-4444-444444444444';

const userNew = buildCanonicalUserMentionToken(U1, O1);
assert(
  new RegExp(`^\\{\\{${MENTION_TOKEN_PREFIX}:user:`).test(userNew),
  'user builder emits nogy-mention',
);

const actNew = buildCanonicalActivityMentionToken(A1, O1);
assert(
  new RegExp(`^\\{\\{${MENTION_TOKEN_PREFIX}:activity:`).test(actNew),
  'activity builder emits nogy-mention',
);

assert(
  new RegExp(CANONICAL_MENTION_TOKEN_RE.source, 'g').test(userNew),
  'canonical regex matches new user token',
);
assert(
  new RegExp(CANONICAL_MENTION_TOKEN_RE.source, 'g').test(`{{nogira-mention:user:${U1}:${O1}}}`),
  'canonical regex dual-reads legacy user token',
);

const legacy = `{{nogira-mention:activity:${A1}:KEY-1:Title:${WS}}}`;
assert(
  new RegExp(WHITEBOARD_MENTION_TOKEN_RE.source, 'g').test(legacy),
  'whiteboard regex matches legacy multi-field',
);
assert(
  new RegExp(WHITEBOARD_MENTION_TOKEN_RE.source, 'g').test(
    `{{nogy-mention:activity:${A1}:KEY-1:Title:${WS}}}`,
  ),
  'whiteboard regex matches nogy multi-field',
);

console.log('canonical-mention-token.test.ts: ok');
