import { useEffect, useMemo, useState } from 'react';
import ModalShell from '../../../identity/components/account/ModalShell';
import { confirmSessionTime, type TimeSummary } from '../../api/activity-time-api';
import { formatMinutes, formatWorkDateLabel, parseDurationToMinutes } from './format-minutes';

type Props = {
  open: boolean;
  onClose: () => void;
  activityId: string;
  activityKey: string;
  activityName: string;
  summary: TimeSummary | null;
  keepSessionOpen: boolean;
  /** After successful Confirm (logged time). */
  onConfirmed: () => void;
  /** After successful No time needed (checkpoint 0). */
  onNoTimeNeeded?: () => void;
  /** When true, X/backdrop only closes — does not run onNoTimeNeeded. */
  dismissCancels?: boolean;
};

export default function DoneTimeConfirmModal({
  open,
  onClose,
  activityId,
  activityKey,
  activityName,
  summary,
  keepSessionOpen,
  onConfirmed,
  onNoTimeNeeded,
  dismissCancels = false,
}: Props) {
  const [values, setValues] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !summary) return;
    const next: Record<string, string> = {};
    for (const s of summary.pendingSuggestions) {
      next[s.workDate] = formatMinutes(s.minutes);
    }
    setValues(next);
    setError(null);
  }, [open, summary]);

  const days = useMemo(() => summary?.pendingSuggestions.map((s) => s.workDate) || [], [summary]);
  const total = days.reduce((sum, d) => sum + parseDurationToMinutes(values[d] || ''), 0);
  const invalid = days.some((d) => parseDurationToMinutes(values[d] || '') > 1440);

  if (!open) return null;

  const runConfirm = async (daysPayload: Array<{ workDate: string; minutes: number }>, after: () => void) => {
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      await confirmSessionTime(activityId, {
        sessionId: summary?.openSessionId,
        keepSessionOpen,
        authorUserId: summary?.assigneeId || undefined,
        days: daysPayload,
      });
      // Parent closes the modal after applyStatus / refresh (avoid dismiss-cancel race).
      after();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to confirm time');
    } finally {
      setSaving(false);
    }
  };

  const submitConfirm = async () => {
    if (invalid) return;
    await runConfirm(
      days
        .map((d) => ({ workDate: d, minutes: parseDurationToMinutes(values[d] || '') }))
        .filter((d) => d.minutes > 0),
      onConfirmed,
    );
  };

  const submitNoTimeNeeded = async () => {
    const after = onNoTimeNeeded || onConfirmed;
    await runConfirm([], after);
  };

  const handleDismiss = () => {
    if (dismissCancels) {
      onClose();
      return;
    }
    onClose();
  };

  return (
    <ModalShell
      title="Log Time Spent"
      onClose={handleDismiss}
      footer={
        <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%', alignItems: 'center' }}>
          <span style={{ fontSize: 13 }}>
            Total <b>{formatMinutes(total)}</b>
          </span>
          <div style={{ display: 'flex', gap: 8 }}>
            <button type="button" onClick={() => void submitNoTimeNeeded()} disabled={saving} style={ghostBtn}>
              No time needed
            </button>
            <button type="button" onClick={() => void submitConfirm()} disabled={invalid || saving} style={primaryBtn}>
              {saving ? 'Saving…' : 'Confirm'}
            </button>
          </div>
        </div>
      }
    >
      <div style={{ marginBottom: 12, padding: 10, borderRadius: 8, background: '#F9FAFB', border: '1px solid #EAECF0' }}>
        <div style={{ fontSize: 12, fontWeight: 600, color: '#1570EF' }}>{activityKey}</div>
        <div style={{ fontSize: 13, fontWeight: 500 }}>{activityName}</div>
        <div style={{ fontSize: 11, color: '#667085', marginTop: 4 }}>
          Calculated from eligible working hours · review before saving
        </div>
      </div>
      {days.length === 0 ? (
        <p style={{ margin: 0, fontSize: 13, color: '#667085' }}>No pending automatic time to confirm.</p>
      ) : (
        <div style={{ border: '1px solid #EAECF0', borderRadius: 8, overflow: 'hidden' }}>
          <div style={rowHead}>
            <span>Date</span>
            <span>Spent</span>
          </div>
          {days.map((d) => {
            const mins = parseDurationToMinutes(values[d] || '');
            return (
              <div key={d} style={rowBody}>
                <div style={{ fontSize: 13, fontWeight: 500 }}>{formatWorkDateLabel(d)}</div>
                <div>
                  <input
                    value={values[d] || ''}
                    onChange={(e) => setValues((cur) => ({ ...cur, [d]: e.target.value }))}
                    style={{ ...inputStyle, borderColor: mins > 1440 ? '#F04438' : '#D0D5DD' }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
      {error && <p style={{ margin: '8px 0 0', color: '#B42318', fontSize: 12 }}>{error}</p>}
    </ModalShell>
  );
}

const rowHead: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: '1fr 150px',
  padding: '8px 12px',
  background: '#F9FAFB',
  fontSize: 10,
  fontWeight: 600,
  textTransform: 'uppercase',
  color: '#667085',
};
const rowBody: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: '1fr 150px',
  gap: 8,
  padding: '10px 12px',
  borderTop: '1px solid #EAECF0',
  alignItems: 'center',
};
const inputStyle: React.CSSProperties = {
  width: '100%',
  border: '1px solid #D0D5DD',
  borderRadius: 6,
  padding: '6px 8px',
  fontSize: 12,
};
const ghostBtn: React.CSSProperties = {
  border: '1px solid #D0D5DD',
  background: '#fff',
  borderRadius: 8,
  padding: '8px 12px',
  cursor: 'pointer',
};
const primaryBtn: React.CSSProperties = {
  border: 'none',
  background: 'var(--ng-primary, #111827)',
  color: 'var(--ng-primary-fg, #fff)',
  borderRadius: 8,
  padding: '8px 12px',
  cursor: 'pointer',
};
