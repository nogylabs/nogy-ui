import { settingsBadgeStyle } from '../../../shared/components/settings/settingsTableStyles';

export function challengeStatusLabel(status: string, currentPhase?: string | null): string {
  if (status === 'RUNNING' && currentPhase === 'RESULTS') {
    return 'Results (live)';
  }
  const map: Record<string, string> = {
    DRAFT: 'Draft',
    WAITING_FOR_PLAYERS: 'Waiting',
    RUNNING: 'Running',
    FINISHED: 'Finished',
    CANCELLED: 'Cancelled',
  };
  return map[status] ?? status;
}

export function challengeStatusColors(
  status: string,
  currentPhase?: string | null,
): { bg: string; color: string } {
  if (status === 'RUNNING' && currentPhase === 'RESULTS') {
    return { bg: '#FFFAEB', color: '#B54708' };
  }
  const map: Record<string, { bg: string; color: string }> = {
    DRAFT: { bg: '#F2F4F7', color: '#344054' },
    WAITING_FOR_PLAYERS: { bg: '#EFF8FF', color: '#175CD3' },
    RUNNING: { bg: '#ECFDF3', color: '#027A48' },
    FINISHED: { bg: '#F4F3FF', color: '#5925DC' },
    CANCELLED: { bg: '#FEF3F2', color: '#B42318' },
  };
  return map[status] ?? { bg: '#F2F4F7', color: '#344054' };
}

export function ChallengeStatusBadge({
  status,
  currentPhase,
}: {
  status: string;
  currentPhase?: string | null;
}) {
  const colors = challengeStatusColors(status, currentPhase);
  return (
    <span style={{ ...settingsBadgeStyle, background: colors.bg, color: colors.color }}>
      {challengeStatusLabel(status, currentPhase)}
    </span>
  );
}
