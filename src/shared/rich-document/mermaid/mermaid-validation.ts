/** NG-607 — per-diagram source size cap (bytes, UTF-8). */
export const MERMAID_MAX_SOURCE_BYTES = 32 * 1024;

export function mermaidSourceByteLength(source: string): number {
  return new TextEncoder().encode(source).length;
}

export function validateMermaidSourceSize(
  source: string,
): { ok: true } | { ok: false; message: string } {
  const bytes = mermaidSourceByteLength(source);
  if (bytes > MERMAID_MAX_SOURCE_BYTES) {
    const maxKiB = MERMAID_MAX_SOURCE_BYTES / 1024;
    return {
      ok: false,
      message: `Diagram source exceeds ${maxKiB} KiB (${bytes} bytes).`,
    };
  }
  return { ok: true };
}

export function buildMermaidFence(source: string): string {
  const trimmed = source.trim();
  return `\`\`\`mermaid\n${trimmed}\n\`\`\`\n`;
}
