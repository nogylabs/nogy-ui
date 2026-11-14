/**
 * Paste-time HTML sanitation (NG-772-P3).
 * Strips scripts, iframes, event handlers, javascript: URLs, and inline font/color styles.
 */

export type PasteSanitizeResult = {
  html: string;
  removedSomething: boolean;
};

export function sanitizePastedHtmlDetailed(html: string): PasteSanitizeResult {
  const before = html;
  const next = html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<iframe\b[^<]*(?:(?!<\/iframe>)<[^<]*)*<\/iframe>/gi, '')
    .replace(/<object\b[^<]*(?:(?!<\/object>)<[^<]*)*<\/object>/gi, '')
    .replace(/<embed\b[^>]*>/gi, '')
    .replace(/\son\w+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/\shref\s*=\s*(["'])\s*javascript:[^"']*\1/gi, ' href="#"')
    .replace(/\ssrc\s*=\s*(["'])\s*javascript:[^"']*\1/gi, ' src=""')
    .replace(/\sstyle\s*=\s*("[^"]*"|'[^']*')/gi, (match) => {
      const value = match.replace(/^\sstyle\s*=\s*/i, '').replace(/^['"]|['"]$/g, '');
      if (/font(-family|-size)?\s*:/i.test(value) || /color\s*:/i.test(value)) {
        const cleaned = value
          .split(';')
          .map((part) => part.trim())
          .filter((part) => part && !/^(font(-family|-size)?|color)\s*:/i.test(part))
          .join('; ');
        return cleaned ? ` style="${cleaned}"` : '';
      }
      return match;
    });

  return { html: next, removedSomething: next !== before };
}

export function sanitizePastedHtml(html: string): string {
  return sanitizePastedHtmlDetailed(html).html;
}
