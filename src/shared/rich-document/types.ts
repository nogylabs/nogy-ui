/** NG-517 — editor-agnostic rich document contracts. */

export type RichImageAlign = 'left' | 'center' | 'right';

export type RichImageCrop = {
  x: number;
  y: number;
  width: number;
  height: number;
};

/** Source-agnostic layout identity — persisted via canonical figure block (Phase 3). */
export type RichImageNode = {
  persistSrc: string;
  width: number;
  align: RichImageAlign;
  alt?: string;
  crop?: RichImageCrop | null;
  /** Adapter hint only — not required to patch markdown */
  attachmentId?: string;
  /** Future: `data-nogira-image-id` */
  imageNodeId?: string;
};

export type RichDocumentImageHint = {
  persistSrc: string;
  alt?: string;
  width?: number;
  align?: RichImageAlign;
  crop?: RichImageCrop | null;
  attachmentId?: string;
};

export type RichDocumentAttachment = {
  attachmentId: string;
  fileName: string;
  mimeType: string;
  persistSrc: string;
  thumbnailUrl?: string;
};

export type RichDocumentHostKind = 'wiki' | 'activity';

/** Host adapter — no Toast imports (NG-517). */
export interface RichDocumentHostAdapter {
  hostKind: RichDocumentHostKind;
  canEdit: boolean;
  canView: boolean;
  listAttachments(): Promise<RichDocumentAttachment[]>;
  uploadAttachment(file: File): Promise<{ persistSrc: string; attachmentId: string }>;
  resolveEditorUrl(persistSrc: string): string;
  fetchBlob(persistSrc: string): Promise<Blob>;
}
