import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { WikiPage } from '../api/wiki-api';
import { showToast } from '../../../shared/components/toast';
import WikiToolbar from './WikiToolbar';
import WikiMarkdownView from './WikiMarkdownView';
import WikiEditor, { type WikiEditorHandle } from './WikiEditor';
import {
  isLargeWikiDocument,
  normalizeWikiMarkdown,
} from '../utils/normalize-wiki-markdown';

type Snapshot = {
  title: string;
  contentMarkdown: string;
};

type Props = {
  page: WikiPage;
  canEdit: boolean;
  onSave: (payload: {
    title: string;
    contentMarkdown: string;
    lastKnownVersionNumber: number;
  }) => Promise<void>;
};

function buildSnapshot(page: WikiPage): Snapshot {
  return {
    title: page.title.trim(),
    contentMarkdown: normalizeWikiMarkdown(page.contentMarkdown),
  };
}

function snapshotsEqual(a: Snapshot, b: Snapshot): boolean {
  return a.title === b.title && a.contentMarkdown === b.contentMarkdown;
}

export default function WikiPageEditor({ page, canEdit, onSave }: Props) {
  const [mode, setMode] = useState<'view' | 'edit'>('view');
  const [snapshot, setSnapshot] = useState<Snapshot>(() => buildSnapshot(page));
  const [title, setTitle] = useState(page.title);
  const [editMarkdown, setEditMarkdown] = useState(page.contentMarkdown);
  /** Seeded once when entering Edit — must not update on each keystroke (NG-512). */
  const [editorInitialMarkdown, setEditorInitialMarkdown] = useState(page.contentMarkdown);
  const [editSession, setEditSession] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const editorHandleRef = useRef<WikiEditorHandle>(null);

  useEffect(() => {
    setSnapshot(buildSnapshot(page));
    setTitle(page.title);
    setEditMarkdown(page.contentMarkdown);
    setError(null);
    setMode('view');
  }, [page.id, page.title, page.contentMarkdown, page.versionNumber]);

  const currentSnapshot = useMemo((): Snapshot => {
    const content =
      mode === 'edit'
        ? normalizeWikiMarkdown(editMarkdown)
        : normalizeWikiMarkdown(page.contentMarkdown);
    return {
      title: title.trim(),
      contentMarkdown: content,
    };
  }, [mode, title, editMarkdown, page.contentMarkdown]);

  const dirty = !snapshotsEqual(currentSnapshot, snapshot);

  const viewMarkdown = normalizeWikiMarkdown(page.contentMarkdown);
  const largeDocWarning = isLargeWikiDocument(
    mode === 'edit' ? currentSnapshot.contentMarkdown : viewMarkdown
  );

  const handleEdit = () => {
    const seed = snapshot.contentMarkdown;
    setEditorInitialMarkdown(seed);
    setEditMarkdown(seed);
    setTitle(snapshot.title);
    setEditSession((n) => n + 1);
    setMode('edit');
  };

  const handleCancel = () => {
    setTitle(snapshot.title);
    setEditMarkdown(snapshot.contentMarkdown);
    setMode('view');
    setError(null);
  };

  const handleEditorChange = useCallback((md: string) => {
    setEditMarkdown(md);
  }, []);

  const handleSave = async () => {
    const rawMd =
      mode === 'edit'
        ? editorHandleRef.current?.getMarkdown() ?? editMarkdown
        : editMarkdown;
    const payload = {
      title: title.trim(),
      contentMarkdown: normalizeWikiMarkdown(rawMd),
      lastKnownVersionNumber: page.versionNumber,
    };
    setSaving(true);
    setError(null);
    try {
      await onSave(payload);
      setMode('view');
    } catch (e: unknown) {
      const err = e as { message?: string; code?: string };
      const msg = err?.message || 'Save failed';
      setError(msg);
      if (err?.code === 'VERSION_CONFLICT') {
        showToast({ variant: 'red', message: msg });
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 12,
        flex: 1,
        minHeight: 0,
        height: '100%',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          flexWrap: 'wrap',
          flexShrink: 0,
        }}
      >
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          disabled={!canEdit || mode === 'view'}
          style={{
            flex: 1,
            minWidth: 200,
            fontSize: 18,
            fontWeight: 600,
            padding: '8px 10px',
            border: '1px solid #D0D5DD',
            borderRadius: 6,
          }}
        />
        <WikiToolbar
          mode={mode}
          canEdit={canEdit}
          dirty={dirty}
          saving={saving}
          largeDocWarning={largeDocWarning}
          onEdit={handleEdit}
          onSave={handleSave}
          onCancel={handleCancel}
        />
      </div>
      {error && (
        <div
          style={{
            padding: 10,
            background: '#FEF3F2',
            color: '#B42318',
            borderRadius: 6,
            fontSize: 13,
          }}
        >
          {error}
        </div>
      )}
      <div
        style={{
          flex: 1,
          minHeight: 0,
          display: 'flex',
          flexDirection: 'column',
          overflow: mode === 'view' ? 'auto' : 'hidden',
        }}
      >
        {mode === 'view' ? (
          <WikiMarkdownView markdown={viewMarkdown} />
        ) : (
          <WikiEditor
            key={`${page.id}-${editSession}`}
            ref={editorHandleRef}
            initialMarkdown={editorInitialMarkdown}
            onMarkdownChange={handleEditorChange}
          />
        )}
      </div>
      <p style={{ fontSize: 12, color: '#667085', flexShrink: 0, margin: 0 }}>
        Markdown · v{page.versionNumber}
        {page.updatedBy.fullName ? ` · ${page.updatedBy.fullName}` : ''}
      </p>
    </div>
  );
}
