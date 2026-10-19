import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Edit, Monitor, Plus, Trash2 } from 'lucide-react';
import ActionIconButton from '../../../shared/components/ActionIconButton';
import ConfirmDeleteModal from '../../../shared/components/ConfirmDeleteModal';
import {
  settingsCellStyle,
  settingsCreateBtnStyle,
  settingsHeaderCellStyle,
  settingsHeaderRowStyle,
  settingsRowStyle,
  settingsTableContainerStyle,
  settingsTableStyle,
} from '../../../shared/components/settings/settingsTableStyles';
import { showToast } from '../../../shared/components/toast';
import CreateChallengeModal from '../components/admin/CreateChallengeModal';
import { authHeaders, getApiBase } from '../api/challenges.api';
import { deleteChallenge } from '../lib/challenge-lifecycle.api';
import { ChallengeStatusBadge } from '../lib/challenge-status-badge';

type ChallengeRow = {
  id: string;
  code: string;
  joinToken: string;
  name: string;
  status: string;
  currentPhase?: string;
  workspace: { name: string };
  createdAt?: string;
};

export default function ChallengeAdminListPage() {
  const navigate = useNavigate();
  const [challenges, setChallenges] = useState<ChallengeRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ChallengeRow | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const fetchChallenges = useCallback(async () => {
    try {
      const res = await fetch(`${getApiBase()}/api/admin/challenges`, {
        headers: authHeaders(),
        credentials: 'include',
      });
      const d = await res.json();
      setChallenges(d.challenges ?? []);
    } catch {
      setChallenges([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchChallenges();
  }, [fetchChallenges]);

  useEffect(() => {
    const onFocus = () => {
      void fetchChallenges();
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [fetchChallenges]);

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleteLoading(true);
    try {
      const result = await deleteChallenge(deleteTarget.id);
      if (!result.ok) {
        showToast({ variant: 'red', message: result.error });
        return;
      }
      showToast({ variant: 'green', message: 'Challenge deleted' });
      setDeleteTarget(null);
      await fetchChallenges();
    } finally {
      setDeleteLoading(false);
    }
  };

  if (loading) {
    return <div style={{ padding: 20 }}>Loading challenges…</div>;
  }

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
        <div>
          <h2 style={{ fontSize: 20, fontWeight: 600, marginBottom: 4 }}>Challenges</h2>
          <p style={{ color: '#667085', fontSize: 14 }}>Live event challenges — presenter mode, join tokens, scoring</p>
        </div>
        <button type="button" style={settingsCreateBtnStyle} onClick={() => setCreateOpen(true)}>
          <Plus size={16} />
          Create Challenge
        </button>
      </div>

      {challenges.length === 0 ? (
        <div style={{ padding: 40, textAlign: 'center', color: '#667085' }}>No challenges yet. Create one to get started.</div>
      ) : (
        <div style={settingsTableContainerStyle}>
          <table style={settingsTableStyle}>
            <thead>
              <tr style={settingsHeaderRowStyle}>
                <th style={settingsHeaderCellStyle}>Name</th>
                <th style={settingsHeaderCellStyle}>Code</th>
                <th style={settingsHeaderCellStyle}>Join token</th>
                <th style={settingsHeaderCellStyle}>Workspace</th>
                <th style={settingsHeaderCellStyle}>Status</th>
                <th style={{ ...settingsHeaderCellStyle, textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {challenges.map((c) => {
                const canDelete = c.status === 'DRAFT';
                return (
                  <tr key={c.id} style={settingsRowStyle}>
                    <td style={settingsCellStyle}>
                      <div style={{ fontWeight: 500, color: '#111827' }}>{c.name}</div>
                    </td>
                    <td style={settingsCellStyle}>{c.code}</td>
                    <td style={settingsCellStyle}>
                      <span style={{ fontFamily: 'JetBrains Mono, ui-monospace, monospace', fontSize: 13 }}>{c.joinToken}</span>
                    </td>
                    <td style={settingsCellStyle}>{c.workspace?.name ?? '—'}</td>
                    <td style={settingsCellStyle}>
                      <ChallengeStatusBadge status={c.status} currentPhase={c.currentPhase} />
                    </td>
                    <td style={{ ...settingsCellStyle, textAlign: 'right' }}>
                      <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                        <ActionIconButton
                          icon={Monitor}
                          title="Presenter mode"
                          onClick={() => navigate(`/settings/challenges/${c.id}/present`)}
                        />
                        <ActionIconButton
                          icon={Edit}
                          title="Manage challenge"
                          onClick={() => navigate(`/settings/challenges/${c.id}`)}
                        />
                        <ActionIconButton
                          icon={Trash2}
                          title={canDelete ? 'Delete challenge' : 'Only DRAFT challenges can be deleted'}
                          color={canDelete ? '#B42318' : undefined}
                          disabled={!canDelete}
                          onClick={() => {
                            if (!canDelete) return;
                            setDeleteTarget(c);
                          }}
                        />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <CreateChallengeModal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={fetchChallenges}
      />

      <ConfirmDeleteModal
        isOpen={Boolean(deleteTarget)}
        title="Delete challenge"
        message={
          <p style={{ margin: '12px 0 0' }}>
            Permanently delete <strong>&quot;{deleteTarget?.name}&quot;</strong> ({deleteTarget?.code})? This removes the
            challenge and its steps. Participants and scores are removed with it.
          </p>
        }
        itemLabel={deleteTarget?.name || ''}
        confirmLabel="Type the challenge name to confirm:"
        confirmPlaceholder={deleteTarget?.name || ''}
        confirmButtonLabel="Delete challenge"
        loading={deleteLoading}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleDeleteConfirm()}
      />
    </div>
  );
}
