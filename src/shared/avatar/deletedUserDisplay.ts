/** Mirrors core `isDeletedUserDisplayName` / ANONYMIZED (NGDEV-369-P7). */
const DELETED_USER_SUFFIX_RE = /^Deleted u-[0-9a-fA-F]{6}$/i;
const LEGACY_DELETED_USER_NAME = 'Deleted User';

export function isDeletedUserDisplay(user: {
  fullName?: string | null;
  lifecycleStatus?: string | null;
}): boolean {
  if (user.lifecycleStatus === 'ANONYMIZED') return true;
  const n = (user.fullName || '').trim();
  return n === LEGACY_DELETED_USER_NAME || DELETED_USER_SUFFIX_RE.test(n);
}
