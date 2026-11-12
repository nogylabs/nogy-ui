import type { CSSProperties } from 'react';
import { resolveUserAvatarSrc } from '../../../../../shared/avatar/resolveUserAvatarSrc';
import { useUserAvatarObjectUrl } from '../../../../../shared/avatar/useUserAvatarObjectUrl';
import type { ScrumTask, ScrumTeamMember } from '../../lib/scrum-types';

type Props = {
  team: ScrumTeamMember[];
  tasks: ScrumTask[];
  completedIds: Set<string>;
  matchMember?: (task: ScrumTask, member: ScrumTeamMember) => boolean;
};

export default function CeremonyMembersProgress({ team, tasks, completedIds, matchMember }: Props) {
  const taskForMember = (t: ScrumTask, m: ScrumTeamMember) =>
    matchMember ? matchMember(t, m) : t.assigneeName === m.name;

  const total = team.length;
  const reviewed = team.filter((m) => {
    const memberTasks = tasks.filter((t) => taskForMember(t, m));
    if (memberTasks.length === 0) return true;
    return memberTasks.every((t) => completedIds.has(t.id) || t.done);
  }).length;
  const pct = total > 0 ? Math.round((reviewed / total) * 100) : 0;

  return (
    <div style={{ marginBottom: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8, fontSize: 13, color: '#667085' }}>
        <span>Team review progress</span>
        <span style={{ fontWeight: 600, color: '#344054' }}>{pct}%</span>
      </div>
      <div style={{ height: 8, background: '#EAECF0', borderRadius: 4, overflow: 'hidden', marginBottom: 12 }}>
        <div style={{ height: '100%', width: `${pct}%`, background: '#12B76A', transition: 'width 0.2s' }} />
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {team.map((m) => {
          const memberTasks = tasks.filter((t) => taskForMember(t, m));
          const doneCount = memberTasks.filter((t) => completedIds.has(t.id) || t.done).length;
          const memberPct = memberTasks.length > 0 ? Math.round((doneCount / memberTasks.length) * 100) : 100;
          return <MemberChip key={m.id} member={m} pct={memberPct} count={doneCount} total={memberTasks.length} />;
        })}
      </div>
    </div>
  );
}

function MemberChip({
  member,
  pct,
  count,
  total,
}: {
  member: ScrumTeamMember;
  pct: number;
  count: number;
  total: number;
}) {
  const blob = useUserAvatarObjectUrl(member.userId, member.avatarFileId ?? undefined);
  const src = member.userId
    ? resolveUserAvatarSrc({ userId: member.userId, avatarFileId: member.avatarFileId ?? undefined }, blob)
    : undefined;
  const initials = member.name
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2);

  return (
    <div style={chipStyle} title={`${member.name}: ${count}/${total}`}>
      {src ? (
        <img src={src} alt="" width={28} height={28} style={{ borderRadius: '50%', objectFit: 'cover' }} />
      ) : (
        <span style={avatarFallback}>{initials}</span>
      )}
      <div style={{ minWidth: 0 }}>
        <p style={{ margin: 0, fontSize: 12, fontWeight: 500, color: '#344054' }}>{member.name.split(' ')[0]}</p>
        <p style={{ margin: 0, fontSize: 11, color: '#667085' }}>{pct}%</p>
      </div>
    </div>
  );
}

const chipStyle: CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  padding: '6px 10px',
  border: '1px solid #EAECF0',
  borderRadius: 8,
  background: 'var(--ng-surface-panel, #fff)',
};

const avatarFallback: CSSProperties = {
  width: 28,
  height: 28,
  borderRadius: '50%',
  background: '#E4E7EC',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  fontSize: 10,
  fontWeight: 600,
  color: '#475467',
};
