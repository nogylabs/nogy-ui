import { useEffect, useState } from 'react';
import InlineActivityReferenceCard, {
  type InlineActivityReferenceCardProps,
} from './InlineActivityReferenceCard';
import { fetchActivityMentionCardSnapshot } from './activity-mention-card-api';

type Props = InlineActivityReferenceCardProps;

/** View card — uses token attrs when present; fetches live icon/status when missing (NGB-054 §4). */
export default function InlineActivityReferenceCardResolved({
  activityId,
  keyLabel,
  title,
  statusName,
  statusCategory,
  statusColor,
  activityTypeIcon,
  activityTypeColor,
  ...rest
}: Props) {
  const [live, setLive] = useState<Partial<Props>>({});

  const needsFetch = Boolean(
    activityId && (!activityTypeIcon || !statusName),
  );

  useEffect(() => {
    if (!needsFetch || !activityId) return;
    let cancelled = false;
    void fetchActivityMentionCardSnapshot(activityId)
      .then((snap) => {
        if (cancelled) return;
        setLive({
          keyLabel: snap.key,
          title: snap.title,
          activityTypeIcon: snap.activityTypeIcon,
          activityTypeColor: snap.activityTypeColor,
          statusName: snap.statusName,
          statusCategory: snap.statusCategory,
          statusColor: snap.statusColor,
        });
      })
      .catch(() => {
        /* keep token fallback key/title */
      });
    return () => {
      cancelled = true;
    };
  }, [activityId, needsFetch]);

  return (
    <InlineActivityReferenceCard
      {...rest}
      activityId={activityId}
      keyLabel={live.keyLabel || keyLabel}
      title={live.title || title}
      activityTypeIcon={activityTypeIcon || live.activityTypeIcon}
      activityTypeColor={activityTypeColor || live.activityTypeColor}
      statusName={statusName || live.statusName}
      statusCategory={statusCategory || live.statusCategory}
      statusColor={statusColor || live.statusColor}
    />
  );
}
