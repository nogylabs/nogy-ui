import {
  sanitizePastedHtmlDetailed,
  type PasteSanitizeResult,
} from '../../../shared/rich-document/editor/paste-sanitize';

export type WikiPasteSanitizeResult = PasteSanitizeResult;

export function sanitizeWikiPastedHtml(html: string): WikiPasteSanitizeResult {
  return sanitizePastedHtmlDetailed(html);
}
