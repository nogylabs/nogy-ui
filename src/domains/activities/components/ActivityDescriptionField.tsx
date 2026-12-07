import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { normalizeRichMarkdown } from '../../../shared/rich-document/serializer/normalize-rich-markdown';
import RichDocumentEditorTabs, {
  type RichDocumentEditorTab,
} from '../../../shared/rich-document/editor/RichDocumentEditorTabs';
import type { RichDocumentEditorHandle } from '../../../shared/rich-document/editor/RichDocumentEditorHandle';
import { useMentionPickerController } from '../../../shared/rich-document/picker/useMentionPickerController';
import LazyActivityEditor from './LazyActivityEditor';
import ActivityMarkdownRenderer from './ActivityMarkdownRenderer';
import ActivityFormatToolbar from './ActivityFormatToolbar';
import ActivityInsertTableModal from './ActivityInsertTableModal';
import ActivityInsertLinkModal from './ActivityInsertLinkModal';
import ActivityInsertImageModal from './ActivityInsertImageModal';
import ActivityInsertMermaidModal from './ActivityInsertMermaidModal';
import '../../../domains/wiki/styles/wiki-shell.css';
import '../../../domains/wiki/styles/wiki-editor.css';
import '../styles/activity-description.css';

type Props = {
  activityId: string;
  description: string;
  canEdit?: boolean;
  saveStatus?: string;
  onSave: (markdown: string) => Promise<void>;
  onDirtyChange?: (dirty: boolean) => void;
};

