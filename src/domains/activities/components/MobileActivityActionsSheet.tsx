import { Fragment, useEffect, useRef, useState, type CSSProperties } from 'react';
import { Archive, Copy, FolderInput, UserRound } from 'lucide-react';
import ResponsiveSheet from '../../../shared/components/ResponsiveSheet';
import ConfirmDeleteModal from '../../../shared/components/ConfirmDeleteModal';
import StatusLabel from '../../../shared/components/StatusLabel';
import { UserSelectorMenu, type UserSelectorOption } from '../../../shared/components/UserSelector';
import { archiveActivities } from '../../workspaces/api/archive-api';
import { useActivityArchiveImpact } from '../hooks/useActivityArchiveImpact';
import { showToast } from '../../../shared/components/toast';
import ActivityCloneModal from './ActivityCloneModal';
import ActivityMovePanel from './ActivityMovePanel';
import { ARCHIVE_ITEM_COLOR, activityActionsMenuItemStyle } from './activity-actions-menu.constants';
import type { MobileActivityCardModel } from './mobileActivityCardModel';

type ValidStatus = { id: string; name: string; color?: string | null; category?: string | null };

type Props = {
  activity: MobileActivityCardModel | null;
  users: UserSelectorOption[];
  onClose: () => void;
  onChanged: () => void;
};

function apiBase(): string {
  return (window as { _env_?: { REACT_APP_API_BASE_URL?: string } })._env_?.REACT_APP_API_BASE_URL || 'http://localhost:4003';
}

