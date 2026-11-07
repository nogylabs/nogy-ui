import { exportWikiPagePdf } from '../api/wiki-api';

/** Same engine as desktop WikiPageHeader Export to PDF (NG-722-P14 / NG-745). */
export async function downloadWikiPagePdf(pageId: string, pageTitle: string): Promise<void> {
  const blob = await exportWikiPagePdf(pageId);
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${pageTitle || 'wiki-page'}.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}
