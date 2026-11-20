import { useEffect, useRef, useState } from 'react';
import { Pencil, Plus } from 'lucide-react';
import SegmentedToggle from '../../../../shared/components/SegmentedToggle';
import {
  fetchTimeSummary,
  patchEstimate,
  patchTrackingMode,
  type TimeSummary,
} from '../../api/activity-time-api';
import { formatMinutes, parseDurationToMinutes } from './format-minutes';

type Props = {
  activityId: string;
  readOnly?: boolean;
  /**
   * Mobile chrome: hide estimation/tracking mode pencil; show + Log time.
   * Spent / Manual estimate remain interactive when not readOnly.
   */
  mobileChrome?: boolean;
  onConfirmPending?: () => void;
  /** Open manual Log Time when spent is clicked and nothing is pending. */
  onLogTime?: () => void;
  refreshKey?: number;
  /** Scheme level; when 0 (leaf), hide Sub-elements bar. */
  schemeLevel?: number | null;
};

function trackingLabel(mode: TimeSummary['trackingMode']): string {
  if (mode === 'MANUAL_ONLY') return 'Manual-only tracking';
  if (mode === 'ROLLUP_ONLY') return 'Rollup-only tracking';
  return 'Automatic tracking';
}

function estimateLabel(mode: TimeSummary['estimateMode']): string {
  return mode === 'ROLLUP' ? 'Rollup estimation' : 'Manual estimation';
}