export default function MobileActivityActionsSheet({ activity, users, onClose, onChanged }: Props) {
  const [layer, setLayer] = useState<'actions' | 'reassign' | 'move'>('actions');
  const [statuses, setStatuses] = useState<ValidStatus[]>([]);
  const [explicitCount, setExplicitCount] = useState(0);
  const [busy, setBusy] = useState(false);
  const [moveStatusMenuOpen, setMoveStatusMenuOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
  const [archiveChildren, setArchiveChildren] = useState(true);
  const [cloneOpen, setCloneOpen] = useState(false);
  const ignorePopRef = useRef(false);
  const open = Boolean(activity);
  const { warningBullets, loading: impactLoading } = useActivityArchiveImpact(activity ? [activity.id] : [], {
    workspaceId: activity?.workspace?.id,
    enabled: archiveOpen && Boolean(activity),
  });

  useEffect(() => {
    if (!open) return;
    const marker = { nogiraMobileSheet: layer };
    if (layer === 'actions') window.history.pushState(marker, '');
    else window.history.replaceState(marker, '');
    const onPop = () => {
      if (ignorePopRef.current) {
        ignorePopRef.current = false;
        return;
      }
      if (layer === 'reassign' || layer === 'move') setLayer('actions');
      else onClose();
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [open, layer, onClose]);

  useEffect(() => {
    if (!activity) {
      setLayer('actions');
      setStatuses([]);
      setExplicitCount(0);
      setCloneOpen(false);
      return;
    }
    const token = localStorage.getItem('token');
    void fetch(`${apiBase()}/api/activities/${activity.id}/valid-transitions`, {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        setStatuses(Array.isArray(data?.validStatuses) ? data.validStatuses : []);
        setExplicitCount(typeof data?.explicitTransitionCount === 'number' ? data.explicitTransitionCount : 0);
      })
      .catch(() => {
        setStatuses([]);
        setExplicitCount(0);
      });
  }, [activity]);

  const closeSheet = () => {
    ignorePopRef.current = true;
    onClose();
    if (window.history.state?.nogiraMobileSheet) window.history.back();
  };

  const patch = async (path: string, body: unknown) => {
    const token = localStorage.getItem('token');
    const res = await fetch(`${apiBase()}${path}`, {
      method: 'PATCH',
      headers: {
        Authorization: token ? `Bearer ${token}` : '',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      throw new Error(data?.error || 'Request failed');
    }
  };

  const moveTo = async (statusId: string) => {
    if (!activity || busy) return;
    const activityId = activity.id;
    const next = statuses.find((s) => s.id === statusId);
    closeSheet();
    try {
      const { withDoneTimeGate } = await import('../lib/done-time-confirm-bus');
      const committed = await withDoneTimeGate({
        activityId,
        activityKey: activity.key,
        activityName: activity.summary,
        category: next?.category,
        apply: async () => {
          await patch(`/api/activities/${activityId}/move-to-status`, { statusId });
        },
      });
      if (committed) onChanged();
    } catch (error) {
      showToast({ variant: 'red', message: error instanceof Error ? error.message : 'Status change failed' });
    }
  };

  const reassign = async (assigneeId: string | null) => {
    if (!activity || busy) return;
    const activityId = activity.id;
    closeSheet();
    try {
      await patch(`/api/activities/${activityId}`, { assigneeId });
      onChanged();
    } catch (error) {
      showToast({ variant: 'red', message: error instanceof Error ? error.message : 'Reassign failed' });
    }
  };

  const confirmArchive = async () => {
    if (!activity) return;
    setBusy(true);
    try {
      const result = await archiveActivities([activity.id], activity.workspace?.id, {
        includeChildren: archiveChildren,
      });
      showToast({
        variant: 'yellow',
        message: `Archived ${result.archived}${result.skipped ? `, skipped ${result.skipped}` : ''}`,
      });
      setArchiveOpen(false);
      setArchiveChildren(true);
      onChanged();
      closeSheet();
    } catch (error) {
      showToast({ variant: 'red', message: error instanceof Error ? error.message : 'Archive failed' });
    } finally {
      setBusy(false);
    }
  };

  if (!activity) return null;

  const showSeparator = explicitCount > 0 && explicitCount < statuses.length;

  return (
    <>
      <ResponsiveSheet
        open={open && !archiveOpen && !cloneOpen}
        placement="bottom"
        title={layer === 'reassign' ? 'Reassign' : layer === 'move' ? 'Move' : activity.key}
        onClose={() => {
          if (layer === 'reassign' || layer === 'move') {
            setMoveStatusMenuOpen(false);
            setLayer('actions');
            return;
          }
          closeSheet();
        }}
        zIndex={layer === 'reassign' || layer === 'move' ? 1100 : 1000}
        maxHeight={
          layer === 'move' ? (moveStatusMenuOpen ? '98vh' : '94vh') : undefined
        }
      >
        {layer === 'actions' ? (
          <div style={panelStyle}>
            <button type="button" style={activityActionsMenuItemStyle} onClick={() => setLayer('reassign')}>
              <UserRound size={16} color="#667085" />
              Reassign
            </button>
            {statuses.length > 0 ? <div role="separator" aria-hidden style={separatorStyle} /> : null}
            {statuses.map((status, index) => (
              <Fragment key={status.id}>
                {showSeparator && index === explicitCount ? <div role="separator" aria-hidden style={separatorStyle} /> : null}
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void moveTo(status.id)}
                  style={statusRowStyle}
                >
                  <StatusLabel
                    statusName={status.name}
                    statusCategory={status.category || undefined}
                    color={status.color}
                  />
                  <span style={availableStyle}>available</span>
                </button>
              </Fragment>
            ))}
            <div role="separator" aria-hidden style={separatorStyle} />
            <button type="button" title="Move to another workspace" style={activityActionsMenuItemStyle} onClick={() => setLayer('move')}>
              <FolderInput size={16} color="#667085" />
              Move
            </button>
            <button type="button" title="Clone activity" style={activityActionsMenuItemStyle} onClick={() => setCloneOpen(true)}>
              <Copy size={16} color="#667085" />
              Clone
            </button>
            <button type="button" style={activityActionsMenuItemStyle} onClick={() => setArchiveOpen(true)}>
              <Archive size={16} color={ARCHIVE_ITEM_COLOR} />
              <span style={{ color: ARCHIVE_ITEM_COLOR }}>Archive</span>
            </button>
          </div>
        ) : layer === 'reassign' ? (
          <UserSelectorMenu
            users={users}
            value={activity.assignee?.id ?? null}
            allowClear
            disabled={busy}
            onChange={(value) => void reassign(typeof value === 'string' ? value : null)}
            style={assigneeMenuStyle}
          />
        ) : (
          <ActivityMovePanel
            activityIds={[activity.id]}
            preferredWorkspaceId={activity.workspace?.id || null}
            preferredParent={
              activity.parent?.id && activity.parent?.key
                ? {
                    id: activity.parent.id,
                    key: activity.parent.key,
                    summary: activity.parent.summary ?? null,
                  }
                : null
            }
            hierarchy={{
              hasParent: Boolean(activity.parent?.key || activity.parent?.id),
              childCount: activity.treeHasChildren ? 1 : 0,
            }}
            presentation="sheet"
            cancelLabel="Back"
            onCancel={() => {
              setMoveStatusMenuOpen(false);
              setLayer('actions');
            }}
            onStatusMenuOpenChange={setMoveStatusMenuOpen}
            onMoved={() => {
              setMoveStatusMenuOpen(false);
              onChanged();
              closeSheet();
            }}
          />
        )}
      </ResponsiveSheet>
      <ActivityCloneModal
        activityId={cloneOpen ? activity.id : null}
        defaultSummary={activity.summary}
        defaultDescription={activity.description ?? ''}
        onClose={() => setCloneOpen(false)}
        onCloned={() => {
          setCloneOpen(false);
          onChanged();
          closeSheet();
        }}
      />
      <ConfirmDeleteModal
        isOpen={archiveOpen}
        title="Archive activity"
        message={`Archive ${activity.key}?`}
        itemLabel={activity.key}
        requireTypedConfirm={false}
        confirmButtonLabel="Archive"
        warningBullets={warningBullets}
        loading={busy}
        confirmExtraDisabled={impactLoading}
        checkbox={{
          label: 'Archive children',
          checked: archiveChildren,
          onChange: setArchiveChildren,
        }}
        onConfirm={() => void confirmArchive()}
        onCancel={() => {
          setArchiveOpen(false);
          setArchiveChildren(true);
        }}
      />
    </>
  );
}

const panelStyle: CSSProperties = {
  background: '#FFFFFF',
  border: '1px solid #EAECF0',
  borderRadius: 10,
  overflow: 'hidden',
};

const separatorStyle: CSSProperties = {
  height: 1,
  background: '#E8ECF0',
  margin: '4px 12px',
  flexShrink: 0,
};

const statusRowStyle: CSSProperties = {
  width: '100%',
  border: 'none',
  background: '#FFFFFF',
  padding: '10px 12px',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  cursor: 'pointer',
};

const availableStyle: CSSProperties = { fontSize: 12, color: '#667085' };

const assigneeMenuStyle: CSSProperties = {
  position: 'relative',
  top: 'auto',
  left: 'auto',
  right: 'auto',
  width: '100%',
  boxShadow: 'none',
};
