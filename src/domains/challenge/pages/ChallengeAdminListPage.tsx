import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Ban,
  CircleCheck,
  Edit,
  FilePenLine,
  Filter,
  Monitor,
  Plus,
  Radio,
  Search,
  Trash2,
  Users,
} from 'lucide-react';
import ActionIconButton from '../../../shared/components/ActionIconButton';
import ConfirmDeleteModal from '../../../shared/components/ConfirmDeleteModal';
import SegmentedTabs from '../../../shared/components/SegmentedTabs';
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
import SettingsListControls from '../../../shared/components/settings/SettingsListControls';
import { useClientTablePage } from '../../../shared/components/settings/useClientTablePage';
import { useSettingsListSelection } from '../../../shared/components/settings/useSettingsListSelection';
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

type StatusTab = 'ALL' | 'DRAFT' | 'WAITING_FOR_PLAYERS' | 'RUNNING' | 'FINISHED' | 'CANCELLED';

export default function ChallengeAdminListPage() {
  const navigate = useNavigate();
  const [challenges, setChallenges] = useState<ChallengeRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusTab, setStatusTab] = useState<StatusTab>('ALL');
  const [createOpen, setCreateOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ChallengeRow | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [bulkLoading, setBulkLoading] = useState(false);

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
    void fetchChallenges();
  }, [fetchChallenges]);

  useEffect(() => {
    const onFocus = () => {
      void fetchChallenges();
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [fetchChallenges]);

  const searchedChallenges = useMemo(() => {
    if (!searchQuery.trim()) return challenges;
    const q = searchQuery.trim().toLowerCase();
    return challenges.filter((c) => {
      const name = (c.name || '').toLowerCase();
      const code = (c.code || '').toLowerCase();
      const token = (c.joinToken || '').toLowerCase();
      const ws = (c.workspace?.name || '').toLowerCase();
      const status = (c.status || '').toLowerCase();
      return name.includes(q) || code.includes(q) || token.includes(q) || ws.includes(q) || status.includes(q);
    });
  }, [challenges, searchQuery]);

  const tabCounts = useMemo(
    () => ({
      ALL: searchedChallenges.length,
      DRAFT: searchedChallenges.filter((c) => c.status === 'DRAFT').length,
      WAITING_FOR_PLAYERS: searchedChallenges.filter((c) => c.status === 'WAITING_FOR_PLAYERS').length,
      RUNNING: searchedChallenges.filter((c) => c.status === 'RUNNING').length,
      FINISHED: searchedChallenges.filter((c) => c.status === 'FINISHED').length,
      CANCELLED: searchedChallenges.filter((c) => c.status === 'CANCELLED').length,
    }),
    [searchedChallenges],
  );

  const filtered = useMemo(() => {
    if (statusTab === 'ALL') return searchedChallenges;
    return searchedChallenges.filter((c) => c.status === statusTab);
  }, [searchedChallenges, statusTab]);

  const pager = useClientTablePage(filtered);
  const selection = useSettingsListSelection(filtered, (c) => c.status === 'DRAFT');

  useEffect(() => {
    selection.clearSelection();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- clear when tab/filter data changes
  }, [statusTab, filtered.length]);

  const bulkDeleteCount = selection.selectedItems.length;

  const handleBulkDelete = async () => {
    if (bulkDeleteCount === 0) return;
    setBulkLoading(true);
    try {
      let ok = 0;
      let fail = 0;
      for (const item of selection.selectedItems) {
        const result = await deleteChallenge(item.id);
        if (result.ok) ok += 1;
        else fail += 1;
      }
      if (ok > 0) {
        showToast({
          variant: 'green',
          message: ok === 1 ? '1 challenge deleted' : `${ok} challenges deleted`,
          icon: { name: 'Trash2' },
        });
      }
      if (fail > 0) showToast({ variant: 'red', message: `${fail} delete request(s) failed` });
      setBulkDeleteOpen(false);
      selection.clearSelection();
      await fetchChallenges();
    } finally {
      setBulkLoading(false);
    }
  };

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
        <h2 style={{ fontSize: 20, fontWeight: 600, margin: 0 }}>Challenges</h2>
        <button type="button" style={settingsCreateBtnStyle} onClick={() => setCreateOpen(true)}>
          <Plus size={16} />
          Create Challenge
        </button>
      </div>

      <div style={{ fontSize: 13, color: '#667085', marginBottom: 14, maxWidth: 720, lineHeight: 1.5 }}>
        Create and run live event challenges with presenter mode, join tokens, and scoring. Draft challenges can be
        deleted; once a session starts, manage it from Presenter or the challenge detail page.
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 16 }}>
        <div style={{ position: 'relative', flex: 1, minWidth: 200, maxWidth: 520 }}>
          <Search
            size={16}
            style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#667085' }}
          />
          <input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by name, code, token, or workspace..."
            style={searchInputStyle}
          />
        </div>
        <SettingsListControls
          rangeStart={pager.rangeStart}
          rangeEnd={pager.rangeEnd}
          total={pager.total}
          pageIndex={pager.pageIndex}
          totalPages={pager.totalPages}
          pageSize={pager.pageSize}
          onPageSizeChange={pager.setPageSize}
          canPrev={pager.canPrev}
          canNext={pager.canNext}
          onPrev={pager.goPrev}
          onNext={pager.goNext}
          selectionCount={selection.selectionCount}
          actionsOpen={selection.actionsOpen}
          onActionsOpenChange={selection.setActionsOpen}
          menuActions={[
            {
              key: 'delete',
              label: 'Delete',
              tone: 'danger',
              icon: 'delete',
              disabled: selection.selectionCount === 0,
              onClick: () => setBulkDeleteOpen(true),
            },
          ]}
          leading={
            <SegmentedTabs<StatusTab>
              aria-label="Challenge status"
              value={statusTab}
              onChange={setStatusTab}
              items={[
                { value: 'ALL', label: 'All', icon: Filter, count: tabCounts.ALL },
                { value: 'DRAFT', label: 'Draft', icon: FilePenLine, count: tabCounts.DRAFT },
                {
                  value: 'WAITING_FOR_PLAYERS',
                  label: 'Waiting',
                  icon: Users,
                  count: tabCounts.WAITING_FOR_PLAYERS,
                },
                { value: 'RUNNING', label: 'Running', icon: Radio, count: tabCounts.RUNNING },
                { value: 'FINISHED', label: 'Finished', icon: CircleCheck, count: tabCounts.FINISHED },
                { value: 'CANCELLED', label: 'Cancelled', icon: Ban, count: tabCounts.CANCELLED },
              ]}
            />
          }
        />
      </div>

      {filtered.length === 0 ? (
        <div style={{ padding: 40, textAlign: 'center', color: '#667085' }}>
          {challenges.length === 0
            ? 'No challenges yet. Create one to get started.'
            : 'No challenges in this view. Try another tab or clear the search filter.'}
        </div>
      ) : (
        <div style={settingsTableContainerStyle}>
          <table style={settingsTableStyle}>
            <thead>
              <tr style={settingsHeaderRowStyle}>
                <th style={{ ...settingsHeaderCellStyle, width: 40, padding: '10px 8px' }}>
                  <input
                    ref={selection.headerCheckboxRef}
                    type="checkbox"
                    checked={selection.allSelectableSelected}
                    onChange={(e) => selection.toggleSelectAll(e.target.checked)}
                    style={{ cursor: 'pointer' }}
                    aria-label="Select all draft challenges"
                  />
                </th>
                <th style={settingsHeaderCellStyle}>Name</th>
                <th style={settingsHeaderCellStyle}>Code</th>
                <th style={settingsHeaderCellStyle}>Join token</th>
                <th style={settingsHeaderCellStyle}>Workspace</th>
                <th style={settingsHeaderCellStyle}>Status</th>
                <th style={{ ...settingsHeaderCellStyle, textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {pager.pageItems.map((c) => {
                const canDelete = c.status === 'DRAFT';
                const isSelected = selection.selectedIds.has(c.id);
                return (
                  <tr key={c.id} style={{ ...settingsRowStyle, background: isSelected ? '#EFF6FF' : undefined }}>
                    <td
                      style={{ ...settingsCellStyle, width: 40, padding: '10px 8px' }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        disabled={!canDelete}
                        onChange={() => canDelete && selection.toggleSelect(c.id)}
                        style={{ cursor: canDelete ? 'pointer' : 'not-allowed' }}
                        aria-label={`Select ${c.name}`}
                      />
                    </td>
                    <td style={settingsCellStyle}>
                      <div style={{ fontWeight: 500, color: '#111827' }}>{c.name}</div>
                    </td>
                    <td style={settingsCellStyle}>{c.code}</td>
                    <td style={settingsCellStyle}>
                      <span style={{ fontFamily: 'JetBrains Mono, ui-monospace, monospace', fontSize: 13 }}>
                        {c.joinToken}
                      </span>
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
        onCreated={() => void fetchChallenges()}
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

      <ConfirmDeleteModal
        isOpen={bulkDeleteOpen}
        title="Delete challenges"
        message={
          <p style={{ margin: '12px 0 0' }}>
            Permanently delete <strong>{bulkDeleteCount}</strong> selected DRAFT{' '}
            {bulkDeleteCount === 1 ? 'challenge' : 'challenges'}?
          </p>
        }
        itemLabel={String(bulkDeleteCount)}
        confirmLabel="Type the number of items to delete:"
        confirmPlaceholder={String(bulkDeleteCount)}
        confirmButtonLabel="Delete challenges"
        loading={bulkLoading}
        onCancel={() => setBulkDeleteOpen(false)}
        onConfirm={() => void handleBulkDelete()}
      />
    </div>
  );
}

const searchInputStyle: React.CSSProperties = {
  width: '100%',
  padding: '10px 12px 10px 36px',
  border: '1px solid #EAECF0',
  borderRadius: 8,
  fontSize: 14,
  outline: 'none',
};
