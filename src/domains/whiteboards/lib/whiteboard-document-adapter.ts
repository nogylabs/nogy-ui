import type {
  WhiteboardAnchorSide,
  WhiteboardDocumentV1,
  WhiteboardEdge,
  WhiteboardNode,
  WhiteboardViewport,
} from '../api/whiteboard-api';
import { DEFAULT_VIEWPORT } from './whiteboard-viewport';

export type WhiteboardTool = 'select' | 'hand' | 'sticky' | 'text' | 'rect' | 'circle' | 'connector' | 'image';
export type TextAlign = 'left' | 'center' | 'right';

export type WBElement = {
  id: string;
  type: 'sticky' | 'text' | 'rect' | 'circle' | 'connector' | 'image';
  x: number;
  y: number;
  width: number;
  height: number;
  content?: string;
  color?: string;
  textColor?: string;
  fontSize?: number;
  textAlign?: TextAlign;
  borderColor?: string;
  borderWidth?: number;
  fromId?: string;
  toId?: string;
  fromAnchor?: WhiteboardAnchorSide;
  toAnchor?: WhiteboardAnchorSide;
  zIndex?: number;
  locked?: boolean;
  fileId?: string;
};

let idCounter = 0;
export function newElementId(): string {
  idCounter += 1;
  return `el-${Date.now()}-${idCounter}`;
}

export function createEmptyDocument(): WhiteboardDocumentV1 {
  return {
    schemaVersion: 1,
    viewport: { ...DEFAULT_VIEWPORT },
    nodes: [],
    edges: [],
  };
}

function edgeToConnector(edge: WhiteboardEdge): WBElement {
  return {
    id: edge.id,
    type: 'connector',
    x: 0,
    y: 0,
    width: 0,
    height: 0,
    fromId: edge.fromId,
    toId: edge.toId,
    borderColor: edge.borderColor,
    fromAnchor: edge.fromAnchor,
    toAnchor: edge.toAnchor,
  };
}

function connectorToEdge(el: WBElement): WhiteboardEdge {
  const edge: WhiteboardEdge = {
    id: el.id,
    fromId: el.fromId!,
    toId: el.toId!,
  };
  if (el.borderColor) edge.borderColor = el.borderColor;
  if (el.fromAnchor) edge.fromAnchor = el.fromAnchor;
  if (el.toAnchor) edge.toAnchor = el.toAnchor;
  return edge;
}

function nodeToElement(node: WhiteboardNode): WBElement {
  return {
    id: node.id,
    type: node.type,
    x: node.x,
    y: node.y,
    width: node.width,
    height: node.height,
    ...(node.content !== undefined ? { content: node.content } : {}),
    ...(node.color !== undefined ? { color: node.color } : {}),
    ...(node.borderColor !== undefined ? { borderColor: node.borderColor } : {}),
    ...(node.textColor !== undefined ? { textColor: node.textColor } : {}),
    ...(node.fontSize !== undefined ? { fontSize: node.fontSize } : {}),
    ...(node.textAlign !== undefined ? { textAlign: node.textAlign } : {}),
    ...(node.locked !== undefined ? { locked: node.locked } : {}),
    ...(node.fileId !== undefined ? { fileId: node.fileId } : {}),
  };
}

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

export function documentToElements(doc: WhiteboardDocumentV1 | null | undefined): {
  elements: WBElement[];
  viewport: WhiteboardViewport;
} {
  if (!doc || doc.schemaVersion !== 1) {
    return { elements: [], viewport: { ...DEFAULT_VIEWPORT } };
  }
  const nodes = (doc.nodes ?? []).map(nodeToElement);
  const connectors = (doc.edges ?? []).map(edgeToConnector);
  return {
    elements: [...nodes, ...connectors],
    viewport: doc.viewport ? { ...doc.viewport } : { ...DEFAULT_VIEWPORT },
  };
}

export function elementsToDocument(
  elements: WBElement[],
  viewport: WhiteboardViewport,
): WhiteboardDocumentV1 {
  const nodes = elements.filter((e) => e.type !== 'connector').map(elementToNode);
  const edges = elements.filter((e) => e.type === 'connector').map(connectorToEdge);
  return {
    schemaVersion: 1,
    viewport: { ...viewport },
    nodes,
    edges,
  };
}
