import { useEffect, useState } from 'react';
import type { WikiPage } from '../api/wiki-api';

type Props = {
  page: WikiPage;
  canEdit: boolean;
  onSave: (payload: { title: string; contentMarkdown: string; lastKnownVersionNumber: number }) => Promise<void>;
};

export default function WikiPrimitiveEditor({ page, canEdit, onSave }: Props) {
  const [title, setTitle] = useState(page.title);
  const [content, setContent] = useState(page.contentMarkdown);
  const [version, setVersion] = useState(page.versionNumber);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mode, setMode] = useState<'edit' | 'view'>('view');

  useEffect(() => {
    setTitle(page.title);
    setContent(page.contentMarkdown);
    setVersion(page.versionNumber);
    setError(null);
    setMode('view');
  }, [page.id, page.title, page.contentMarkdown, page.versionNumber]);

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      await onSave({ title, contentMarkdown: content, lastKnownVersionNumber: version });
    } catch (e: any) {
      setError(e?.message || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, flex: 1, minHeight: 0 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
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
        {canEdit && (
          <>
            <button type="button" onClick={() => setMode(mode === 'view' ? 'edit' : 'view')}>
              {mode === 'view' ? 'Edit' : 'Preview'}
            </button>
            {mode === 'edit' && (
              <button type="button" onClick={handleSave} disabled={saving}>
                {saving ? 'Saving…' : 'Save'}
              </button>
            )}
          </>
        )}
      </div>
      {error && (
        <div style={{ padding: 10, background: '#FEF3F2', color: '#B42318', borderRadius: 6, fontSize: 13 }}>
          {error}
        </div>
      )}
      {mode === 'edit' ? (
        <textarea
          value={content}
          onChange={(e) => setContent(e.target.value)}
          style={{
            flex: 1,
            minHeight: 360,
            fontFamily: 'ui-monospace, monospace',
            fontSize: 13,
            lineHeight: 1.5,
            padding: 12,
            border: '1px solid #D0D5DD',
            borderRadius: 6,
            resize: 'vertical',
          }}
        />
      ) : (
        <pre
          style={{
            flex: 1,
            minHeight: 360,
            margin: 0,
            padding: 12,
            background: '#F9FAFB',
            border: '1px solid #EAECF0',
            borderRadius: 6,
            overflow: 'auto',
            whiteSpace: 'pre-wrap',
            fontSize: 13,
            lineHeight: 1.5,
          }}
        >
          {content || '_Empty page_'}
        </pre>
      )}
      <p style={{ fontSize: 12, color: '#667085' }}>
        Markdown preview (full render in NG-512). v{version}
      </p>
    </div>
  );
}
