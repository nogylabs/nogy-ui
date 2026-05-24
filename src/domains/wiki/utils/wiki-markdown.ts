/** NG-517 — thin re-export; single sanitizer authority in shared/rich-document. */
export {
  richDocumentRemarkPlugins as wikiRemarkPlugins,
  richDocumentRehypePlugins as wikiRehypePlugins,
  isExternalHref,
} from '../../../shared/rich-document/renderer/rich-document-sanitize';