export default function ActivityDescriptionField({
  activityId,
  description,
  canEdit = true,
  saveStatus,
  onSave,
  onDirtyChange,
}: Props) {
  const [mode, setMode] = useState<'view' | 'edit'>('view');
  const [editTab, setEditTab] = useState<RichDocumentEditorTab>('editor');
  const [savedMarkdown, setSavedMarkdown] = useState(description ?? '');
  const [editMarkdown, setEditMarkdown] = useState(description ?? '');
  const [editorInitialMarkdown, setEditorInitialMarkdown] = useState(description ?? '');
  const [editSession, setEditSession] = useState(0);
  const [saving, setSaving] = useState(false);
  const [tableModalOpen, setTableModalOpen] = useState(false);
  const [linkModalOpen, setLinkModalOpen] = useState(false);
  const [imageModalOpen, setImageModalOpen] = useState(false);
  const [mermaidModalOpen, setMermaidModalOpen] = useState(false);
  const editorHandleRef = useRef<RichDocumentEditorHandle>(null);
  const markdownTextareaRef = useRef<HTMLTextAreaElement>(null);
  const editorMountRef = useRef<HTMLDivElement>(null);

  const {
    picker: mentionPicker,
    syncMentionFromEditor,
    onEditorKeyDown: onMentionKeyDown,
    onEditorKeyUp: onMentionKeyUp,
  } = useMentionPickerController({
    editorRef: editorHandleRef,
    sourceKind: 'ACTIVITY',
    sourceId: activityId,
    enabled: mode === 'edit' && editTab === 'editor',
  });

  useEffect(() => {
    const md = description ?? '';
    setSavedMarkdown(md);
    if (mode === 'view') {
      setEditMarkdown(md);
    }
  }, [description, activityId]);

  useEffect(() => {
    if (mode !== 'edit' || editTab !== 'editor') return;
    const isEditorEvent = (e: KeyboardEvent) => {
      const root = editorMountRef.current;
      if (!root) return false;
      const target = e.target as Node | null;
      const active = document.activeElement;
      return Boolean((target && root.contains(target)) || (active && root.contains(active)));
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (!isEditorEvent(e)) return;
      onMentionKeyDown(e);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (!isEditorEvent(e)) return;
      onMentionKeyUp(e);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [mode, editTab, onMentionKeyDown, onMentionKeyUp]);

  useEffect(() => {
    const el = markdownTextareaRef.current;
    if (!el || editTab !== 'markdown' || mode !== 'edit') return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(el.scrollHeight, 280)}px`;
  }, [editMarkdown, editTab, mode]);

  const viewMarkdown = useMemo(
    () => normalizeRichMarkdown(savedMarkdown),
    [savedMarkdown],
  );

  useEffect(() => {
    const dirty = mode === 'edit' && normalizeRichMarkdown(editMarkdown) !== normalizeRichMarkdown(savedMarkdown);
    onDirtyChange?.(dirty);
  }, [mode, editMarkdown, savedMarkdown, onDirtyChange]);

  const startEdit = () => {
    if (!canEdit) return;
    const seed = normalizeRichMarkdown(savedMarkdown);
    setEditorInitialMarkdown(seed);
    setEditMarkdown(seed);
    setEditTab('editor');
    setEditSession((n) => n + 1);
    setMode('edit');
  };

  const handleCancel = () => {
    setEditMarkdown(savedMarkdown);
    setMode('view');
    setEditTab('editor');
  };

  const handleTabChange = (tab: RichDocumentEditorTab) => {
    void (async () => {
      if (tab === 'markdown' && editTab === 'editor') {
        const md = (await editorHandleRef.current?.flushMarkdownForTab()) ?? editMarkdown;
        setEditMarkdown(md);
      }
      if (tab === 'editor' && editTab === 'markdown') {
        const normalized = normalizeRichMarkdown(editMarkdown);
        setEditMarkdown(normalized);
        setEditorInitialMarkdown(normalized);
        setEditSession((n) => n + 1);
      }
      setEditTab(tab);
    })();
  };

  const handleSave = useCallback(async () => {
    const rawMd =
      mode === 'edit' && editTab === 'editor'
        ? (await editorHandleRef.current?.flushMarkdownForTab()) ?? editMarkdown
        : editMarkdown;
    const payload = normalizeRichMarkdown(rawMd);
    setSaving(true);
    try {
      await onSave(payload);
      setSavedMarkdown(payload);
      setMode('view');
      setEditTab('editor');
    } finally {
      setSaving(false);
    }
  }, [editMarkdown, editTab, mode, onSave]);

  if (mode === 'view') {
    return (
      <div
        className={`activity-description-view-wrap${canEdit ? ' is-clickable' : ''}`}
        onClick={canEdit ? startEdit : undefined}
        onKeyDown={
          canEdit
            ? (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  startEdit();
                }
              }
            : undefined
        }
        role={canEdit ? 'button' : undefined}
        tabIndex={canEdit ? 0 : undefined}
      >
        {savedMarkdown.trim() ? (
          <ActivityMarkdownRenderer markdown={viewMarkdown} activityId={activityId} />
        ) : (
          <p className="activity-description-placeholder">Click to add description...</p>
        )}
      </div>
    );
  }

  return (
    <div className="activity-description-edit">
      <RichDocumentEditorTabs
        activeTab={editTab}
        onTabChange={handleTabChange}
        classNamePrefix="wiki-editor"
      />
      {editTab === 'editor' && (
        <ActivityFormatToolbar
          editorRef={editorHandleRef}
          onInsertTable={() => setTableModalOpen(true)}
          onInsertLink={() => setLinkModalOpen(true)}
          onInsertImage={() => setImageModalOpen(true)}
          onInsertMermaid={() => setMermaidModalOpen(true)}
        />
      )}
      {editTab === 'editor' ? (
        <div className="activity-description-editor-scroll">
          <div className="activity-description-editor-mount" ref={editorMountRef}>
          <LazyActivityEditor
            key={`${activityId}-${editSession}`}
            ref={editorHandleRef}
            activityId={activityId}
            initialMarkdown={editorInitialMarkdown}
            onMarkdownChange={setEditMarkdown}
            onEditorInput={syncMentionFromEditor}
          />
          </div>
        </div>
      ) : (
        <div className="activity-description-markdown-mount">
          <textarea
            ref={markdownTextareaRef}
            className="wiki-markdown-source activity-description-markdown-source"
            value={editMarkdown}
            spellCheck={false}
            onChange={(e) => setEditMarkdown(e.target.value)}
          />
        </div>
      )}
      <div className="activity-description-actions">
        {saveStatus && (
          <span className="activity-description-save-status">{saveStatus}</span>
        )}
        <button
          type="button"
          className="activity-description-btn activity-description-btn-secondary"
          onClick={handleCancel}
          disabled={saving}
        >
          Cancel
        </button>
        <button
          type="button"
          className="activity-description-btn activity-description-btn-primary"
          onClick={() => void handleSave()}
          disabled={saving}
        >
          {saving ? 'Saving...' : 'Save'}
        </button>
      </div>

      <ActivityInsertTableModal
        open={tableModalOpen}
        onClose={() => setTableModalOpen(false)}
        onInsert={(rows, cols) => {
          // Toast UI expects `columnCount` (not `colCount`) — wrong key inserts a
          // degenerate 1-col/empty table that view-mode shows as vertical `|` lines.
          editorHandleRef.current?.exec('addTable', {
            rowCount: rows,
            columnCount: cols,
          });
          setTableModalOpen(false);
        }}
      />
      <ActivityInsertLinkModal
        open={linkModalOpen}
        onClose={() => setLinkModalOpen(false)}
        onInsert={(text, url) => {
          editorHandleRef.current?.exec('addLink', { linkText: text, linkUrl: url });
          setLinkModalOpen(false);
        }}
      />
      <ActivityInsertImageModal
        open={imageModalOpen}
        activityId={activityId}
        onClose={() => setImageModalOpen(false)}
        onInsert={({ imageUrl, alt }) => {
          editorHandleRef.current?.insertRichImage({ imageUrl, alt });
          setImageModalOpen(false);
        }}
      />
      <ActivityInsertMermaidModal
        open={mermaidModalOpen}
        onClose={() => setMermaidModalOpen(false)}
        onInsert={(source) => {
          editorHandleRef.current?.insertMermaid(source);
          setMermaidModalOpen(false);
        }}
      />
      {mentionPicker}
    </div>
  );
}
