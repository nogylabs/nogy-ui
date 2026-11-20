import { useEffect, useState } from 'react';
import { ChevronDown, Pencil, Plus, Trash2, User } from 'lucide-react';
import {
  deleteWorklog,
  fetchWorklogs,
  type WorklogDto,
} from '../../api/activity-time-api';
import ActionButton from '../../../../shared/components/ActionButton';
import { showConfirm } from '../../../../shared/components/notice';
import { formatMinutes, formatWorkDateLabel } from './format-minutes';
import LogTimeModal from './LogTimeModal';
import EditWorklogModal from './EditWorklogModal';
import type { UserSelectorOption } from '../../../../shared/components/UserSelector';

type Props = {
  activityId: string;
  activityKey: string;
  activityName: string;
  users: UserSelectorOption[];
  canChooseAuthor: boolean;
  currentUserId: string;
  readOnly?: boolean;
  /** dialog = ModalShell; sheet = mobile ResponsiveSheet bottom. */
  presentation?: 'dialog' | 'sheet';
  refreshKey?: number;
  /** Increment to open Log Time from another surface (e.g. spent click). */
  openLogSignal?: number;
  onChanged?: () => void;
};

export default function WorklogsSection({
  activityId,
  activityKey,
  activityName,
  users,
  canChooseAuthor,
  currentUserId,
  readOnly = false,
  presentation = 'dialog',
  refreshKey = 0,
  openLogSignal = 0,
  onChanged,
}: Props) {
  const [items, setItems] = useState<WorklogDto[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<WorklogDto | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (openLogSignal > 0 && !readOnly) setModalOpen(true);
  }, [openLogSignal, readOnly]);

  const loadFirst = async () => {
    setLoading(true);
    setError(null);
    try {
      const page = await fetchWorklogs(activityId, 3);
      setItems(page.items || []);
      setCursor(page.nextCursor);
      setHasMore(Boolean(page.hasMore));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load worklogs');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadFirst();
  }, [activityId, refreshKey]);

  const loadMore = async () => {
    if (!hasMore || loading) return;
    setLoading(true);
    try {
      const page = await fetchWorklogs(activityId, 10, cursor);
      setItems((cur) => [...cur, ...(page.items || [])]);
      setCursor(page.nextCursor);
      setHasMore(Boolean(page.hasMore));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load more');
    } finally {
      setLoading(false);
    }
  };

  const remove = async (entry: WorklogDto) => {
    const workDate =
      typeof entry.workDate === 'string' ? entry.workDate.slice(0, 10) : String(entry.workDate).slice(0, 10);
    const ok = await showConfirm({
      variant: 'danger',
      title: 'Delete time',
      message: `Remove ${formatMinutes(entry.minutes)} logged on ${formatWorkDateLabel(workDate)}? This cannot be undone.`,
      confirmLabel: 'Delete',
      cancelLabel: 'Cancel',
    });
    if (!ok) return;
    try {
      await deleteWorklog(activityId, entry.id, entry.version);
      await loadFirst();
      onChanged?.();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to delete worklog');
    }
  };

  return (
    <section>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <div>
          <label style={title}>
            Worklogs <span style={{ fontWeight: 400, color: '#667085' }}>({items.length}{hasMore ? '+' : ''})</span>
          </label>
          <p style={{ margin: '2px 0 0', fontSize: 11, color: '#667085' }}>Confirmed time entries for this activity</p>
        </div>
        {!readOnly && (
          <ActionButton text="Log Time" icon={Plus} color="gray" onClick={() => setModalOpen(true)} />
        )}
      </div>

      {items.length === 0 && !loading ? (
        <div style={empty}>
          <p style={{ margin: 0, fontSize: 13, fontWeight: 500 }}>No time logged yet</p>
          {!readOnly && (
            <div style={{ marginTop: 10, display: 'flex', justifyContent: 'center' }}>
              <ActionButton text="Log Time" icon={Plus} color="gray" onClick={() => setModalOpen(true)} />
            </div>
          )}
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {items.map((wl) => {
            const canEdit = !readOnly && (canChooseAuthor || wl.author.id === currentUserId);
            const workDate =
              typeof wl.workDate === 'string' ? wl.workDate.slice(0, 10) : String(wl.workDate).slice(0, 10);
            return (
              <div key={wl.id} style={{ display: 'flex', gap: 12 }}>
                <div style={avatar}>
                  <User size={15} />
                </div>
                <div style={{ flex: 1 }}>
                  <div style={bubble}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                      <div>
                        <p style={{ margin: 0, fontSize: 13, fontWeight: 600 }}>{wl.author.fullName || wl.author.email || 'Unknown'}</p>
                        <p style={{ margin: '4px 0 0', fontSize: 11, color: '#667085' }}>
                          {formatWorkDateLabel(workDate)} · <b style={{ color: '#111827' }}>{formatMinutes(wl.minutes)}</b>
                        </p>
                      </div>
                      {canEdit && (
                        <div style={{ display: 'flex', gap: 8 }}>
                          <button type="button" style={actionBtn} onClick={() => setEditing(wl)}>
                            <Pencil size={14} />
                            Edit
                          </button>
                          <button type="button" style={actionBtn} onClick={() => void remove(wl)}>
                            <Trash2 size={14} />
                            Delete
                          </button>
                        </div>
                      )}
                    </div>
                    {wl.description && <p style={{ margin: '8px 0 0', fontSize: 14, color: '#344054' }}>{wl.description}</p>}
                  </div>
                </div>
              </div>
            );
          })}
          {hasMore && (
            <button type="button" style={loadMoreBtn} onClick={() => void loadMore()} disabled={loading}>
              <ChevronDown size={16} />
              {loading ? 'Loading…' : 'Load 10 more'}
            </button>
          )}
        </div>
      )}

      {error && <p style={{ marginTop: 8, color: '#B42318', fontSize: 12 }}>{error}</p>}

      {!readOnly && (
        <>
          <LogTimeModal
            open={modalOpen}
            onClose={() => setModalOpen(false)}
            activityId={activityId}
            activityKey={activityKey}
            activityName={activityName}
            activityLocked
            presentation={presentation}
            users={users}
            canChooseAuthor={canChooseAuthor}
            currentUserId={currentUserId}
            onSaved={() => {
              void loadFirst();
              onChanged?.();
            }}
          />
          <EditWorklogModal
            open={Boolean(editing)}
            onClose={() => setEditing(null)}
            activityId={activityId}
            entry={editing}
            presentation={presentation}
            onSaved={() => {
              void loadFirst();
              onChanged?.();
            }}
          />
        </>
      )}
    </section>
  );
}

const title: React.CSSProperties = { fontSize: 14, fontWeight: 600, color: '#111827' };
const empty: React.CSSProperties = {
  border: '1px dashed #D0D5DD',
  borderRadius: 8,
  padding: 24,
  textAlign: 'center',
};
const avatar: React.CSSProperties = {
  width: 32,
  height: 32,
  borderRadius: '50%',
  background: '#F2F4F7',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexShrink: 0,
};
const bubble: React.CSSProperties = {
  padding: 12,
  border: '1px solid #EAECF0',
  borderRadius: 8,
  background: 'var(--ng-surface-panel, #fff)',
};
const actionBtn: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 4,
  border: 'none',
  background: 'transparent',
  color: '#667085',
  fontSize: 12,
  cursor: 'pointer',
  padding: 0,
};
const loadMoreBtn: React.CSSProperties = {
  width: '100%',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: 8,
  padding: '8px 12px',
  border: '1px solid #EAECF0',
  borderRadius: 8,
  background: '#fff',
  cursor: 'pointer',
  fontSize: 13,
};
