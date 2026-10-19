export type ActivityArchiveImpact = {
  selectedCount: number;
  childActivities: number;
  totalActivities: number;
  inboundRelationships: number;
};

export function activityArchiveWarningBullets(
  impact: ActivityArchiveImpact | null,
  loading: boolean,
): string[] {
  if (loading) return ['Loading impact…'];
  if (!impact) return [];
  const bullets: string[] = [];
  if (impact.childActivities > 0) {
    bullets.push(
      `${impact.childActivities} child activit${impact.childActivities === 1 ? 'y' : 'ies'}`,
    );
  }
  if (impact.inboundRelationships > 0) {
    bullets.push(
      `${impact.inboundRelationships} inbound relationship${impact.inboundRelationships === 1 ? '' : 's'}`,
    );
  }
  return bullets;
}
