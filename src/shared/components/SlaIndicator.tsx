import { useState, useSyncExternalStore } from 'react';
import { CircleAlert, CircleCheck, CirclePause, CircleStop, Clock3, Timer } from 'lucide-react';
import './sla-indicator.css';

export type SlaClock = {
  goal?:string; state: string; dueAt: string | null; endedAt: string | null; breachedAt: string | null;
  remainingSeconds: number; serverTime: number; windows: [number, number][] | null;
  targetSeconds: number; ruleName: string | null; calendar: string | null;
};

export const SLA_STATES = {
  running: { icon: Clock3, label: 'On track' },
  risk: { icon: Timer, label: 'At risk · 80% used' },
  paused: { icon: CirclePause, label: 'Paused' },
  met: { icon: CircleCheck, label: 'Met' },
  breached: { icon: CircleAlert, label: 'Breached' },
  stopped: { icon: CircleStop, label: 'Stopped' },
};

const subscribers = new Set<() => void>();
let timer: number | undefined;
let now = Date.now();
const snapshot = () => now;
function subscribe(update: () => void) {
  subscribers.add(update);
  if (timer === undefined) {
    now = Date.now();
    timer = window.setInterval(() => {
      now = Date.now();
      subscribers.forEach(fn => fn());
    }, 1000);
  }
  return () => {
    subscribers.delete(update);
    if (!subscribers.size) {
      window.clearInterval(timer);
      timer = undefined;
    }
  };
}
const frozen = () => () => {};
const received = new WeakMap<SlaClock, number>();
function anchor(clock: SlaClock) {
  if (!received.has(clock)) received.set(clock, Date.now());
  return received.get(clock)!;
}

function duration(value: number) {
  const seconds = Math.max(0, Math.floor(value));
  if (seconds < 60) return seconds + 's';
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  return hours ? hours + 'h' + (minutes ? ' ' + minutes + 'm' : '') : minutes + 'm';
}

export function presentSla(clock: SlaClock, elapsedMs: number): [keyof typeof SLA_STATES, string] {
  const { serverTime, windows, state, targetSeconds } = clock;
  const time = serverTime + elapsedMs;
  const spent = windows?.reduce((total,[a,b]) =>
    total + Math.max(0, Math.min(time,b) - Math.max(a,serverTime)), 0) ?? elapsedMs;
  const active = state === 'RUNNING' && !clock.endedAt;
  const left = clock.remainingSeconds - (active ? Math.floor(spent / 1000) : 0);
  const reason = state === 'EXCLUDED' ? 'Cancelled' : state === 'UNANSWERED' ? 'Unanswered' : '';
  if (clock.breachedAt || state === 'BREACHED' || (active && left < 0)) {
    if (clock.endedAt && !reason) {
      const action = clock.goal === 'FIRST_RESPONSE' ? 'Replied' : 'Resolved';
      return ['breached', action + ' ' + duration(-left) + ' late'];
    }
    const suffix = reason || (state === 'PAUSED' ? 'Paused' : '');
    return ['breached', duration(-left) + ' overdue' + (suffix ? ' · ' + suffix : '')];
  }
  if (reason) return ['stopped', reason];
  if (state === 'MET') return ['met', 'Met in ' + duration(targetSeconds - left)];
  const remaining = duration(left) + ' left';
  if (state === 'PAUSED') return ['paused', 'Paused · ' + remaining];
  if (!active) return ['stopped', 'Stopped'];
  const closed = windows && !windows.some(([a,b]) => a <= time && time < b);
  const risk = left <= targetSeconds / 5;
  return [risk ? 'risk' : 'running', (risk ? 'At risk · ' : '') + remaining + (closed ? ' · Outside hours' : '')];
}

export default function SlaIndicator({ clock }: { clock: SlaClock }) {
  const active = clock?.state === 'RUNNING' && !clock.endedAt;
  const tick = useSyncExternalStore(active ? subscribe : frozen, snapshot);
  const [open, setOpen] = useState(false);
  if (!clock?.state || !Number.isFinite(clock.remainingSeconds) || !clock.targetSeconds) return <span>—</span>;
  const [tone, label] = presentSla(clock, Math.max(0, tick - anchor(clock)));
  const {icon: Icon, label: state} = SLA_STATES[tone];
  const stamp = (value: string) => new Date(value).toLocaleString(undefined, {dateStyle:'medium',timeStyle:'long'});
  const details = [
    clock.ruleName, 'Target ' + duration(clock.targetSeconds),
    clock.calendar ? 'Working hours (' + clock.calendar + ')' : '24/7',
    clock.state === 'PAUSED' ? 'Waiting for customer' : '',
    clock.dueAt && 'Due ' + stamp(clock.dueAt),
    clock.endedAt && 'Ended ' + stamp(clock.endedAt),
  ].filter(Boolean).join(' · ');
  return <div className="sla-indicator" onClick={e=>e.stopPropagation()}>
    <button type="button" className="sla-pill" data-tone={tone} title={details}
      aria-label={state + ' · ' + label + ' · ' + details} aria-expanded={open}
      onFocus={()=>setOpen(true)} onBlur={()=>setOpen(false)}
      onClick={()=>setOpen(true)}
      onKeyDown={e=>{e.stopPropagation(); if (e.key==='Escape') setOpen(false)}}>
      <Icon size={15} aria-hidden/>{label}
    </button>
    {open && <div className="sla-meta">{details}</div>}
  </div>;
}
