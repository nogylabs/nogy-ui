const ACTIVITY_ATTACHMENT_SRC =
  /^\/api\/activities\/[0-9a-f-]{36}\/attachments\/[0-9a-f-]{36}\/download/i;

export function isInternalActivityAttachmentSrc(src: string | undefined): boolean {
  if (!src) return false;
  try {
    const path = src.startsWith('http') ? new URL(src).pathname + new URL(src).search : src;
    return ACTIVITY_ATTACHMENT_SRC.test(path);
  } catch {
    return ACTIVITY_ATTACHMENT_SRC.test(src);
  }
}

export function parseActivityAttachmentIdFromSrc(src: string): string | null {
  const path = src.startsWith('http')
    ? (() => {
        try {
          const u = new URL(src);
          return `${u.pathname}${u.search}`;
        } catch {
          return src;
        }
      })()
    : src;
  const m =
    /^\/api\/activities\/[0-9a-f-]{36}\/attachments\/([0-9a-f-]{36})\/download/i.exec(path);
  return m?.[1] ?? null;
}

export function parseActivityIdFromAttachmentSrc(src: string): string | null {
  const path = src.startsWith('http')
    ? (() => {
        try {
          const u = new URL(src);
          return `${u.pathname}${u.search}`;
        } catch {
          return src;
        }
      })()
    : src;
  const m =
    /^\/api\/activities\/([0-9a-f-]{36})\/attachments\/[0-9a-f-]{36}\/download/i.exec(path);
  return m?.[1] ?? null;
}
