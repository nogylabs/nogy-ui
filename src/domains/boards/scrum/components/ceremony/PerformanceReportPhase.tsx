import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import ActionButton from '../../../../../shared/components/ActionButton';
import { fetchSprintMetrics } from '../../api/scrum-api';
import { apiMetricsToPerformanceSnapshot } from '../../lib/scrum-metrics-adapter';
import type { SprintPerformanceSnapshot } from '../../lib/scrum-metrics-types';
import type { ScrumSprint, ScrumTeamMember } from '../../lib/scrum-types';
import SprintPerformanceReportPanel from '../metrics/SprintPerformanceReportPanel';

type Props = {
  sprint: ScrumSprint;
  team: ScrumTeamMember[];
  onNext: () => void;
  onBack: () => void;
};

export default function PerformanceReportPhase({ sprint, team, onNext, onBack }: Props) {
  const [performance, setPerformance] = useState<SprintPerformanceSnapshot | null>(null);
  const [totalTaskCount, setTotalTaskCount] = useState(0);
  const [teamSize, setTeamSize] = useState(team.length);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    void fetchSprintMetrics(sprint.id)
      .then((dto) => {
        if (cancelled) return;
        setPerformance(apiMetricsToPerformanceSnapshot(dto));
        setTotalTaskCount(dto.totalTaskCount);
        setTeamSize(dto.teamSize);
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : 'Failed to load metrics');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [sprint.id]);

  const footer = (
    <div style={{ display: 'flex', justifyContent: 'space-between', paddingTop: 16, borderTop: '1px solid #EAECF0' }}>
      <ActionButton text="Back" icon={ChevronLeft} color="gray" onClick={onBack} />
      <ActionButton text="Continue to retro" icon={ChevronRight} color="black" onClick={onNext} enabled={!loading && !!performance} />
    </div>
  );

  if (loading) {
    return <p style={{ fontSize: 14, color: '#667085' }}>Loading sprint performance…</p>;
  }

  if (error || !performance) {
    return (
      <div>
        <p style={{ color: '#B42318', fontSize: 14 }}>{error ?? 'Metrics unavailable'}</p>
        {footer}
      </div>
    );
  }

  return (
    <SprintPerformanceReportPanel
      sprint={sprint}
      performance={performance}
      teamSize={teamSize}
      totalTaskCount={totalTaskCount}
      hideReportHeader
      footer={footer}
    />
  );
}
