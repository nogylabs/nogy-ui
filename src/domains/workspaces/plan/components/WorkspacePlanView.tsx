import { useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import {
  AlertCircle,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  FileText,
  Flag,
  Layers,
} from 'lucide-react';
import type { PlanActivityType, PlanMilestone, PlanRoadmapActivity } from '../model/planView.types';
import { mockMilestones, mockRoadmapActivities } from '../mock/roadmapMocks';
import { formatDateRange, getAllActivities, getPositionInTimeline, getTimelineColumns } from './planTimelineUtils';
import PlanDetailPanelMock from './PlanDetailPanelMock';

const LEFT_W = 320;
const TIMELINE_MIN_W = 800;
const ROW_MIN_W = 1200;

const statusFill: Record<string, string> = {
  'to-do': '#667085',
  'in-progress': '#1570EF',
  done: '#12B76A',
};

const priorityStyle: Record<string, CSSProperties> = {
  low: { border: '1px solid #98A2B3', color: '#344054' },
  medium: { border: '1px solid #84CAFF', color: '#175CD3' },
  high: { border: '1px solid #FEC84B', color: '#B54708' },
  critical: { border: '1px solid #FDA29B', color: '#B42318' },
};

const milestoneStroke: Record<PlanMilestone['type'], string> = {
  release: '#12B76A',
  deadline: '#F04438',
  review: '#1570EF',
};

/** X position for a % along the timeline track, relative to full row width (matches milestone header %). */
function timelineXCalc(percentAlongTimeline: number): string {
  const f = Math.max(0, Math.min(1, percentAlongTimeline / 100));
  return `calc(${LEFT_W}px + (100% - ${LEFT_W}px) * ${f})`;
}

function TypeIcon({ type }: { type: PlanActivityType }) {
  const color: Record<PlanActivityType, string> = {
    Feature: '#7F56D9',
    Story: '#079455',
    Task: '#1570EF',
    Bug: '#D92D20',
    'Sub-task': '#667085',
  };
  const c = color[type];
  switch (type) {
    case 'Feature':
      return <Layers size={16} color={c} />;
    case 'Story':
      return <FileText size={16} color={c} />;
    case 'Task':
      return <CheckSquare size={16} color={c} />;
    case 'Bug':
      return <AlertCircle size={16} color={c} />;
    default:
      return <CheckSquare size={16} color={c} />;
  }
}

export default function WorkspacePlanView({ workspaceName }: { workspaceName?: string }) {
  const [selected, setSelected] = useState<PlanRoadmapActivity | null>(null);
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set(['1', '2', '7']));

  const timelineColumns = useMemo(() => getTimelineColumns(), []);
  const allFlat = useMemo(() => getAllActivities(mockRoadmapActivities), []);
  const total = allFlat.length;
  const inProg = allFlat.filter((a) => a.status === 'in-progress').length;
  const doneC = allFlat.filter((a) => a.status === 'done').length;
  const overall =
    allFlat.length > 0 ? Math.round(allFlat.reduce((s, a) => s + a.progress, 0) / allFlat.length) : 0;

  const todayPct = getPositionInTimeline(new Date());

  const toggle = (id: string) => {
    setExpanded((prev) => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  };

  const barDims = (a: PlanRoadmapActivity) => {
    const left = getPositionInTimeline(a.startDate);
    const right = getPositionInTimeline(a.endDate);
    const width = Math.max(2, right - left);
    return { leftPct: left, widthPct: width };
  };

  function renderRows(activity: PlanRoadmapActivity): ReactNode[] {
    const rows: ReactNode[] = [];
    const hasChildren = Boolean(activity.children?.length);
    const isExp = expanded.has(activity.id);
    const level = activity.level ?? 0;
    const { leftPct, widthPct } = barDims(activity);
    const isTop = level === 0 && activity.type === 'Feature';

    rows.push(
      <div
        key={activity.id}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setSelected(activity);
          }
        }}
        onClick={() => setSelected(activity)}
        style={{
          display: 'flex',
          alignItems: 'center',
          minWidth: ROW_MIN_W,
          borderBottom: '1px solid #EAECF0',
          cursor: 'pointer',
          background: selected?.id === activity.id ? '#F2F4F7' : undefined,
        }}
        onMouseEnter={(e) => {
          if (selected?.id !== activity.id) (e.currentTarget as HTMLDivElement).style.background = '#F9FAFB';
        }}
        onMouseLeave={(e) => {
          if (selected?.id !== activity.id) (e.currentTarget as HTMLDivElement).style.background = '';
        }}
      >
        <div
          style={{
            width: LEFT_W,
            flexShrink: 0,
            padding: 12,
            borderRight: '1px solid #EAECF0',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, minWidth: 0, paddingLeft: level * 20 }}>
            {hasChildren ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggle(activity.id);
                }}
                style={{
                  border: 'none',
                  background: 'transparent',
                  padding: 2,
                  borderRadius: 4,
                  cursor: 'pointer',
                  flexShrink: 0,
                }}
              >
                {isExp ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
              </button>
            ) : (
              <div style={{ width: 20, flexShrink: 0 }} />
            )}
            <TypeIcon type={activity.type} />
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <span
                  role="presentation"
                  onClick={(e) => e.stopPropagation()}
                  style={{ fontSize: 12, fontFamily: 'monospace', color: '#1570EF', fontWeight: 700 }}
                >
                  {activity.key}
                </span>
                <span style={{ fontSize: 11, fontWeight: 600, borderRadius: 6, padding: '1px 6px', ...priorityStyle[activity.priority] }}>
                  {activity.priority}
                </span>
              </div>
              <div style={{ fontSize: 14, fontWeight: 600, color: '#101828', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {activity.name}
              </div>
            </div>
          </div>
        </div>
        <div style={{ flex: 1, padding: 12, position: 'relative', minWidth: TIMELINE_MIN_W, minHeight: 56 }}>
          <div style={{ position: 'relative', height: 56, width: '100%' }}>
            {timelineColumns.map((_, idx) => (
              <div
                key={`g-${activity.id}-${idx}`}
                style={{
                  position: 'absolute',
                  top: 0,
                  height: 56,
                  width: 1,
                  background: 'rgba(16, 24, 40, 0.08)',
                  left: `${(idx / timelineColumns.length) * 100}%`,
                }}
              />
            ))}
            <div
              style={{
                position: 'absolute',
                top: 4,
                left: `${leftPct}%`,
                width: `${widthPct}%`,
                height: isTop ? 32 : 24,
                borderRadius: 6,
                boxShadow: '0 1px 2px rgba(16,24,40,0.08)',
                zIndex: 2,
                overflow: 'hidden',
              }}
            >
              <div style={{ position: 'absolute', inset: 0, background: '#E4E7EC', borderRadius: 6 }} />
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  width: `${activity.progress}%`,
                  background: statusFill[activity.status],
                  borderRadius: 6,
                  display: 'flex',
                  alignItems: 'center',
                  paddingLeft: 8,
                }}
              >
                {isTop && activity.progress > 20 ? (
                  <span style={{ fontSize: 11, fontWeight: 800, color: '#fff', textShadow: '0 1px 1px rgba(0,0,0,0.25)' }}>{activity.progress}%</span>
                ) : null}
              </div>
            </div>
            <div style={{ position: 'absolute', top: 40, left: 0, fontSize: 10, color: '#667085', display: 'flex', gap: 8, zIndex: 3 }}>
              <span style={{ fontWeight: 600 }}>{activity.assignee}</span>
              <span>•</span>
              <span>{formatDateRange(activity.startDate, activity.endDate)}</span>
            </div>
          </div>
        </div>
      </div>,
    );

    if (hasChildren && isExp && activity.children) {
      activity.children.forEach((ch) => {
        rows.push(...renderRows(ch));
      });
    }
    return rows;
  }

  const activityRows = mockRoadmapActivities.flatMap((a) => renderRows(a));

  return (
    <div style={{ height: '100%', display: 'flex', overflow: 'hidden' }}>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        <div style={{ padding: 24, borderBottom: '1px solid #EAECF0', background: '#FFFFFF', flexShrink: 0 }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
            <div>
              <h1 style={{ fontSize: 24, fontWeight: 600, color: '#101828', margin: 0 }}>Plan</h1>
              <p style={{ fontSize: 14, color: '#667085', marginTop: 6, marginBottom: 0 }}>
                Timeline view of workspace activities
                {workspaceName ? ` · ${workspaceName}` : ''}
              </p>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
              <span style={{ fontSize: 11, fontWeight: 700, color: '#667085' }}>Status:</span>
              <Legend dot="#667085" label="To Do" />
              <Legend dot="#1570EF" label="In Progress" />
              <Legend dot="#12B76A" label="Done" />
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 24, marginTop: 16, fontSize: 14, flexWrap: 'wrap' }}>
            <span>
              <span style={{ color: '#667085' }}>Total Activities:</span>{' '}
              <strong style={{ color: '#101828' }}>{total}</strong>
            </span>
            <span>
              <span style={{ color: '#667085' }}>In Progress:</span>{' '}
              <strong style={{ color: '#1570EF' }}>{inProg}</strong>
            </span>
            <span>
              <span style={{ color: '#667085' }}>Completed:</span>{' '}
              <strong style={{ color: '#12B76A' }}>{doneC}</strong>
            </span>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <span style={{ color: '#667085' }}>Overall Progress:</span>
              <span style={{ width: 96, height: 8, background: '#E4E7EC', borderRadius: 99, overflow: 'hidden', display: 'inline-block', verticalAlign: 'middle' }}>
                <span style={{ display: 'block', height: '100%', width: `${overall}%`, background: '#1570EF', borderRadius: 99 }} />
              </span>
              <strong style={{ color: '#1570EF' }}>{overall}%</strong>
            </span>
          </div>
        </div>

        <div style={{ display: 'flex', borderBottom: '1px solid #EAECF0', background: '#F9FAFB', flexShrink: 0, minWidth: ROW_MIN_W }}>
          <div style={{ width: LEFT_W, padding: 12, borderRight: '1px solid #EAECF0', flexShrink: 0, fontSize: 14, fontWeight: 600 }}>Activity</div>
          <div style={{ flex: 1, display: 'flex', minWidth: TIMELINE_MIN_W }}>
            {timelineColumns.map((m, i) => (
              <div
                key={i}
                style={{
                  flex: 1,
                  minWidth: 120,
                  padding: 12,
                  borderRight: i === timelineColumns.length - 1 ? undefined : '1px solid #EAECF0',
                  textAlign: 'center',
                  fontSize: 12,
                  fontWeight: 600,
                  color: '#344054',
                }}
              >
                {m.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}
              </div>
            ))}
          </div>
        </div>

        <div style={{ display: 'flex', borderBottom: '1px solid #EAECF0', background: '#F2F4F7', flexShrink: 0, minWidth: ROW_MIN_W }}>
          <div style={{ width: LEFT_W, padding: 12, borderRight: '1px solid #EAECF0', flexShrink: 0, display: 'flex', alignItems: 'center', gap: 8, fontSize: 14, fontWeight: 600 }}>
            <Flag size={16} />
            Milestones
          </div>
          <div style={{ flex: 1, padding: 12, position: 'relative', minHeight: 64, minWidth: TIMELINE_MIN_W }}>
            {timelineColumns.map((_, idx) => (
              <div
                key={`mg-${idx}`}
                style={{
                  position: 'absolute',
                  top: 0,
                  bottom: 0,
                  width: 1,
                  background: 'rgba(16, 24, 40, 0.12)',
                  left: `${(idx / timelineColumns.length) * 100}%`,
                }}
              />
            ))}
            <div
              style={{
                position: 'absolute',
                top: 0,
                bottom: 0,
                width: 2,
                background: '#101828',
                left: `${todayPct}%`,
                zIndex: 4,
                transform: 'translateX(-50%)',
              }}
            >
              <div
                style={{
                  position: 'absolute',
                  top: -2,
                  left: '50%',
                  transform: 'translateX(-50%)',
                  background: '#101828',
                  color: '#fff',
                  fontSize: 10,
                  fontWeight: 700,
                  padding: '2px 6px',
                  borderRadius: 4,
                  whiteSpace: 'nowrap',
                }}
              >
                Today
              </div>
            </div>
            {mockMilestones.map((ms) => (
              <MilestoneMarker key={ms.id} milestone={ms} stroke={milestoneStroke[ms.type]} />
            ))}
          </div>
        </div>

        <div style={{ flex: 1, overflow: 'auto' }}>
          <div style={{ position: 'relative', minWidth: ROW_MIN_W }}>
            {activityRows}
            {mockMilestones.map((ms) => {
              const pos = getPositionInTimeline(ms.date);
              const stroke = milestoneStroke[ms.type];
              return (
                <div
                  key={`gantt-milestone-${ms.id}`}
                  title={`${ms.name} — ${ms.date.toLocaleDateString()}`}
                  style={{
                    position: 'absolute',
                    top: 0,
                    bottom: 0,
                    left: timelineXCalc(pos),
                    transform: 'translateX(-50%)',
                    width: 2,
                    backgroundImage: `repeating-linear-gradient(to bottom, ${stroke} 0px, ${stroke} 5px, transparent 5px, transparent 10px)`,
                    pointerEvents: 'none',
                    zIndex: 2,
                  }}
                />
              );
            })}
            <div
              style={{
                position: 'absolute',
                top: 0,
                bottom: 0,
                width: 2,
                background: '#101828',
                pointerEvents: 'none',
                zIndex: 4,
                left: timelineXCalc(todayPct),
                transform: 'translateX(-50%)',
              }}
            />
          </div>
        </div>
      </div>
      {selected ? <PlanDetailPanelMock activity={selected} onClose={() => setSelected(null)} /> : null}
    </div>
  );
}

