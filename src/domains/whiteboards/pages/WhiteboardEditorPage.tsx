import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  MousePointer2, Hand, StickyNote, Type, Square, Circle, Image, ZoomIn, ZoomOut,
  Maximize2, Save, ChevronRight, MoreHorizontal, Trash2, ChevronLeft, ArrowUpRight, Copy,
  AlignLeft, AlignCenter, AlignRight, Lock, Unlock, Undo2, Redo2, PenLine,
} from 'lucide-react';
import ActionButton from '../../../shared/components/ActionButton';
import ConfirmDeleteModal from '../../../shared/components/ConfirmDeleteModal';
import { showToast } from '../../../shared/components/toast';
import {
  deleteWhiteboard,
  cloneWhiteboard,
  fetchWhiteboardCapabilities,
  getWhiteboard,
  isWhiteboardRestrictedAccess,
  uploadWhiteboardAttachment,
  type WhiteboardCapabilities,
  type WhiteboardDetail,
  type WhiteboardRestrictedAccess,
  type WhiteboardEdge,
  type WhiteboardNode,
} from '../api/whiteboard-api';
import ArchivedElementRestrictedView from '../../../shared/components/ArchivedElementRestrictedView';
import ArchivedElementBanner from '../../../shared/components/ArchivedElementBanner';
import WhiteboardReferencedBy from '../../relationships/components/WhiteboardReferencedBy';
import {
  renderStickyContentWithMentions,
  useWhiteboardStickySlash,
} from '../components/WhiteboardSlashCommand';
import '../../wiki/styles/wiki-mentions.css';
import WhiteboardAuthImage from '../components/editor/WhiteboardAuthImage';
import WhiteboardSaveStatus from '../components/editor/WhiteboardSaveStatus';
import WhiteboardSelectionOverlay from '../components/editor/WhiteboardSelectionOverlay';
import {
  newElementId,
  type TextAlign,
  type WBElement,
  type WhiteboardTool,
} from '../lib/whiteboard-document-adapter';
import {
  type AnchorSide,
  getAnchorPoint,
  pickTargetAnchor,
  resolveConnectorPoints,
} from '../lib/whiteboard-connector-math';
import { anchorAtPoint, hitElementAt, type ResizeCorner } from '../lib/whiteboard-hit-test';
import { SHAPE_BORDERS, SHAPE_FILLS, STICKY_PRESETS, TEXT_COLORS } from '../lib/whiteboard-palettes';
import { DEFAULT_VIEWPORT, fitElementsToScreen, screenToCanvas, zoomAtPoint } from '../lib/whiteboard-viewport';
import { applyDetailToEditor, useWhiteboardAutosave } from '../hooks/useWhiteboardAutosave';
import { useWhiteboardSocket } from '../hooks/useWhiteboardSocket';

const TOOLS: { id: WhiteboardTool; icon: React.ElementType; label: string; shortcut?: string }[] = [
  { id: 'select', icon: MousePointer2, label: 'Select', shortcut: 'V' },
  { id: 'hand', icon: Hand, label: 'Pan', shortcut: 'H' },
  { id: 'sticky', icon: StickyNote, label: 'Sticky Note', shortcut: 'S' },
  { id: 'text', icon: Type, label: 'Text', shortcut: 'T' },
  { id: 'rect', icon: Square, label: 'Rectangle', shortcut: 'R' },
  { id: 'circle', icon: Circle, label: 'Circle/Ellipse', shortcut: 'C' },
  { id: 'connector', icon: ArrowUpRight, label: 'Connector', shortcut: 'L' },
  { id: 'image', icon: Image, label: 'Image', shortcut: 'I' },
];

function elementToNode(el: WBElement): WhiteboardNode {
  const node: WhiteboardNode = {
    id: el.id,
    type: el.type as WhiteboardNode['type'],
    x: el.x,
    y: el.y,
    width: el.width,
    height: el.height,
  };
  if (el.content !== undefined) node.content = el.content;
  if (el.color !== undefined) node.color = el.color;
  if (el.borderColor !== undefined) node.borderColor = el.borderColor;
  if (el.textColor !== undefined) node.textColor = el.textColor;
  if (el.fontSize !== undefined) node.fontSize = el.fontSize;
  if (el.textAlign !== undefined) node.textAlign = el.textAlign;
  if (el.locked !== undefined) node.locked = el.locked;
  if (el.fileId !== undefined) node.fileId = el.fileId;
  return node;
}

function elementToEdge(el: WBElement): WhiteboardEdge {
  const edge: WhiteboardEdge = { id: el.id, fromId: el.fromId!, toId: el.toId! };
  if (el.borderColor) edge.borderColor = el.borderColor;
  if (el.fromAnchor) edge.fromAnchor = el.fromAnchor;
  if (el.toAnchor) edge.toAnchor = el.toAnchor;
  return edge;
}

const MIN_ELEMENT_SIZE = 30;
const CLICK_THRESHOLD = 4;

function applyResize(
  corner: ResizeCorner,
  dx: number,
  dy: number,
  orig: { x: number; y: number; w: number; h: number },
) {
  let { x, y, w, h } = orig;
  switch (corner) {
    case 'se':
      w = Math.max(MIN_ELEMENT_SIZE, orig.w + dx);
      h = Math.max(MIN_ELEMENT_SIZE, orig.h + dy);
      break;
    case 'ne':
      w = Math.max(MIN_ELEMENT_SIZE, orig.w + dx);
      h = Math.max(MIN_ELEMENT_SIZE, orig.h - dy);
      y = orig.y + orig.h - h;
      break;
    case 'sw':
      w = Math.max(MIN_ELEMENT_SIZE, orig.w - dx);
      h = Math.max(MIN_ELEMENT_SIZE, orig.h + dy);
      x = orig.x + orig.w - w;
      break;
    case 'nw':
      w = Math.max(MIN_ELEMENT_SIZE, orig.w - dx);
      h = Math.max(MIN_ELEMENT_SIZE, orig.h - dy);
      x = orig.x + orig.w - w;
      y = orig.y + orig.h - h;
      break;
  }
  return { x, y, width: w, height: h };
}

