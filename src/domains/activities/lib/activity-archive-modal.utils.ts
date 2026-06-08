export type ActivityArchiveImpact = {
  selectedCount: number;
  childActivities: number;
  totalActivities: number;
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
  return bullets;
}