function Legend({ dot, label }: { dot: string; label: string }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
      <span style={{ width: 12, height: 12, borderRadius: 4, background: dot }} />
      <span style={{ fontSize: 12, color: '#344054' }}>{label}</span>
    </div>
  );
}

function MilestoneMarker({ milestone, stroke }: { milestone: PlanMilestone; stroke: string }) {
  const pos = getPositionInTimeline(milestone.date);
  return (
    <div style={{ position: 'absolute', left: `${pos}%`, top: 0, bottom: 0, zIndex: 2, transform: 'translateX(-50%)' }}>
      <div
        style={{
          position: 'absolute',
          top: 0,
          bottom: 0,
          left: '50%',
          width: 2,
          transform: 'translateX(-50%)',
          backgroundImage: `linear-gradient(to bottom, ${stroke} 40%, transparent 40%, transparent 60%, ${stroke} 60%)`,
          backgroundSize: '2px 8px',
          backgroundRepeat: 'repeat-y',
        }}
      />
      <div style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)' }}>
        <div
          title={`${milestone.name} — ${milestone.date.toLocaleDateString()}`}
          style={{
            width: 14,
            height: 14,
            transform: 'rotate(45deg)',
            border: `2px solid ${stroke}`,
            background: '#fff',
            cursor: 'default',
          }}
        />
      </div>
    </div>
  );
}
