import { useCallback, useEffect, useRef, useState } from 'react';
import type { WikiExportPdfModalPhase } from '../components/WikiExportPdfModal';
import {
  createWikiPdfObjectUrl,
  fetchWikiPagePdfBlob,
  revokeWikiPdfObjectUrl,
  triggerWikiPdfDownload,
} from '../utils/download-wiki-pdf';

type Args = {
  pageId: string | null | undefined;
  pageTitle: string;
};

export function useWikiExportPdfModal({ pageId, pageTitle }: Args) {
  const [open, setOpen] = useState(false);
  const [phase, setPhase] = useState<WikiExportPdfModalPhase>('generating');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const generationIdRef = useRef(0);

  const clearObjectUrl = useCallback(() => {
    revokeWikiPdfObjectUrl(objectUrlRef.current);
    objectUrlRef.current = null;
  }, []);

  useEffect(() => () => clearObjectUrl(), [clearObjectUrl]);

  const close = useCallback(() => {
    generationIdRef.current += 1;
    setOpen(false);
    setPhase('generating');
    setErrorMessage(null);
    clearObjectUrl();
  }, [clearObjectUrl]);

  const startExport = useCallback(() => {
    if (!pageId) return;
    const generationId = generationIdRef.current + 1;
    generationIdRef.current = generationId;
    clearObjectUrl();
    setErrorMessage(null);
    setPhase('generating');
    setOpen(true);

    void (async () => {
      try {
        const blob = await fetchWikiPagePdfBlob(pageId);
        if (generationIdRef.current !== generationId) return;
        objectUrlRef.current = createWikiPdfObjectUrl(blob);
        setPhase('ready');
      } catch (e: unknown) {
        if (generationIdRef.current !== generationId) return;
        setErrorMessage(e instanceof Error ? e.message : 'Could not export this page to PDF.');
        setPhase('error');
      }
    })();
  }, [pageId, clearObjectUrl]);

  const download = useCallback(() => {
    if (!objectUrlRef.current) return;
    triggerWikiPdfDownload(objectUrlRef.current, pageTitle);
  }, [pageTitle]);

  return {
    open,
    phase,
    errorMessage,
    exporting: open && phase === 'generating',
    startExport,
    download,
    close,
  };
}
