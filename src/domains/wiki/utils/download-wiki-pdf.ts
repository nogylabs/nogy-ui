import { exportWikiPagePdf } from '../api/wiki-api';

/** Same engine as desktop WikiPageHeader Export to PDF (NG-722-P14 / NG-745). */
export async function fetchWikiPagePdfBlob(pageId: string): Promise<Blob> {
  return exportWikiPagePdf(pageId);
}

export function createWikiPdfObjectUrl(blob: Blob): string {
  return window.URL.createObjectURL(blob);
}

export function triggerWikiPdfDownload(objectUrl: string, pageTitle: string): void {
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = `${pageTitle || 'wiki-page'}.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

export function revokeWikiPdfObjectUrl(objectUrl: string | null | undefined): void {
  if (!objectUrl) return;
  window.URL.revokeObjectURL(objectUrl);
}

/** @deprecated Prefer modal flow (NG-758). Kept for any residual callers. */
export async function downloadWikiPagePdf(pageId: string, pageTitle: string): Promise<void> {
  const blob = await fetchWikiPagePdfBlob(pageId);
  const url = createWikiPdfObjectUrl(blob);
  try {
    triggerWikiPdfDownload(url, pageTitle);
  } finally {
    revokeWikiPdfObjectUrl(url);
  }
}
