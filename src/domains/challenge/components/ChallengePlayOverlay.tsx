import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import ChallengeAttendeeHud from './attendee/ChallengeAttendeeHud';
import ChallengeAttendeeWaitingHud from './attendee/ChallengeAttendeeWaitingHud';
import ChallengeScoreToastStack from './attendee/ChallengeScoreToastStack';
import { authHeaders, fetchParticipantLive, getApiBase } from '../api/challenges.api';
import { useWorkspaceNavigationTelemetry } from '../hooks/useWorkspaceNavigationTelemetry';
import { useWorkspaceRouteIds } from '../../../shared/routing/workspace-route';

const CHALLENGE_SESSION_KEY = 'nogy_active_challenge_id';

export function setActiveChallengeSession(challengeId: string | null) {
  if (challengeId) sessionStorage.setItem(CHALLENGE_SESSION_KEY, challengeId);
  else sessionStorage.removeItem(CHALLENGE_SESSION_KEY);
}

export function getActiveChallengeSession(): string | null {
  return sessionStorage.getItem(CHALLENGE_SESSION_KEY);
}

export default function ChallengePlayOverlay() {
  const { workspaceId } = useWorkspaceRouteIds();
  const challengeId = getActiveChallengeSession();
  const [myState, setMyState] = useState<{
    score: number;
    currentPhase: string;
    currentPhaseEndsAt: string | null;
    missionIndex: number;
    recentScoreEvents: { id: string; label: string; finalPoints: number }[];
  } | null>(null);
  const [challengeName, setChallengeName] = useState('');
  const [participantCount, setParticipantCount] = useState(0);
  const [challengeWorkspaceId, setChallengeWorkspaceId] = useState<string | null>(null);
  const seenIds = useRef<Set<string>>(new Set());
  const [toasts, setToasts] = useState<{ id: string; label: string; points: number }[]>([]);

  const inQueue =
    !!challengeId && !!myState && myState.currentPhase === 'QUEUE';

  const running =
    !!challengeId &&
    !!myState &&
    myState.currentPhase !== 'QUEUE' &&
    myState.currentPhase !== 'RESULTS';

  useWorkspaceNavigationTelemetry(running, challengeWorkspaceId);

  useEffect(() => {
    if (!challengeId) return;
    const poll = async () => {
      try {
        const live = await fetchParticipantLive(challengeId);
        if (live.challenge.status === 'FINISHED' || live.challenge.status === 'CANCELLED') {
          setActiveChallengeSession(null);
          setMyState(null);
          return;
        }
        setChallengeName(live.challenge.name);
        setChallengeWorkspaceId(live.challenge.workspaceId);
        setParticipantCount(live.participantCount);
        const res = await fetch(`${getApiBase()}/api/challenges/${challengeId}/my-state`, {
          headers: authHeaders(),
          credentials: 'include',
        });
        if (!res.ok) return;
        const state = await res.json();
        setMyState(state);
        if (state.currentPhase === 'QUEUE') {
          setToasts([]);
          return;
        }
        for (const ev of state.recentScoreEvents ?? []) {
          if (seenIds.current.has(ev.id)) continue;
          seenIds.current.add(ev.id);
          setToasts((prev) => [...prev, { id: ev.id, label: ev.label, points: ev.finalPoints }].slice(-3));
          window.setTimeout(() => {
            setToasts((prev) => prev.filter((t) => t.id !== ev.id));
          }, 2000);
        }
      } catch {
        /* ignore */
      }
    };
    poll();
    const id = window.setInterval(poll, 3000);
    return () => window.clearInterval(id);
  }, [challengeId, workspaceId]);

  if (!challengeId || !myState) return null;

  if (inQueue) {
    return (
      <ChallengeAttendeeWaitingHud challengeName={challengeName || 'Challenge'} participantCount={participantCount} />
    );
  }

  if (!running) return null;

  return (
    <>
      <ChallengeAttendeeHud
        missionIndex={myState.missionIndex}
        endsAt={myState.currentPhaseEndsAt}
        score={myState.score}
        challengeName={challengeName}
      />
      <ChallengeScoreToastStack toasts={toasts} />
    </>
  );
}