export default function TimeAndEstimatePanel({
  activityId,
  readOnly = false,
  mobileChrome = false,
  onConfirmPending,
  onLogTime,
  refreshKey = 0,
  schemeLevel = null,
}: Props) {
  const [summary, setSummary] = useState<TimeSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [editingEstimate, setEditingEstimate] = useState(false);
  const [estimateDraft, setEstimateDraft] = useState('');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const skipEstimateBlurSave = useRef(false);

  const load = async () => {
    try {
      setError(null);
      const data = await fetchTimeSummary(activityId);
      if (typeof (data as { dailyHoursMinutes?: number }).dailyHoursMinutes === 'number') {
        const { setDailyHoursMinutes } = await import('./format-minutes');
        setDailyHoursMinutes((data as { dailyHoursMinutes: number }).dailyHoursMinutes);
      }
      setSummary(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load time summary');
    }
  };

  useEffect(() => {
    void load();
  }, [activityId, refreshKey]);

  useEffect(() => {
    if (!settingsOpen) return;
    const onDoc = (e: MouseEvent) => {
      if (!popoverRef.current) return;
      if (!popoverRef.current.contains(e.target as Node)) setSettingsOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, [settingsOpen]);

  if (error) {
    return (
      <div style={wrapStyle}>
        <label style={labelStyle}>Time & Estimate</label>
        <p style={{ margin: 0, fontSize: 12, color: '#B42318' }}>{error}</p>
      </div>
    );
  }

  if (!summary) {
    return (
      <div style={wrapStyle}>
        <label style={labelStyle}>Time & Estimate</label>
        <p style={{ margin: 0, fontSize: 12, color: '#667085' }}>Loading…</p>
      </div>
    );
  }

  const total = summary.totalSpentMinutes;
  const estimated = summary.estimateMinutes;
  const hasEstimate = estimated != null && estimated > 0;
  const over = hasEstimate && total > (estimated as number);
  const variance = hasEstimate ? Math.abs((estimated as number) - total) : 0;
  const estimatePercent = hasEstimate ? Math.round((total / (estimated as number)) * 100) : null;
  const showSubElements = typeof schemeLevel === 'number' ? schemeLevel > 0 : true;
  const directPercent = showSubElements
    ? total
      ? Math.round((summary.directMinutes / total) * 100)
      : 0
    : 100;
  const childrenPercent = showSubElements ? (total ? 100 - directPercent : 0) : 0;

  const setMode = async (mode: 'MANUAL' | 'ROLLUP') => {
    if (readOnly || saving) return;
    setSaving(true);
    try {
      await patchEstimate(activityId, { estimateMode: mode });
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to update estimate mode');
    } finally {
      setSaving(false);
    }
  };

  const setTracking = async (mode: TimeSummary['trackingMode']) => {
    if (readOnly || saving) return;
    setSaving(true);
    try {
      await patchTrackingMode(activityId, mode);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to update tracking mode');
    } finally {
      setSaving(false);
    }
  };

  const saveEstimateMinutes = async () => {
    if (readOnly || saving) return;
    const minutes = estimateDraft.trim() === '' ? null : parseDurationToMinutes(estimateDraft);
    setSaving(true);
    try {
      await patchEstimate(activityId, { estimateMode: 'MANUAL', estimateMinutes: minutes });
      setEditingEstimate(false);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to update estimate');
    } finally {
      setSaving(false);
    }
  };

  const modeSummary = `${trackingLabel(summary.trackingMode)} · ${estimateLabel(summary.estimateMode)}`;

  return (
    <div style={wrapStyle}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
        <div style={{ minWidth: 0, flex: 1 }}>
          <label style={{ ...labelStyle, marginBottom: 4 }}>Time & Estimate</label>
          <p style={modeSummaryStyle} title={modeSummary}>
            {modeSummary}
          </p>
        </div>
        {!readOnly && mobileChrome ? (
          <button type="button" style={logTimeBtn} onClick={() => onLogTime?.()}>
            <Plus size={14} /> Log time
          </button>
        ) : null}
        {!readOnly && !mobileChrome ? (
          <div style={{ position: 'relative' }} ref={popoverRef}>
            <button
              type="button"
              aria-label="Edit estimation and tracking"
              title="Edit estimation and tracking"
              onClick={() => setSettingsOpen((v) => !v)}
              style={penBtn}
            >
              <Pencil size={14} color="#667085" />
            </button>
            {settingsOpen ? (
              <div style={popoverStyle} role="dialog" aria-label="Time settings">
                <div style={popoverRow}>
                  <span style={popoverLabel}>Estimation</span>
                  <SegmentedToggle<'MANUAL' | 'ROLLUP'>
                    value={(summary.estimateMode as 'MANUAL' | 'ROLLUP') || 'MANUAL'}
                    onChange={(v) => void setMode(v)}
                    fullWidth
                    disabled={saving}
                    aria-label="Estimation mode"
                    items={[
                      { value: 'MANUAL', label: 'Manual' },
                      { value: 'ROLLUP', label: 'Rollup' },
                    ]}
                  />
                </div>
                <div style={{ ...popoverRow, marginTop: 10 }}>
                  <span style={popoverLabel}>Tracking</span>
                  <SegmentedToggle<TimeSummary['trackingMode']>
                    value={summary.trackingMode}
                    onChange={(v) => void setTracking(v)}
                    fullWidth
                    disabled={saving}
                    aria-label="Tracking mode"
                    items={[
                      { value: 'AUTOMATIC', label: 'Auto' },
                      { value: 'MANUAL_ONLY', label: 'Manual' },
                      { value: 'ROLLUP_ONLY', label: 'Rollup' },
                    ]}
                  />
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>

      <div style={cardStyle}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 0 }}>
          <div style={{ paddingRight: 12, borderRight: '1px solid #EAECF0' }}>
            <p style={eyebrow}>Total Spent</p>
            <p
              style={{
                ...bigNum,
                cursor: !readOnly && (onConfirmPending || onLogTime) ? 'pointer' : 'default',
              }}
              title={
                !readOnly
                  ? summary.pendingMinutes > 0
                    ? 'Review pending time'
                    : 'Log time'
                  : undefined
              }
              onClick={() => {
                if (readOnly) return;
                if (summary.pendingMinutes > 0 && onConfirmPending) onConfirmPending();
                else onLogTime?.();
              }}
            >
              {formatMinutes(total)}
            </p>
          </div>
          <div style={{ paddingLeft: 12 }}>
            <p style={eyebrow}>Estimated</p>
            {editingEstimate && summary.estimateMode !== 'ROLLUP' && !readOnly ? (
              <input
                value={estimateDraft}
                onChange={(e) => setEstimateDraft(e.target.value)}
                placeholder="e.g. 1.5d or 8h"
                style={{ ...inputStyle, marginTop: 4, maxWidth: 140 }}
                autoFocus
                onBlur={() => {
                  if (skipEstimateBlurSave.current) {
                    skipEstimateBlurSave.current = false;
                    return;
                  }
                  void saveEstimateMinutes();
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    (e.target as HTMLInputElement).blur();
                  }
                  if (e.key === 'Escape') {
                    skipEstimateBlurSave.current = true;
                    setEditingEstimate(false);
                  }
                }}
              />
            ) : (
              <p
                style={{
                  ...bigNum,
                  color: hasEstimate ? '#111827' : '#98A2B3',
                  cursor: !readOnly && summary.estimateMode !== 'ROLLUP' ? 'pointer' : 'default',
                }}
                title={!readOnly && summary.estimateMode !== 'ROLLUP' ? 'Click to edit estimate' : undefined}
                onClick={() => {
                  if (readOnly || summary.estimateMode === 'ROLLUP') return;
                  setEstimateDraft(hasEstimate ? formatMinutes(estimated as number) : '');
                  setEditingEstimate(true);
                }}
              >
                {hasEstimate ? formatMinutes(estimated) : 'Not set'}
              </p>
            )}
          </div>
        </div>

        {hasEstimate && estimatePercent != null && (
          <div style={{ marginTop: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, marginBottom: 6 }}>
              <span>Estimate consumed</span>
              <span style={{ color: over ? '#B54708' : '#667085', fontWeight: over ? 600 : 400 }}>
                {estimatePercent}%
              </span>
            </div>
            <div style={barTrack}>
              <div
                style={{
                  ...barFill,
                  width: `${Math.min(100, estimatePercent)}%`,
                  background: over ? '#F79009' : '#12B76A',
                }}
              />
            </div>
            <p style={{ margin: '6px 0 0', fontSize: 11, color: over ? '#B54708' : '#667085' }}>
              {over ? `${formatMinutes(variance)} over estimate` : `${formatMinutes(variance)} remaining`}
            </p>
          </div>
        )}

        <div style={{ marginTop: 14, borderTop: '1px solid #EAECF0', paddingTop: 12 }}>
          <p style={{ ...eyebrow, marginBottom: 8 }}>Where the time was spent</p>
          <TimeBar
            label="Current activity"
            minutes={summary.directMinutes}
            percent={directPercent}
            color="#3B82F6"
          />
          {showSubElements ? (
            <>
              <div style={{ height: 8 }} />
              <TimeBar
                label="Sub-elements"
                minutes={summary.childrenMinutes}
                percent={childrenPercent}
                color="#8B5CF6"
              />
            </>
          ) : null}
        </div>

        {summary.pendingMinutes > 0 && (
          <div style={pendingStyle}>
            <div>
              <p style={{ margin: 0, fontSize: 12, fontWeight: 600 }}>Time to confirm</p>
              <p style={{ margin: '4px 0 0', fontSize: 11, color: '#667085' }}>
                {formatMinutes(summary.pendingMinutes)} pending automatic time
                {summary.longRunning ? ' · long-running session' : ''}
              </p>
            </div>
            {!readOnly && onConfirmPending && (
              <button type="button" style={linkBtn} onClick={onConfirmPending}>
                Review
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

function TimeBar({
  label,
  minutes,
  percent,
  color,
}: {
  label: string;
  minutes: number;
  percent: number;
  color: string;
}) {
  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11, marginBottom: 4 }}>
        <span style={{ color: '#667085' }}>{label}</span>
        <span style={{ fontWeight: 500 }}>{formatMinutes(minutes)}</span>
      </div>
      <div style={barTrack}>
        <div style={{ ...barFill, width: `${percent}%`, background: color, height: 6 }} />
      </div>
    </div>
  );
}

const wrapStyle: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 8 };
const labelStyle: React.CSSProperties = {
  fontSize: 12,
  fontWeight: 600,
  color: '#667085',
  marginBottom: 8,
};
const modeSummaryStyle: React.CSSProperties = {
  margin: 0,
  fontSize: 11,
  color: '#98A2B3',
  lineHeight: 1.35,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
};
const cardStyle: React.CSSProperties = {
  border: '1px solid #EAECF0',
  borderRadius: 8,
  background: 'var(--ng-surface-panel, #fff)',
  padding: 12,
  boxShadow: '0 1px 2px rgba(16,24,40,0.04)',
};
const eyebrow: React.CSSProperties = {
  margin: 0,
  fontSize: 10,
  fontWeight: 600,
  letterSpacing: '0.04em',
  textTransform: 'uppercase',
  color: '#98A2B3',
};
const bigNum: React.CSSProperties = { margin: '4px 0 0', fontSize: 20, fontWeight: 600, color: '#111827' };
const barTrack: React.CSSProperties = { height: 8, borderRadius: 999, background: '#F2F4F7', overflow: 'hidden' };
const barFill: React.CSSProperties = { height: '100%', borderRadius: 999 };
const pendingStyle: React.CSSProperties = {
  marginTop: 12,
  padding: 10,
  borderRadius: 8,
  background: '#FFFAEB',
  border: '1px solid #FEDF89',
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  gap: 8,
};
const linkBtn: React.CSSProperties = {
  border: '1px solid #D0D5DD',
  background: '#fff',
  borderRadius: 6,
  padding: '6px 10px',
  fontSize: 12,
  cursor: 'pointer',
};
const inputStyle: React.CSSProperties = {
  border: '1px solid #D0D5DD',
  borderRadius: 6,
  padding: '4px 8px',
  fontSize: 14,
  width: '100%',
  maxWidth: 100,
};
const penBtn: React.CSSProperties = {
  border: '1px solid #EAECF0',
  background: '#fff',
  borderRadius: 6,
  width: 28,
  height: 28,
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  cursor: 'pointer',
  padding: 0,
};
const logTimeBtn: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
  border: '1px solid #D0D5DD',
  background: '#fff',
  borderRadius: 8,
  padding: '6px 10px',
  fontSize: 12,
  fontWeight: 500,
  color: '#344054',
  cursor: 'pointer',
  flexShrink: 0,
};
const popoverStyle: React.CSSProperties = {
  position: 'absolute',
  top: '100%',
  right: 0,
  marginTop: 6,
  zIndex: 40,
  width: 280,
  padding: 12,
  borderRadius: 8,
  border: '1px solid #EAECF0',
  background: '#fff',
  boxShadow: '0 8px 24px rgba(16,24,40,0.12)',
};
const popoverRow: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 6,
};
const popoverLabel: React.CSSProperties = {
  fontSize: 11,
  fontWeight: 600,
  color: '#667085',
};
