/**
 * NG-749-P2 — single dynamic entry for the Wiki Editor chunk
 * (`WikiBlockEditor` → `WikiEditor` → `@toast-ui` / `RichDocumentEditor`).
 * NG-749-P4 — module-level in-flight cache so intent prefetch + LazyWikiBlockEditor share one import.
 */

type WikiBlockEditorModule = typeof import('../components/WikiBlockEditor');

let inflight: Promise<WikiBlockEditorModule> | null = null;

export function loadWikiBlockEditor(): Promise<WikiBlockEditorModule> {
  if (!inflight) {
    inflight = import('../components/WikiBlockEditor').catch((err) => {
      inflight = null;
      throw err;
    });
  }
  return inflight;
}
