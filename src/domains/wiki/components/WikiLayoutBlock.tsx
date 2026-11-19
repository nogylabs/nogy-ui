import { useContext, useMemo, useRef, useState } from 'react';
import type { MacroBlock } from '../blocks/types';
import WikiContentRenderer from '../macros/WikiContentRenderer';
import {
  columnBlocksToMarkdown,
  layoutGridTemplate,
  markdownToColumnBlocks,
  parseLayoutMacroBody,
  parseLayoutRatio,
  serializeLayoutMacroBody,
  type LayoutPayload,
} from '../blocks/layout/wiki-layout-contract';
import {
  WikiLayoutEditContext,
  WikiLayoutViewContext,
} from '../blocks/layout/wiki-layout-nested-context';

type Props = {
  block: MacroBlock;
  pageId: string;
  isEditing: boolean;
  onConfigure?: () => void;
  onUpdate?: (patch: Partial<MacroBlock>) => void;
  onNavigate?: (pageId: string) => void;
};

/** Freezes the seed so live column echoes do not reset the nested editor caret. */
function ColumnEditorSlot({
  columnKey,
  markdown,
  onChange,
}: {
  columnKey: string;
  markdown: string;
  onChange: (markdown: string) => void;
}) {
  const ctx = useContext(WikiLayoutEditContext);
  const [seed] = useState(markdown);
  if (!ctx) {
    return (
      <textarea
        className="wiki-layout-column-editor"
        defaultValue={seed}
        placeholder="Column content…"
        onChange={(e) => onChange(e.target.value)}
      />
    );
  }
  return <>{ctx.renderColumnEditor({ columnKey, initialMarkdown: seed, onMarkdownChange: onChange })}</>;
}

export default function WikiLayoutBlock({
  block,
  pageId,
  isEditing,
  onConfigure,
  onUpdate,
  onNavigate,
}: Props) {
  const view = useContext(WikiLayoutViewContext);
  const parsed = useMemo(
    () => parseLayoutMacroBody(block.attributes, block.body ?? ''),
    [block.attributes, block.body]
  );
  // Several columns can flush in the same tick (save); always merge into the latest payload.
  const latestRef = useRef<{ attributes: Record<string, string>; payload: LayoutPayload } | null>(
    null
  );
  if (parsed.ok) latestRef.current = { attributes: block.attributes, payload: parsed.payload };

  if (!parsed.ok) {
    return (
      <div className="wiki-layout-unsupported" data-wiki-layout="unsupported">
        <div className="wiki-layout-unsupported-title">Unsupported layout</div>
        <p className="wiki-layout-unsupported-copy">
          This layout cannot be edited here. Source Markdown is preserved.
        </p>
        {isEditing && onConfigure ? (
          <button type="button" className="wiki-btn wiki-btn-sm" onClick={onConfigure}>
            View source attributes
          </button>
        ) : null}
        <pre className="wiki-layout-unsupported-raw">{block.raw || block.body}</pre>
      </div>
    );
  }

  const { preset, payload } = parsed;
  const ratio = parseLayoutRatio(preset, block.attributes.ratio);
  const columnRevision = `${preset}:${payload.columns.map((c) => c.id).join(',')}`;

  const updateColumnMarkdown = (columnIndex: number, markdown: string) => {
    const latest = latestRef.current;
    if (!onUpdate || !latest) return;
    const columns = latest.payload.columns.map((col, i) =>
      i === columnIndex ? { ...col, blocks: markdownToColumnBlocks(markdown) } : col
    );
    const nextPayload = { columns };
    latestRef.current = { attributes: latest.attributes, payload: nextPayload };
    onUpdate({
      attributes: latest.attributes,
      body: `\n${serializeLayoutMacroBody(nextPayload)}\n`,
    });
  };

  return (
    <div
      className={`wiki-layout-block${isEditing ? ' is-editing' : ''}`}
      data-wiki-layout={preset}
    >
      {isEditing ? <div className="wiki-layout-badge">Column layout</div> : null}
      <div
        className="wiki-layout-grid"
        style={{ gridTemplateColumns: layoutGridTemplate(preset, ratio) }}
      >
        {payload.columns.map((col, index) => {
          const md = columnBlocksToMarkdown(col.blocks);
          return (
            <div key={col.id} className="wiki-layout-column" data-column-id={col.id}>
              {isEditing ? (
                <>
                  <div className="wiki-layout-column-label">Column {index + 1}</div>
                  <ColumnEditorSlot
                    key={`${col.id}:${columnRevision}`}
                    columnKey={`${col.id}:${columnRevision}`}
                    markdown={md}
                    onChange={(next) => updateColumnMarkdown(index, next)}
                  />
                </>
              ) : md.trim() ? (
                <WikiContentRenderer
                  markdown={md}
                  pageId={pageId}
                  childNodes={view.childNodes ?? []}
                  attachments={view.attachments ?? []}
                  isEditing={false}
                  onNavigate={onNavigate}
                  onImageClick={view.onImageClick}
                  onDiagramOpen={view.onDiagramOpen}
                  onDownloadAttachment={view.onDownloadAttachment}
                  onOpenActivity={view.onOpenActivity}
                />
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
