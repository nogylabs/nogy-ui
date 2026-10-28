/** Minimal email shape for first-admin setup (NGB-067). */
export function isValidSetupEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}
