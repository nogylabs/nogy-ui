import { Clock3, Play } from 'lucide-react';
import { formatMinutes } from './format-minutes';

type Props = {
  spentMinutes: number;
  statusCategory?: string | null;
  longRunning?: boolean;
  /** ISO start of open AUTOMATIC session — live tick when provided. */
  activeSessionStartedAt?: string | null;
  /** Shared board clock (ms); required for live tick. */
  nowMs?: number;
  directMinutes?: number;
  childrenMinutes?: number;
};

/** Compact spent chip for board / My Work cards (sample TimeCounter look). */
export default function CardSpentChip({
  spentMinutes,
  statusCategory,
  longRunning,
  activeSessionStartedAt,
  nowMs,
  directMinutes,
  childrenMinutes,
}: Props) {
  const active = String(statusCategory || '').toUpperCase() === 'IN_PROGRESS';
  const sessionStart = activeSessionStartedAt ? Date.parse(activeSessionStartedAt) : NaN;
  const liveExtra =
    active && Number.isFinite(sessionStart) && typeof nowMs === 'number'
      ? Math.max(0, Math.floor((nowMs - sessionStart) / 60000))
      : 0;
  const displayMinutes = (spentMinutes || 0) + liveExtra;
  if (!displayMinutes || displayMinutes <= 0) return null;

  const bg = longRunning ? '#FFF6ED' : active && liveExtra > 0 ? '#EFF8FF' : active ? '#EFF8FF' : '#F2F4F7';
  const fg = longRunning ? '#B54708' : active ? '#175CD3' : '#667085';
  const totalLabel = formatMinutes(displayMinutes);
  const tipParts = [
    `Spent ${totalLabel}`,
    typeof directMinutes === 'number' ? `own ${formatMinutes(directMinutes)}` : null,
    typeof childrenMinutes === 'number' ? `children ${formatMinutes(childrenMinutes)}` : null,
    liveExtra > 0 ? 'live session' : null,
    longRunning ? 'long-running — review time' : null,
  ].filter(Boolean);

  return (
    <span
      title={tipParts.join(' · ')}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 3,
        borderRadius: 4,
        padding: '2px 6px',
        fontSize: 10,
        fontWeight: 600,
        background: bg,
        color: fg,
        flexShrink: 0,
        whiteSpace: 'nowrap',
      }}
    >
      {active && liveExtra > 0 ? <Play size={10} fill="currentColor" /> : <Clock3 size={11} />}
      {totalLabel}
    </span>
  );
}
