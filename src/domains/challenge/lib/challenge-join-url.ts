/** Build attendee join URL from join token — uses current origin (localhost, demo, prod). */
export function buildChallengeJoinUrl(joinToken: string): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return `${origin}/register?game=${encodeURIComponent(joinToken)}`;
}
