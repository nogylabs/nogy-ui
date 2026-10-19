import { useEffect, useState, type CSSProperties } from 'react';
import { useNavigate } from 'react-router-dom';
import ResponsiveSheet from '../../../shared/components/ResponsiveSheet';
import ConfirmDeleteModal from '../../../shared/components/ConfirmDeleteModal';
import UserSelector, { type UserSelectorOption } from '../../../shared/components/UserSelector';
import { archiveActivities } from '../../workspaces/api/archive-api';
import { useActivityArchiveImpact } from '../hooks/useActivityArchiveImpact';
import { showToast } from '../../../shared/components/toast';
import type { MobileActivityCardModel } from './mobileActivityCardModel';

type ValidStatus = { id: string; name: string; color?: string };

type Props = {
  activity: MobileActivityCardModel | null;
  users: UserSelectorOption[];
  onClose: () => void;
  onChanged: () => void;
};

function apiBase(): string {
  return (window as any)._env_?.REACT_APP_API_BASE_URL || 'http://localhost:4003';
}

export default function MobileActivityActionsSheet({ activity, users, onClose, onChanged }: Props) {
  const navigate = useNavigate();
  const [layer, setLayer] = useState<'actions' | 'reassign'>('actions');
  const [statuses, setStatuses] = useState<ValidStatus[]>([]);
  const [busy, setBusy] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);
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
      if (layer === 'reassign') setLayer('actions');
      else onClose();
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [open, layer, onClose]);

  useEffect(() => {
    if (!activity) {
      setLayer('actions');
      setStatuses([]);
      return;
    }
    const token = localStorage.getItem('token');
    void fetch(`${apiBase()}/api/activities/${activity.id}/valid-transitions`, {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => setStatuses(Array.isArray(data?.validStatuses) ? data.validStatuses : []))
      .catch(() => setStatuses([]));
  }, [activity]);

  const closeSheet = () => {
    if (window.history.state?.nogiraMobileSheet) window.history.back();
    else onClose();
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
    if (!activity) return;
    setBusy(true);
    try {
      await patch(`/api/activities/${activity.id}/move-to-status`, { statusId });
      onChanged();
      closeSheet();
    } catch (error) {
      showToast({ variant: 'red', message: error instanceof Error ? error.message : 'Status change failed' });
    } finally {
      setBusy(false);
    }
  };

  const reassign = async (assigneeId: string | null) => {
    if (!activity) return;
    setBusy(true);
    try {
      await patch(`/api/activities/${activity.id}`, { assigneeId });
      onChanged();
      closeSheet();
    } catch (error) {
      showToast({ variant: 'red', message: error instanceof Error ? error.message : 'Reassign failed' });
    } finally {
      setBusy(false);
    }
  };

  const confirmArchive = async () => {
    if (!activity) return;
    setBusy(true);
    try {
      const result = await archiveActivities([activity.id], activity.workspace?.id);
      showToast({
        variant: 'yellow',
        message: `Archived ${result.archived}${result.skipped ? `, skipped ${result.skipped}` : ''}`,
      });
      setArchiveOpen(false);
      onChanged();
      closeSheet();
    } catch (error) {
      showToast({ variant: 'red', message: error instanceof Error ? error.message : 'Archive failed' });
    } finally {
      setBusy(false);
    }
  };

  if (!activity) return null;

  return (
    <>
      <ResponsiveSheet
        open={open && !archiveOpen}
        placement="bottom"
        title={layer === 'reassign' ? 'Reassign' : activity.key}
        onClose={() => (layer === 'reassign' ? setLayer('actions') : closeSheet())}
        zIndex={layer === 'reassign' ? 1100 : 1000}
      >
        {layer === 'actions' ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <button type="button" style={actionStyle} onClick={() => activity.workspace?.id && navigate(`/workspaces/${activity.workspace.id}/activities/${activity.key}`)}>
              Edit
            </button>
            <button type="button" style={actionStyle} onClick={() => setLayer('reassign')}>Reassign</button>
            {statuses.map((status) => (
              <button key={status.id} type="button" style={actionStyle} disabled={busy} onClick={() => void moveTo(status.id)}>
                Move to {status.name}
              </button>
            ))}
            <button type="button" style={{ ...actionStyle, color: '#B42318' }} onClick={() => setArchiveOpen(true)}>Archive</button>
          </div>
        ) : (
          <UserSelector
            users={users}
            value={activity.assignee?.id ?? null}
            allowClear
            onChange={(value) => void reassign(typeof value === 'string' ? value : null)}
          />
        )}
      </ResponsiveSheet>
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
        onConfirm={() => void confirmArchive()}
        onCancel={() => setArchiveOpen(false)}
      />
    </>
  );
}

const actionStyle: CSSProperties = {
  minHeight: 44,
  textAlign: 'left',
  border: '1px solid #EAECF0',
  borderRadius: 10,
  background: '#fff',
  padding: '10px 12px',
  fontSize: 15,
};
