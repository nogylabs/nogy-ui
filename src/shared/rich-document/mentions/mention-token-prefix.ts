/** Canonical emit prefix for stored mention tokens. */
export const MENTION_TOKEN_PREFIX = 'nogy-mention';

/**
 * Dual-read prefix group (legacy `nogira-mention` — remove next release).
 * Non-capturing so kind/id capture indices stay stable.
 */
export const MENTION_PREFIX_GROUP = '(?:nogy|nogira)-mention';
