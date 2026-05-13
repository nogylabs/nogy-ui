/**
 * Canonical default avatar URL (NG-110). Seed must be stable `userId` — not email.
 */
export function dicebearIdenticonUrl(userId: string): string {
  const seed = encodeURIComponent(userId);
  return `https://api.dicebear.com/9.x/identicon/svg?seed=${seed}`;
}
