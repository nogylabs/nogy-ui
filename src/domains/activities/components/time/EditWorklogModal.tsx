import { useEffect, useState } from 'react';
import ModalShell from '../../../identity/components/account/ModalShell';
import ResponsiveSheet from '../../../../shared/components/ResponsiveSheet';
import { updateWorklog, type WorklogDto } from '../../api/activity-time-api';
import { formatMinutes, formatWorkDateLabel, parseDurationToMinutes } from './format-minutes';

type Props = {
  open: boolean;
  onClose: () => void;
  activityId: string;
  entry: WorklogDto | null;
  onSaved: () => void;
  /** dialog = centered ModalShell; sheet = mobile bottom ResponsiveSheet. */
  presentation?: 'dialog' | 'sheet';
};

export default function EditWorklogModal({
  open,
  onClose,
  activityId,
  entry,
  onSaved,
  presentation = 'dialog',
}: Props) {
  const [minutesDraft, setMinutesDraft] = useState('');
  const [startHm, setStartHm] = useState('09:00');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !entry) return;
    setMinutesDraft(formatMinutes(entry.minutes));
    setStartHm(
      entry.startMinute != null && Number.isFinite(entry.startMinute)
        ? minuteToHm(entry.startMinute)
        : '09:00',
    );
    setDescription(entry.description || '');
    setError(null);
  }, [open, entry]);

  if (!open || !entry) return null;

  const workDate =
    typeof entry.workDate === 'string' ? entry.workDate.slice(0, 10) : String(entry.workDate).slice(0, 10);
  const minutes = parseDurationToMinutes(minutesDraft);
  const invalid = minutes <= 0 || minutes > 1440;

  const submit = async () => {
    if (invalid || saving) return;
    setSaving(true);
    setError(null);
    try {
      await updateWorklog(activityId, entry.id, {
        minutes,
        startMinute: hmToMinute(startHm),
        description: description.trim() ? description.trim() : null,
        version: entry.version,
      });
      onSaved();
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to update worklog');
    } finally {
      setSaving(false);
    }
  };

  const footer = (
    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, width: '100%' }}>
      <button type="button" onClick={onClose} style={ghostBtn}>
        Cancel
      </button>
      <button type="button" onClick={() => void submit()} disabled={invalid || saving} style={primaryBtn}>
        {saving ? 'Saving…' : 'Save'}
      </button>
    </div>
  );

  const isSheet = presentation === 'sheet';
  const fieldInputStyle = isSheet ? inputStyleSheet : inputStyle;

  const body = (
    <div style={isSheet ? sheetPanelStyle : undefined}>
      <div style={{ marginBottom: 12, fontSize: 13, color: '#667085' }}>
        {formatWorkDateLabel(workDate)} · {entry.author.fullName || entry.author.email || 'Unknown'}
      </div>
      <label style={label}>Time</label>
      {/* iOS Safari: native time control overflows width:100% and eats right sheet padding. */}
      <div style={isSheet ? timeFieldWrapSheet : undefined}>
        <input
          type="time"
          step={60}
          value={startHm}
          onChange={(e) => setStartHm(e.target.value)}
          style={isSheet ? timeInputStyleSheet : fieldInputStyle}
          aria-label="Start time"
        />
      </div>
      <label style={{ ...label, marginTop: 12 }}>Spent</label>
      <input
        value={minutesDraft}
        onChange={(e) => setMinutesDraft(e.target.value)}
        placeholder="e.g. 1h 30m"
        style={{ ...fieldInputStyle, borderColor: invalid ? '#F04438' : '#D0D5DD' }}
        autoFocus={presentation === 'dialog'}
      />
      <label style={{ ...label, marginTop: 12 }}>Description</label>
      <textarea
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        rows={3}
        style={{ ...textareaStyle, ...(isSheet ? { fontSize: 16, minHeight: 72, maxWidth: '100%' } : {}) }}
      />
      {error && <p style={{ margin: '8px 0 0', color: '#B42318', fontSize: 12 }}>{error}</p>}
    </div>
  );

  if (presentation === 'sheet') {
    return (
      <ResponsiveSheet open={open} title="Edit time" onClose={onClose} placement="bottom" footer={footer} maxHeight="94vh">
        {body}
      </ResponsiveSheet>
    );
  }

  return (
    <ModalShell title="Edit time" onClose={onClose} footer={footer}>
      {body}
    </ModalShell>
  );
}

function minuteToHm(minute: number): string {
  const m = Math.max(0, Math.min(23 * 60 + 59, Math.floor(minute)));
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

function hmToMinute(hm: string): number {
  const match = /^(\d{1,2}):(\d{2})$/.exec(hm.trim());
  if (!match) return 0;
  const h = Number(match[1]);
  const min = Number(match[2]);
  if (!Number.isFinite(h) || !Number.isFinite(min) || h < 0 || h > 23 || min < 0 || min > 59) return 0;
  return h * 60 + min;
}

/** Match MobileActivityQuickCommentSheet panel padding. */
const sheetPanelStyle: React.CSSProperties = {
  padding: '8px 16px 16px',
  boxSizing: 'border-box',
  width: '100%',
  maxWidth: '100%',
  overflowX: 'hidden',
};
const label: React.CSSProperties = {
  display: 'block',
  fontSize: 11,
  fontWeight: 600,
  color: '#667085',
  marginBottom: 6,
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
};
const inputStyle: React.CSSProperties = {
  width: '100%',
  maxWidth: '100%',
  border: '1px solid #D0D5DD',
  borderRadius: 6,
  padding: '8px 10px',
  fontSize: 14,
  boxSizing: 'border-box',
};
const inputStyleSheet: React.CSSProperties = {
  ...inputStyle,
  height: 40,
  fontSize: 16,
  lineHeight: '22px',
};
/** Clip / constrain native iOS time control so sheet right padding stays visible. */
const timeFieldWrapSheet: React.CSSProperties = {
  width: '100%',
  maxWidth: '100%',
  minWidth: 0,
  overflow: 'hidden',
  boxSizing: 'border-box',
};
const timeInputStyleSheet: React.CSSProperties = {
  ...inputStyleSheet,
  minWidth: 0,
  maxWidth: '100%',
  display: 'block',
};
const textareaStyle: React.CSSProperties = {
  ...inputStyle,
  fontFamily: 'inherit',
  resize: 'vertical',
  minHeight: 64,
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
