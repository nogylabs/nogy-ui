import type { SlaClock } from '../components/SlaIndicator';

export const SLA_PREVIEW_TONES = ['running', 'met', 'paused', 'stopped', 'risk', 'breached'] as const;

export type SlaPreviewTone = (typeof SLA_PREVIEW_TONES)[number];

function randomInt(min: number, max: number): number {
  return Math.floor(min + Math.random() * (max - min + 1));
}

export function sampleSlaPreviewClock(tone: SlaPreviewTone): SlaClock {
  const now = Date.now();
  const targetSeconds = 4 * 3600;
  const base: SlaClock = {
    goal: 'RESOLUTION',
    state: 'RUNNING',
    dueAt: new Date(now + 90 * 60 * 1000).toISOString(),
    endedAt: null,
    breachedAt: null,
    remainingSeconds: randomInt(20 * 60, 3 * 3600),
    serverTime: now,
    windows: null,
    targetSeconds,
    ruleName: 'Sample SLA',
    calendar: null,
  };

  switch (tone) {
    case 'running':
      return { ...base, state: 'RUNNING', remainingSeconds: randomInt(Math.floor(targetSeconds / 3), targetSeconds - 120) };
    case 'risk':
      return { ...base, state: 'RUNNING', remainingSeconds: randomInt(60, Math.floor(targetSeconds / 5)) };
    case 'paused':
      return { ...base, state: 'PAUSED', remainingSeconds: randomInt(5 * 60, 90 * 60) };
    case 'stopped':
      return { ...base, state: 'STOPPED', remainingSeconds: randomInt(5 * 60, 60 * 60) };
    case 'met':
      return {
        ...base,
        state: 'MET',
        remainingSeconds: randomInt(10 * 60, 80 * 60),
        endedAt: new Date(now).toISOString(),
      };
    case 'breached':
      return {
        ...base,
        state: 'BREACHED',
        remainingSeconds: -randomInt(60, 45 * 60),
        breachedAt: new Date(now).toISOString(),
      };
  }
}
