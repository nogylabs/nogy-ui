import { useCallback, useEffect, useRef, useState } from 'react';
import {
  updateWhiteboard,
  WhiteboardVersionConflictError,
  type WhiteboardDocumentV1,
  type WhiteboardDetail,
  getWhiteboardDetail,
} from '../api/whiteboard-api';
import { documentToElements, elementsToDocument, type WBElement } from '../lib/whiteboard-document-adapter';
import type { WhiteboardViewport } from '../api/whiteboard-api';

export type SaveStatus = 'idle' | 'dirty' | 'saving' | 'saved' | 'error';

type UseWhiteboardAutosaveArgs = {
  workspaceId: string | undefined;
  whiteboardId: string | undefined;
  canEdit: boolean;
  title: string;
  description: string | null;
  elements: WBElement[];
  viewport: WhiteboardViewport;
  versionNumber: number;
  onReload: (detail: WhiteboardDetail) => void;
  onSaveSuccess?: (detail: WhiteboardDetail) => void;
  onConflict?: () => void;
  debounceMs?: number;
};

export function useWhiteboardAutosave({
  workspaceId,
  whiteboardId,
  canEdit,
  title,
  description,
  elements,
  viewport,
  versionNumber,
  onReload,
  onSaveSuccess,
  onConflict,
  debounceMs = 2000,
}: UseWhiteboardAutosaveArgs) {
  const [status, setStatus] = useState<SaveStatus>('idle');
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const versionRef = useRef(versionNumber);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const savingRef = useRef(false);
  const dirtyRef = useRef(false);
  const elementsRef = useRef(elements);
  const viewportRef = useRef(viewport);
  const titleRef = useRef(title);
  const descriptionRef = useRef(description);

  useEffect(() => {
    versionRef.current = versionNumber;
  }, [versionNumber]);

  useEffect(() => {
    elementsRef.current = elements;
  }, [elements]);

  useEffect(() => {
    viewportRef.current = viewport;
  }, [viewport]);

  useEffect(() => {
    titleRef.current = title;
  }, [title]);

  useEffect(() => {
    descriptionRef.current = description;
  }, [description]);

  const buildDocument = useCallback((): WhiteboardDocumentV1 => {
    return elementsToDocument(elementsRef.current, viewportRef.current);
  }, []);

  const reloadLatest = useCallback(async () => {
    if (!workspaceId || !whiteboardId) return;
    const detail = await getWhiteboardDetail(workspaceId, whiteboardId);
    onReload(detail);
    versionRef.current = detail.versionNumber;
    dirtyRef.current = false;
    setStatus('saved');
    setSavedAt(new Date().toLocaleTimeString());
    setError(null);
    onConflict?.();
  }, [workspaceId, whiteboardId, onReload, onConflict]);

  const saveNow = useCallback(async () => {
    if (!workspaceId || !whiteboardId || !canEdit || savingRef.current) return;
    savingRef.current = true;
    setStatus('saving');
    setError(null);
    try {
      const documentJson = buildDocument();
      const detail = await updateWhiteboard(workspaceId, whiteboardId, {
        title: titleRef.current,
        description: descriptionRef.current,
        documentJson,
        lastKnownVersionNumber: versionRef.current,
      });
      versionRef.current = detail.versionNumber;
      dirtyRef.current = false;
      setStatus('saved');
      setSavedAt(new Date().toLocaleTimeString());
      onSaveSuccess?.(detail);
    } catch (e) {
      if (e instanceof WhiteboardVersionConflictError) {
        await reloadLatest();
        setError('Reloaded latest version due to conflict');
        return;
      }
      setStatus('error');
      setError(e instanceof Error ? e.message : 'Save failed');
    } finally {
      savingRef.current = false;
    }
  }, [workspaceId, whiteboardId, canEdit, buildDocument, onSaveSuccess, reloadLatest]);

  const markDirty = useCallback(() => {
    if (!canEdit) return;
    dirtyRef.current = true;
    setStatus('dirty');
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      void saveNow();
    }, debounceMs);
  }, [canEdit, debounceMs, saveNow]);

  const flushSave = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    return saveNow();
  }, [saveNow]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  return {
    status,
    savedAt,
    error,
    markDirty,
    saveNow: flushSave,
    reloadLatest,
    isDirty: dirtyRef,
  };
}

export function applyDetailToEditor(detail: WhiteboardDetail) {
  const { elements, viewport } = documentToElements(detail.documentJson);
  return {
    title: detail.title,
    description: detail.description,
    elements,
    viewport,
    versionNumber: detail.versionNumber,
  };
}