export default function WhiteboardEditorPage() {
  const navigate = useNavigate();
  const { workspaceId, whiteboardId } = useParams<{ workspaceId: string; whiteboardId: string }>();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [restrictedAccess, setRestrictedAccess] = useState<WhiteboardRestrictedAccess | null>(null);
  const [archivedAt, setArchivedAt] = useState<string | null>(null);
  const [caps, setCaps] = useState<WhiteboardCapabilities>({});
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState(false);
  const [versionNumber, setVersionNumber] = useState(1);
  const [elements, setElements] = useState<WBElement[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [tool, setTool] = useState<WhiteboardTool>('select');
  const [viewport, setViewport] = useState(DEFAULT_VIEWPORT);
  const [connectorFrom, setConnectorFrom] = useState<string | null>(null);
  const [deleteBoardOpen, setDeleteBoardOpen] = useState(false);
  const [deletingBoard, setDeletingBoard] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [spacePan, setSpacePan] = useState(false);
  const [anchorPreview, setAnchorPreview] = useState<{ fromId: string; fromAnchor: AnchorSide; x: number; y: number } | null>(null);

  const dragRef = useRef<{ id: string; startMX: number; startMY: number; origX: number; origY: number } | null>(null);
  const panRef = useRef<{ startMX: number; startMY: number; origVX: number; origVY: number } | null>(null);
  const emptyClickRef = useRef<{ startMX: number; startMY: number } | null>(null);
  const resizeRef = useRef<{
    id: string;
    corner: ResizeCorner;
    startMX: number;
    startMY: number;
    origX: number;
    origY: number;
    origW: number;
    origH: number;
  } | null>(null);
  const anchorDragRef = useRef<{ fromId: string; fromAnchor: AnchorSide } | null>(null);
  const drawRef = useRef<{ startCX: number; startCY: number } | null>(null);
  const [drawPreview, setDrawPreview] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const versionRef = useRef(versionNumber);

  const canEdit = caps.canEditWhiteboard === true && !archivedAt;
  const canManage = caps.canManageWhiteboard === true && !archivedAt;
  const isArchived = Boolean(archivedAt);

  const handleReload = useCallback((detail: WhiteboardDetail) => {
    const applied = applyDetailToEditor(detail);
    setTitle(applied.title);
    setDescription(applied.description);
    setElements(applied.elements);
    setViewport(applied.viewport);
    setVersionNumber(applied.versionNumber);
  }, []);

  useEffect(() => {
    versionRef.current = versionNumber;
  }, [versionNumber]);

  const autosave = useWhiteboardAutosave({
    workspaceId,
    whiteboardId,
    canEdit,
    title,
    description,
    elements,
    viewport,
    versionNumber,
    onReload: handleReload,
    onSaveSuccess: (detail) => setVersionNumber(detail.versionNumber),
    onConflict: () => showToast({ variant: 'yellow', message: 'Reloaded latest version' }),
  });

  const socket = useWhiteboardSocket({
    workspaceId,
    whiteboardId,
    enabled: !!workspaceId && !!whiteboardId && !loading,
    canEdit,
    onRemoteElementsChange: setElements,
    isDirtyRef: autosave.isDirty,
    onReconnect: () => {
      if (!workspaceId || !whiteboardId || autosave.isDirty.current) return;
      void getWhiteboard(workspaceId, whiteboardId).then((detail) => {
        if (isWhiteboardRestrictedAccess(detail)) return;
        if (detail.versionNumber > versionRef.current) handleReload(detail);
      }).catch(() => {});
    },
  });

  useEffect(() => {
    socket.setPauseRemote(autosave.status === 'saving');
  }, [autosave.status, socket]);

  useEffect(() => {
    if (!workspaceId || !whiteboardId) return;
    setLoading(true);
    setError(null);
    void (async () => {
      try {
        const [detail, capabilities] = await Promise.all([
          getWhiteboard(workspaceId, whiteboardId),
          fetchWhiteboardCapabilities(workspaceId),
        ]);
        setCaps(capabilities);
        if (isWhiteboardRestrictedAccess(detail)) {
          setRestrictedAccess(detail);
          setArchivedAt(null);
          return;
        }
        setRestrictedAccess(null);
        setArchivedAt(detail.archivedAt ?? null);
        handleReload(detail);
      } catch (e) {
        setError(e instanceof Error ? e.message : 'Failed to load whiteboard');
      } finally {
        setLoading(false);
      }
    })();
  }, [workspaceId, whiteboardId, handleReload]);

  const markDirty = useCallback(() => {
    if (!canEdit) return;
    autosave.markDirty();
  }, [canEdit, autosave]);

  const updateEl = useCallback((id: string, patch: Partial<WBElement>, broadcast = true) => {
    setElements((prev) => {
      const next = prev.map((el) => (el.id === id ? { ...el, ...patch } : el));
      if (broadcast && canEdit) {
        const updated = next.find((e) => e.id === id);
        if (updated && updated.type !== 'connector') {
          socket.broadcastNodeUpdate(elementToNode(updated));
        } else if (updated?.type === 'connector') {
          socket.broadcastEdgeUpdate(elementToEdge(updated));
        }
      }
      return next;
    });
    markDirty();
  }, [canEdit, socket, markDirty]);

  const { detectSlashInSticky, slashPicker } = useWhiteboardStickySlash({
    whiteboardId: whiteboardId ?? '',
    canEdit,
    onTokenInserted: (elementId, nextContent) => {
      updateEl(elementId, { content: nextContent }, false);
    },
  });

  const deleteEl = useCallback((id: string) => {
    setElements((prev) => {
      const el = prev.find((x) => x.id === id);
      const next = prev.filter((e) => e.id !== id && e.fromId !== id && e.toId !== id);
      if (canEdit && el) {
        socket.broadcastDelete(id, el.type === 'connector' ? 'edge' : 'node');
      }
      return next;
    });
    setSelectedId(null);
    markDirty();
  }, [canEdit, socket, markDirty]);

  const addElement = useCallback((el: WBElement) => {
    setElements((prev) => [...prev, el]);
    if (canEdit) {
      if (el.type === 'connector') socket.broadcastEdgeCreate(elementToEdge(el));
      else socket.broadcastNodeCreate(elementToNode(el));
    }
    markDirty();
  }, [canEdit, socket, markDirty]);

  const createConnector = useCallback((
    fromId: string,
    toId: string,
    fromAnchor?: AnchorSide,
    toAnchor?: AnchorSide,
  ) => {
    const from = elements.find((e) => e.id === fromId);
    const to = elements.find((e) => e.id === toId);
    if (!from || !to) return;
    const fa = fromAnchor ?? 'east';
    const ta = toAnchor ?? pickTargetAnchor(from, to, fa);
    const id = newElementId();
    addElement({
      id,
      type: 'connector',
      x: 0,
      y: 0,
      width: 0,
      height: 0,
      fromId,
      toId,
      fromAnchor: fa,
      toAnchor: ta,
      borderColor: '#6B7280',
    });
    setSelectedId(id);
    setTool('select');
  }, [elements, addElement]);

  const selectedEl = elements.find((e) => e.id === selectedId) ?? null;
  const nonConnectors = elements.filter((e) => e.type !== 'connector');
  const connectors = elements.filter((e) => e.type === 'connector');

  const toCanvas = useCallback((mx: number, my: number) => {
    const rect = containerRef.current!.getBoundingClientRect();
    return screenToCanvas(mx, my, rect, viewport);
  }, [viewport]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Space') {
        e.preventDefault();
        setSpacePan(true);
        return;
      }
      const map: Record<string, WhiteboardTool> = {
        v: 'select', h: 'hand', s: 'sticky', t: 'text', r: 'rect', c: 'circle', l: 'connector', i: 'image',
      };
      if (map[e.key.toLowerCase()]) setTool(map[e.key.toLowerCase()]);
      if (e.key === 'Escape') {
        setConnectorFrom(null);
        setSelectedId(null);
        setEditingTextId(null);
        setAnchorPreview(null);
        anchorDragRef.current = null;
        setTool('select');
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId && !editingTextId && canEdit) {
        deleteEl(selectedId);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') setSpacePan(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [selectedId, editingTextId, canEdit, deleteEl]);

  const startPan = useCallback((e: React.MouseEvent) => {
    panRef.current = { startMX: e.clientX, startMY: e.clientY, origVX: viewport.x, origVY: viewport.y };
  }, [viewport.x, viewport.y]);

  const handleResizeStart = useCallback((corner: ResizeCorner, e: React.MouseEvent) => {
    if (!selectedEl || selectedEl.locked || !canEdit) return;
    resizeRef.current = {
      id: selectedEl.id,
      corner,
      startMX: e.clientX,
      startMY: e.clientY,
      origX: selectedEl.x,
      origY: selectedEl.y,
      origW: selectedEl.width,
      origH: selectedEl.height,
    };
  }, [selectedEl, canEdit]);

  const handleAnchorStart = useCallback((side: AnchorSide, e: React.MouseEvent) => {
    if (!selectedEl || !canEdit) return;
    anchorDragRef.current = { fromId: selectedEl.id, fromAnchor: side };
    const p = getAnchorPoint(selectedEl, side);
    setAnchorPreview({ fromId: selectedEl.id, fromAnchor: side, x: p.x, y: p.y });
  }, [selectedEl, canEdit]);

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (!canEdit && tool !== 'hand' && tool !== 'select') return;

    if (e.button === 2) {
      e.preventDefault();
      startPan(e);
      return;
    }
    if (e.button === 1) {
      startPan(e);
      return;
    }
    if (e.button !== 0) return;

    if (spacePan || tool === 'hand') {
      startPan(e);
      return;
    }

    const elId = (e.target as HTMLElement).closest('[data-el-id]')?.getAttribute('data-el-id') ?? null;

    if (tool === 'connector' && canEdit) {
      if (elId && elId !== 'connector') {
        if (!connectorFrom) setConnectorFrom(elId);
        else if (connectorFrom !== elId) {
          createConnector(connectorFrom, elId);
          setConnectorFrom(null);
        }
      }
      return;
    }

    if (tool === 'select') {
      if (elId) {
        setSelectedId(elId);
        const el = elements.find((x) => x.id === elId);
        if (el && !el.locked && canEdit) {
          dragRef.current = { id: elId, startMX: e.clientX, startMY: e.clientY, origX: el.x, origY: el.y };
        }
      } else {
        emptyClickRef.current = { startMX: e.clientX, startMY: e.clientY };
        startPan(e);
      }
      return;
    }

    if (!canEdit) return;

    if (tool === 'sticky' || tool === 'text') {
      const pos = toCanvas(e.clientX, e.clientY);
      const preset = STICKY_PRESETS[Math.floor(Math.random() * STICKY_PRESETS.length)];
      const id = newElementId();
      const isSticky = tool === 'sticky';
      addElement({
        id,
        type: isSticky ? 'sticky' : 'text',
        x: pos.x - (isSticky ? 100 : 80),
        y: pos.y - (isSticky ? 75 : 20),
        width: isSticky ? 200 : 200,
        height: isSticky ? 150 : 40,
        content: isSticky ? 'New note' : 'Text',
        color: isSticky ? preset.bg : 'transparent',
        borderColor: isSticky ? preset.border : 'transparent',
        textColor: isSticky ? preset.text : '#111827',
        fontSize: isSticky ? 13 : 16,
        textAlign: 'left',
      });
      setSelectedId(id);
      setTool('select');
      return;
    }

    if (tool === 'rect' || tool === 'circle') {
      const pos = toCanvas(e.clientX, e.clientY);
      drawRef.current = { startCX: pos.x, startCY: pos.y };
    }

    if (tool === 'image') fileInputRef.current?.click();
  }, [tool, spacePan, elements, connectorFrom, toCanvas, canEdit, addElement, startPan, createConnector]);

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (panRef.current) {
      const { startMX, startMY, origVX, origVY } = panRef.current;
      setViewport((v) => ({ ...v, x: origVX + e.clientX - startMX, y: origVY + e.clientY - startMY }));
      return;
    }
    if (resizeRef.current) {
      const { id, corner, startMX, startMY, origX, origY, origW, origH } = resizeRef.current;
      const dx = (e.clientX - startMX) / viewport.zoom;
      const dy = (e.clientY - startMY) / viewport.zoom;
      const patch = applyResize(corner, dx, dy, { x: origX, y: origY, w: origW, h: origH });
      setElements((prev) => prev.map((el) => (el.id === id ? { ...el, ...patch } : el)));
      return;
    }
    if (anchorDragRef.current) {
      const pos = toCanvas(e.clientX, e.clientY);
      setAnchorPreview((prev) => (prev ? { ...prev, x: pos.x, y: pos.y } : null));
      return;
    }
    if (dragRef.current) {
      const { id, startMX, startMY, origX, origY } = dragRef.current;
      const dx = (e.clientX - startMX) / viewport.zoom;
      const dy = (e.clientY - startMY) / viewport.zoom;
      setElements((prev) => prev.map((el) => (el.id === id ? { ...el, x: origX + dx, y: origY + dy } : el)));
      return;
    }
    if (drawRef.current) {
      const pos = toCanvas(e.clientX, e.clientY);
      const { startCX, startCY } = drawRef.current;
      setDrawPreview({
        x: Math.min(startCX, pos.x),
        y: Math.min(startCY, pos.y),
        w: Math.abs(pos.x - startCX),
        h: Math.abs(pos.y - startCY),
      });
    }
  }, [viewport.zoom, toCanvas]);

  const handleMouseUp = useCallback((e: React.MouseEvent) => {
    if (panRef.current) {
      if (emptyClickRef.current) {
        const moved = Math.hypot(e.clientX - emptyClickRef.current.startMX, e.clientY - emptyClickRef.current.startMY);
        if (moved < CLICK_THRESHOLD) setSelectedId(null);
        emptyClickRef.current = null;
      }
      panRef.current = null;
      markDirty();
      return;
    }
    if (resizeRef.current) {
      const id = resizeRef.current.id;
      resizeRef.current = null;
      const el = elements.find((x) => x.id === id);
      if (el && canEdit) {
        socket.broadcastNodeUpdate(elementToNode(el));
        markDirty();
      }
      return;
    }
    if (anchorDragRef.current) {
      const { fromId, fromAnchor } = anchorDragRef.current;
      anchorDragRef.current = null;
      setAnchorPreview(null);
      const pos = toCanvas(e.clientX, e.clientY);
      const target = hitElementAt(elements, pos.x, pos.y);
      if (target && target.id !== fromId) {
        const toAnchor = anchorAtPoint(target, pos.x, pos.y, viewport.zoom) ?? pickTargetAnchor(
          elements.find((x) => x.id === fromId)!,
          target,
          fromAnchor,
        );
        createConnector(fromId, target.id, fromAnchor, toAnchor);
      }
      return;
    }
    if (dragRef.current) {
      const id = dragRef.current.id;
      dragRef.current = null;
      const el = elements.find((x) => x.id === id);
      if (el && canEdit) {
        socket.broadcastNodeUpdate(elementToNode(el));
        markDirty();
      }
      return;
    }
    if (drawRef.current && drawPreview) {
      const { w, h } = drawPreview;
      if (w > 20 && h > 20) {
        const id = newElementId();
        const isRect = tool === 'rect';
        addElement({
          id,
          type: isRect ? 'rect' : 'circle',
          x: drawPreview.x,
          y: drawPreview.y,
          width: drawPreview.w,
          height: drawPreview.h,
          content: 'Label',
          color: '#DBEAFE',
          borderColor: '#3B82F6',
          textColor: '#1E3A8A',
          fontSize: 13,
          textAlign: 'center',
        });
        setSelectedId(id);
      }
      drawRef.current = null;
      setDrawPreview(null);
      setTool('select');
    }
  }, [tool, drawPreview, elements, canEdit, socket, markDirty, addElement, toCanvas, viewport.zoom, createConnector]);

  const handleWheel = useCallback((e: React.WheelEvent) => {
    e.preventDefault();
    const rect = containerRef.current!.getBoundingClientRect();
    const mx = e.clientX - rect.left;
    const my = e.clientY - rect.top;
    const factor = e.deltaY < 0 ? 1.08 : 1 / 1.08;
    setViewport((v) => zoomAtPoint(v, mx, my, factor));
    markDirty();
  }, [markDirty]);

  const handleSave = async () => {
    try {
      await autosave.saveNow();
      showToast({ variant: 'green', message: 'Whiteboard saved', icon: { name: 'Presentation' } });
    } catch (e) {
      showToast({ variant: 'red', message: e instanceof Error ? e.message : 'Save failed' });
    }
  };

  const handleDeleteBoard = async () => {
    if (!workspaceId || !whiteboardId) return;
    setDeletingBoard(true);
    try {
      await deleteWhiteboard(workspaceId, whiteboardId);
      showToast({ variant: 'yellow', message: 'Whiteboard archived', icon: { name: 'Archive' } });
      navigate(`/workspaces/${workspaceId}/whiteboards`);
    } catch (e) {
      showToast({ variant: 'red', message: e instanceof Error ? e.message : 'Delete failed' });
    } finally {
      setDeletingBoard(false);
      setDeleteBoardOpen(false);
    }
  };

  const handleCloneBoard = async () => {
    if (!workspaceId || !whiteboardId) return;
    setMoreOpen(false);
    try {
      const board = await cloneWhiteboard(workspaceId, whiteboardId);
      showToast({ variant: 'green', message: 'Whiteboard cloned', icon: { name: 'Presentation' } });
      navigate(`/workspaces/${workspaceId}/whiteboards/${board.id}`);
    } catch (e) {
      showToast({ variant: 'red', message: e instanceof Error ? e.message : 'Clone failed' });
    }
  };

  const handleImageFile = async (file: File) => {
    if (!workspaceId || !whiteboardId || !canEdit) return;
    try {
      const uploaded = await uploadWhiteboardAttachment(workspaceId, whiteboardId, file);
      const rect = containerRef.current?.getBoundingClientRect();
      const pos = rect
        ? screenToCanvas(rect.width / 2 + rect.left, rect.height / 2 + rect.top, rect, viewport)
        : { x: 400, y: 300 };
      const id = newElementId();
      addElement({
        id,
        type: 'image',
        x: pos.x - 150,
        y: pos.y - 100,
        width: 300,
        height: 200,
        fileId: uploaded.fileId,
        color: 'transparent',
      });
      setSelectedId(id);
      setTool('select');
    } catch (e) {
      showToast({ variant: 'red', message: e instanceof Error ? e.message : 'Upload failed' });
    }
  };

  const fitToScreen = () => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    setViewport(fitElementsToScreen(elements, rect.width, rect.height));
    markDirty();
  };

  const cursor = spacePan || tool === 'hand' || panRef.current
    ? (panRef.current ? 'grabbing' : 'grab')
    : tool === 'connector' ? 'crosshair'
    : ['rect', 'circle', 'sticky', 'text', 'image'].includes(tool) ? 'crosshair'
    : 'default';

  const renderConnectors = () => connectors.map((conn) => {
    const from = elements.find((e) => e.id === conn.fromId);
    const to = elements.find((e) => e.id === conn.toId);
    if (!from || !to) return null;
    const { p1, p2 } = resolveConnectorPoints(from, to, conn.fromAnchor, conn.toAnchor);
    const color = conn.borderColor ?? '#6B7280';
    const isSelected = selectedId === conn.id;
    const mx = (p1.x + p2.x) / 2;
    const my = (p1.y + p2.y) / 2;
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const cx = mx - dy * 0.1;
    const cy = my + dx * 0.1;
    const d = `M ${p1.x} ${p1.y} Q ${cx} ${cy} ${p2.x} ${p2.y}`;
    const markerId = `arrow-${conn.id}`;
    return (
      <g key={conn.id}>
        <defs>
          <marker id={markerId} markerWidth="10" markerHeight="7" refX="9" refY="3.5" orient="auto">
            <polygon points="0 0, 10 3.5, 0 7" fill={color} />
          </marker>
        </defs>
        <path d={d} fill="none" stroke="transparent" strokeWidth="12" style={{ cursor: 'pointer' }} data-el-id={conn.id} onClick={() => setSelectedId(conn.id)} />
        <path d={d} fill="none" stroke={color} strokeWidth={isSelected ? 2.5 : 1.5} markerEnd={`url(#${markerId})`} style={{ pointerEvents: 'none' }} />
      </g>
    );
  });

  const renderElement = (el: WBElement) => {
    const isSelected = selectedId === el.id;
    const isEditing = editingTextId === el.id;
    const isConnSource = connectorFrom === el.id;
    const base: React.CSSProperties = {
      position: 'absolute', left: el.x, top: el.y, width: el.width, height: el.height,
      userSelect: 'none', boxSizing: 'border-box', zIndex: el.zIndex ?? (isSelected ? 50 : 1),
      cursor: tool === 'select' ? 'grab' : cursor,
    };
    const commonProps = {
      'data-el-id': el.id,
      onDoubleClick: () => { if (tool === 'select' && canEdit) setEditingTextId(el.id); },
    };

    if (el.type === 'sticky') {
      return (
        <div key={el.id} {...commonProps} style={{
          ...base, background: el.color ?? '#FEF08A', border: `1.5px solid ${el.borderColor ?? '#EAB308'}`,
          borderRadius: 6, boxShadow: isSelected ? '0 0 0 2.5px #22C55E, 0 8px 24px rgba(0,0,0,0.15)' : '0 4px 12px rgba(0,0,0,0.12)',
          padding: '14px 14px 20px', display: 'flex', flexDirection: 'column',
          outline: isConnSource ? '2px dashed #22C55E' : undefined,
        }}>
          {isEditing ? (
            <textarea
              autoFocus
              data-wb-sticky-id={el.id}
              value={el.content ?? ''}
              onChange={(ev) => {
                updateEl(el.id, { content: ev.target.value }, false);
                detectSlashInSticky(el.id, ev.target.value, ev.target);
              }}
              style={{ flex: 1, background: 'transparent', border: 'none', outline: 'none', resize: 'none', fontSize: el.fontSize ?? 13, color: el.textColor ?? '#713F12', fontFamily: 'inherit', lineHeight: 1.5 }}
              onBlur={() => setEditingTextId(null)}
              onMouseDown={(e) => e.stopPropagation()}
            />
          ) : (
            <p style={{ margin: 0, fontSize: el.fontSize ?? 13, color: el.textColor ?? '#713F12', lineHeight: 1.55, whiteSpace: 'pre-wrap', flex: 1, overflow: 'hidden' }}>
              {renderStickyContentWithMentions(el.content ?? '')}
            </p>
          )}
        </div>
      );
    }

    if (el.type === 'text') {
      return (
        <div key={el.id} {...commonProps} style={{ ...base, outline: isSelected ? '2px solid #22C55E' : isConnSource ? '2px dashed #22C55E' : 'none', outlineOffset: 2, minHeight: 30 }}>
          {isEditing ? (
            <textarea autoFocus value={el.content ?? ''} onChange={(ev) => updateEl(el.id, { content: ev.target.value }, false)} style={{ width: '100%', height: '100%', background: 'transparent', border: 'none', outline: 'none', resize: 'none', fontSize: el.fontSize ?? 16, color: el.textColor ?? '#111827', fontFamily: 'inherit', lineHeight: 1.4, textAlign: el.textAlign ?? 'left', fontWeight: (el.fontSize ?? 16) >= 20 ? 700 : 400 }}
              onBlur={() => setEditingTextId(null)}
              onMouseDown={(e) => e.stopPropagation()} />
          ) : (
            <p style={{ margin: 0, fontSize: el.fontSize ?? 16, color: el.textColor ?? '#111827', textAlign: el.textAlign ?? 'left', lineHeight: 1.4, whiteSpace: 'pre-wrap', fontWeight: (el.fontSize ?? 16) >= 20 ? 700 : 400 }}>{el.content}</p>
          )}
        </div>
      );
    }

    if (el.type === 'rect' || el.type === 'circle') {
      return (
        <div key={el.id} {...commonProps} style={{
          ...base, background: el.color ?? '#DBEAFE', border: `${el.borderWidth ?? 1.5}px solid ${el.borderColor ?? '#3B82F6'}`,
          borderRadius: el.type === 'circle' ? '50%' : 8,
          boxShadow: isSelected ? '0 0 0 2.5px #22C55E, 0 4px 16px rgba(0,0,0,0.1)' : '0 2px 8px rgba(0,0,0,0.08)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          outline: isConnSource ? '2px dashed #22C55E' : undefined,
        }}>
          {!isEditing ? (
            <p style={{ margin: 0, fontSize: el.fontSize ?? 13, color: el.textColor ?? '#1E3A8A', textAlign: 'center', whiteSpace: 'pre-wrap', lineHeight: 1.4, fontWeight: 500, pointerEvents: 'none' }}>{el.content}</p>
          ) : (
            <textarea autoFocus value={el.content ?? ''} onChange={(ev) => updateEl(el.id, { content: ev.target.value }, false)} style={{ position: 'absolute', inset: 0, background: 'transparent', border: 'none', outline: 'none', resize: 'none', fontSize: el.fontSize ?? 13, color: el.textColor ?? '#1E3A8A', fontFamily: 'inherit', lineHeight: 1.4, textAlign: 'center', padding: 8 }}
              onBlur={() => setEditingTextId(null)}
              onMouseDown={(e) => e.stopPropagation()} />
          )}
        </div>
      );
    }

    if (el.type === 'image' && el.fileId && workspaceId && whiteboardId) {
      return (
        <div key={el.id} {...commonProps} style={{ ...base, outline: isSelected ? '2.5px solid #22C55E' : 'none', outlineOffset: 2, borderRadius: 6, overflow: 'hidden' }}>
          <WhiteboardAuthImage workspaceId={workspaceId} whiteboardId={whiteboardId} fileId={el.fileId} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', pointerEvents: 'none' }} />
        </div>
      );
    }

    return null;
  };

  const renderProperties = () => {
    if (!selectedEl || selectedEl.type === 'connector') {
      if (selectedEl?.type === 'connector') {
        return (
          <div>
            <p style={{ fontSize: 11, fontWeight: 600, color: '#667085', textTransform: 'uppercase', letterSpacing: '0.05em', margin: '0 0 16px' }}>Connector</p>
            <label style={{ fontSize: 12, color: '#667085', display: 'block', marginBottom: 6 }}>Color</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 16 }}>
              {SHAPE_BORDERS.map((c) => (
                <button key={c} type="button" onClick={() => updateEl(selectedEl.id, { borderColor: c })} disabled={!canEdit}
                  style={{ width: 24, height: 24, borderRadius: '50%', background: c, border: selectedEl.borderColor === c ? '2px solid #111' : '2px solid transparent', cursor: canEdit ? 'pointer' : 'not-allowed' }} />
              ))}
            </div>
            {canEdit ? <ActionButton text="Delete" icon={Trash2} color="danger" onClick={() => deleteEl(selectedEl.id)} style={{ width: '100%' }} /> : null}
          </div>
        );
      }
      return (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', textAlign: 'center', color: '#667085', padding: '48px 0' }}>
          <MousePointer2 size={32} style={{ opacity: 0.2, marginBottom: 12 }} />
          <p style={{ fontSize: 12, margin: 0 }}>Select an element to edit its properties</p>
        </div>
      );
    }

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
        <p style={{ fontSize: 11, fontWeight: 600, color: '#667085', textTransform: 'uppercase', letterSpacing: '0.05em', margin: 0 }}>
          {selectedEl.type === 'sticky' ? 'Sticky Note' : selectedEl.type === 'text' ? 'Text' : selectedEl.type === 'rect' ? 'Rectangle' : selectedEl.type === 'circle' ? 'Circle' : 'Image'}
        </p>

        {selectedEl.type !== 'image' && canEdit ? (
          <div>
            <label style={{ fontSize: 12, color: '#667085', display: 'block', marginBottom: 4 }}>Content</label>
            <textarea value={selectedEl.content ?? ''} onChange={(e) => updateEl(selectedEl.id, { content: e.target.value }, false)}
              style={{ width: '100%', fontSize: 12, borderRadius: 6, border: '1px solid #D0D5DD', padding: 8, resize: 'none', minHeight: 64, boxSizing: 'border-box' }} />
          </div>
        ) : null}

        {canEdit ? (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
            <div>
              <label style={{ fontSize: 12, color: '#667085', display: 'block', marginBottom: 4 }}>Width</label>
              <input type="number" min={40} value={Math.round(selectedEl.width)} onChange={(e) => updateEl(selectedEl.id, { width: parseInt(e.target.value, 10) || 40 })}
                style={{ width: '100%', height: 28, fontSize: 12, border: '1px solid #D0D5DD', borderRadius: 6, padding: '0 8px', boxSizing: 'border-box' }} />
            </div>
            <div>
              <label style={{ fontSize: 12, color: '#667085', display: 'block', marginBottom: 4 }}>Height</label>
              <input type="number" min={30} value={Math.round(selectedEl.height)} onChange={(e) => updateEl(selectedEl.id, { height: parseInt(e.target.value, 10) || 30 })}
                style={{ width: '100%', height: 28, fontSize: 12, border: '1px solid #D0D5DD', borderRadius: 6, padding: '0 8px', boxSizing: 'border-box' }} />
            </div>
          </div>
        ) : null}

        {selectedEl.type !== 'image' && selectedEl.type !== 'text' && canEdit ? (
          <div>
            <label style={{ fontSize: 12, color: '#667085', display: 'block', marginBottom: 6 }}>Fill</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {(selectedEl.type === 'sticky' ? STICKY_PRESETS.map((s) => s.bg) : SHAPE_FILLS).map((c) => (
                <button key={c} type="button" onClick={() => updateEl(selectedEl.id, { color: c })}
                  style={{ width: 24, height: 24, borderRadius: 4, background: c, border: selectedEl.color === c ? '2px solid #22C55E' : '2px solid #e2e8f0', cursor: 'pointer' }} />
              ))}
            </div>
          </div>
        ) : null}

        {canEdit && selectedEl.type !== 'image' ? (
          <div>
            <label style={{ fontSize: 12, color: '#667085', display: 'block', marginBottom: 6 }}>Text color</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {TEXT_COLORS.map((c) => (
                <button key={c} type="button" onClick={() => updateEl(selectedEl.id, { textColor: c })}
                  style={{ width: 24, height: 24, borderRadius: '50%', background: c, border: selectedEl.textColor === c ? '2px solid #22C55E' : '2px solid #e2e8f0', cursor: 'pointer' }} />
              ))}
            </div>
          </div>
        ) : null}

        {canEdit ? (
          <div style={{ borderTop: '1px solid #EAECF0', paddingTop: 8, display: 'flex', flexDirection: 'column', gap: 4 }}>
            <ActionButton text={selectedEl.locked ? 'Unlock' : 'Lock element'} icon={selectedEl.locked ? Unlock : Lock} color="gray" onClick={() => updateEl(selectedEl.id, { locked: !selectedEl.locked })} style={{ width: '100%', justifyContent: 'flex-start' }} />
            <ActionButton text="Delete element" icon={Trash2} color="gray" onClick={() => deleteEl(selectedEl.id)} style={{ width: '100%', justifyContent: 'flex-start', color: '#B42318' }} />
          </div>
        ) : null}
      </div>
    );
  };

  if (loading) return <div style={{ padding: 32, color: '#667085' }}>Loading whiteboard…</div>;
  if (restrictedAccess) {
    return (
      <ArchivedElementRestrictedView
        kind="whiteboard"
        elementLabel={restrictedAccess.title}
        workspaceId={restrictedAccess.workspaceId}
        archivedAt={restrictedAccess.archivedAt}
        archivedBy={restrictedAccess.archivedBy}
      />
    );
  }
  if (error) return <div style={{ padding: 32, color: '#B42318' }} role="alert">{error}</div>;
  if (caps.canViewWhiteboard === false) {
    return <div style={{ padding: 32, color: '#667085' }}>You do not have permission to view this whiteboard.</div>;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', background: '#FFFFFF', overflow: 'hidden', position: 'relative' }}>
      {isArchived && workspaceId ? (
        <div style={{ padding: '8px 16px 0', flexShrink: 0 }}>
          <ArchivedElementBanner workspaceId={workspaceId} elementLabel={title} />
        </div>
      ) : null}
      <header style={{ height: 48, display: 'flex', alignItems: 'center', gap: 12, padding: '0 16px', borderBottom: '1px solid #EAECF0', flexShrink: 0, zIndex: 30 }}>
        <button type="button" onClick={() => navigate(`/workspaces/${workspaceId}/whiteboards`)}
          style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: 12, color: '#667085', border: 'none', background: 'transparent', cursor: 'pointer' }}>
          <ChevronLeft size={14} /> <span>Whiteboards</span>
        </button>
        <ChevronRight size={14} color="#D0D5DD" />
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
          {editingTitle && canEdit ? (
            <input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} onBlur={() => { setEditingTitle(false); markDirty(); }}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === 'Escape') setEditingTitle(false); }}
              style={{ fontWeight: 600, fontSize: 14, border: 'none', borderBottom: '1px solid #111827', outline: 'none', minWidth: 192 }} />
          ) : (
            <>
              <h1 style={{ fontWeight: 600, fontSize: 14, margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{title}</h1>
              {canEdit ? (
                <button
                  type="button"
                  title="Rename whiteboard"
                  onClick={() => setEditingTitle(true)}
                  style={{
                    width: 24, height: 24, display: 'flex', alignItems: 'center', justifyContent: 'center',
                    border: 'none', background: 'transparent', color: '#667085', cursor: 'pointer', borderRadius: 6, flexShrink: 0,
                  }}
                >
                  <PenLine size={14} />
                </button>
              ) : null}
            </>
          )}
        </div>
        <div style={{ flex: 1 }} />

        {socket.reconnecting ? (
          <span style={{ fontSize: 11, color: '#B54708' }}>Reconnecting…</span>
        ) : null}

        {socket.presence.length > 0 ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            {socket.presence.slice(0, 5).map((u) => (
              <span key={u.userId} title={u.displayName} style={{
                width: 24, height: 24, borderRadius: '50%', background: '#E0E7FF', color: '#3730A3',
                fontSize: 10, fontWeight: 600, display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
              }}>{u.initials}</span>
            ))}
          </div>
        ) : null}

        {canEdit ? <WhiteboardSaveStatus status={autosave.status} savedAt={autosave.savedAt} error={autosave.error} /> : null}

        <ActionButton text="" icon={Undo2} color="gray" enabled={false} title="Undo (coming soon)" />
        <ActionButton text="" icon={Redo2} color="gray" enabled={false} title="Redo (coming soon)" />

        {canEdit ? (
          <ActionButton text="Save" icon={Save} color="black" onClick={() => void handleSave()} enabled={autosave.status !== 'saving'} />
        ) : null}

        {(canEdit || canManage) ? (
          <div style={{ position: 'relative' }}>
            <ActionButton text="" icon={MoreHorizontal} color="gray" onClick={() => setMoreOpen(!moreOpen)} />
            {moreOpen ? (
              <div style={{ position: 'absolute', top: 36, right: 0, background: '#FFF', border: '1px solid #EAECF0', borderRadius: 8, boxShadow: '0 4px 12px rgba(0,0,0,0.1)', minWidth: 160, zIndex: 50 }}>
                {canEdit ? (
                  <button type="button" onClick={() => void handleCloneBoard()}
                    style={{ width: '100%', padding: '8px 12px', border: 'none', background: 'transparent', display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#344054', cursor: 'pointer' }}>
                    <Copy size={14} /> Clone
                  </button>
                ) : null}
                {canManage ? (
                  <button type="button" onClick={() => { setDeleteBoardOpen(true); setMoreOpen(false); }}
                    style={{ width: '100%', padding: '8px 12px', border: 'none', background: 'transparent', display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#B42318', cursor: 'pointer' }}>
                    <Trash2 size={14} /> Archive
                  </button>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}
      </header>

      <div style={{ display: 'flex', flex: 1, overflow: 'hidden', position: 'relative' }}>
        <div style={{
          position: 'absolute', left: 16, top: '50%', transform: 'translateY(-50%)', zIndex: 20,
          display: 'flex', flexDirection: 'column', gap: 4, background: '#FFFFFF', border: '1px solid #EAECF0',
          borderRadius: 12, boxShadow: '0 4px 12px rgba(0,0,0,0.08)', padding: 6,
        }}>
          {TOOLS.map((t) => {
            const Icon = t.icon;
            const isActive = tool === t.id;
            const isConnSrc = t.id === 'connector' && connectorFrom !== null;
            const disabled = !canEdit && t.id !== 'select' && t.id !== 'hand';
            return (
              <button key={t.id} type="button" title={`${t.label}${t.shortcut ? ` (${t.shortcut})` : ''}`}
                disabled={disabled}
                onClick={() => { if (!disabled) { setTool(t.id); if (t.id === 'image') fileInputRef.current?.click(); } }}
                style={{
                  width: 36, height: 36, display: 'flex', alignItems: 'center', justifyContent: 'center', borderRadius: 8, border: 'none',
                  background: isActive ? '#111827' : isConnSrc ? '#E5E7EB' : 'transparent',
                  color: isActive ? '#FFFFFF' : '#667085', cursor: disabled ? 'not-allowed' : 'pointer', opacity: disabled ? 0.4 : 1,
                }}>
                <Icon size={16} />
              </button>
            );
          })}
        </div>

        <div ref={containerRef} style={{
          flex: 1, overflow: 'hidden', position: 'relative', cursor,
          backgroundImage: 'radial-gradient(circle, #d1d5db 1px, transparent 1px)',
          backgroundSize: `${20 * viewport.zoom}px ${20 * viewport.zoom}px`,
          backgroundPosition: `${viewport.x % (20 * viewport.zoom)}px ${viewport.y % (20 * viewport.zoom)}px`,
          backgroundColor: '#fafafa',
        }}
          onContextMenu={(e) => e.preventDefault()}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          onWheel={handleWheel}
        >
          <div style={{
            position: 'absolute', transformOrigin: '0 0',
            transform: `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.zoom})`,
            width: 4000, height: 4000,
          }}>
            <svg style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', overflow: 'visible', pointerEvents: 'none' }}>
              <g style={{ pointerEvents: 'all' }}>{renderConnectors()}</g>
            </svg>
            {nonConnectors.map(renderElement)}
            {selectedEl && selectedEl.type !== 'connector' && tool === 'select' ? (
              <WhiteboardSelectionOverlay
                element={selectedEl}
                canEdit={canEdit}
                onResizeStart={handleResizeStart}
                onAnchorStart={handleAnchorStart}
              />
            ) : null}
            {anchorPreview ? (() => {
              const from = elements.find((e) => e.id === anchorPreview.fromId);
              if (!from) return null;
              const p1 = getAnchorPoint(from, anchorPreview.fromAnchor);
              const color = '#6B7280';
              const mx = (p1.x + anchorPreview.x) / 2;
              const my = (p1.y + anchorPreview.y) / 2;
              const dx = anchorPreview.x - p1.x;
              const dy = anchorPreview.y - p1.y;
              const cx = mx - dy * 0.08;
              const cy = my + dx * 0.08;
              const d = `M ${p1.x} ${p1.y} Q ${cx} ${cy} ${anchorPreview.x} ${anchorPreview.y}`;
              return (
                <svg key="anchor-preview" style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', overflow: 'visible', pointerEvents: 'none', zIndex: 200 }}>
                  <path d={d} fill="none" stroke={color} strokeWidth={1.5} strokeDasharray="6 4" />
                </svg>
              );
            })() : null}
            {drawPreview && drawPreview.w > 0 && drawPreview.h > 0 ? (
              <div style={{
                position: 'absolute', left: drawPreview.x, top: drawPreview.y, width: drawPreview.w, height: drawPreview.h,
                border: '2px dashed #22C55E', background: 'rgba(34,197,94,0.06)', borderRadius: tool === 'circle' ? '50%' : 6, pointerEvents: 'none',
              }} />
            ) : null}
          </div>

          {connectorFrom ? (
            <div style={{
              position: 'absolute', top: 16, left: '50%', transform: 'translateX(-50%)', zIndex: 20,
              background: '#111827', color: '#FFFFFF', fontSize: 12, padding: '6px 12px', borderRadius: 999,
              display: 'flex', alignItems: 'center', gap: 8, boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
            }}>
              <ArrowUpRight size={14} /> Click another element to connect · Esc to cancel
            </div>
          ) : null}
        </div>

        <div style={{ width: 240, borderLeft: '1px solid #EAECF0', flexShrink: 0, overflowY: 'auto', padding: 16 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20, minHeight: '100%' }}>
            <div style={!selectedEl ? { flex: 1 } : undefined}>{renderProperties()}</div>
            {whiteboardId ? (
              <div style={{ borderTop: '1px solid #EAECF0', paddingTop: 16 }}>
                <WhiteboardReferencedBy whiteboardId={whiteboardId} />
              </div>
            ) : null}
          </div>
        </div>
      </div>

      <div style={{
        position: 'absolute', bottom: 20, right: 264, zIndex: 20, display: 'flex', alignItems: 'center', gap: 4,
        background: '#FFFFFF', border: '1px solid #EAECF0', borderRadius: 12, boxShadow: '0 4px 12px rgba(0,0,0,0.08)', padding: '6px 8px',
      }}>
        <button type="button" onClick={() => { setViewport((v) => ({ ...v, zoom: Math.max(0.1, v.zoom / 1.2) })); markDirty(); }} style={zoomBtnStyle}><ZoomOut size={14} /></button>
        <span style={{ fontSize: 12, color: '#667085', width: 48, textAlign: 'center', fontWeight: 500 }}>{Math.round(viewport.zoom * 100)}%</span>
        <button type="button" onClick={() => { setViewport((v) => ({ ...v, zoom: Math.min(4, v.zoom * 1.2) })); markDirty(); }} style={zoomBtnStyle}><ZoomIn size={14} /></button>
        <div style={{ width: 1, height: 16, background: '#EAECF0', margin: '0 4px' }} />
        <button type="button" onClick={fitToScreen} style={zoomBtnStyle}><Maximize2 size={14} /></button>
        <button type="button" onClick={() => { setViewport({ ...DEFAULT_VIEWPORT }); markDirty(); }} style={{ ...zoomBtnStyle, fontSize: 10, fontWeight: 700 }}>1:1</button>
      </div>

      <input ref={fileInputRef} type="file" accept="image/*" style={{ display: 'none' }}
        onChange={(e) => { const f = e.target.files?.[0]; if (f) void handleImageFile(f); e.target.value = ''; }} />

      <ConfirmDeleteModal
        isOpen={deleteBoardOpen}
        title="Archive whiteboard?"
        message="This whiteboard will move to the workspace Archive."
        itemLabel={title}
        requireTypedConfirm={false}
        confirmButtonLabel="Archive"
        loading={deletingBoard}
        onConfirm={() => void handleDeleteBoard()}
        onCancel={() => setDeleteBoardOpen(false)}
      />
      {slashPicker}
    </div>
  );
}

const zoomBtnStyle: React.CSSProperties = {
  width: 28, height: 28, display: 'flex', alignItems: 'center', justifyContent: 'center',
  borderRadius: 8, border: 'none', background: 'transparent', color: '#667085', cursor: 'pointer',
};
