import { useEffect, useState, type CSSProperties } from 'react';
import useMediaQuery from '../../../../shared/hooks/useMediaQuery';
import { MOBILE_SHELL_MEDIA_QUERY } from '../../../../shared/lib/viewportBreakpoints';
import { getApiBase, type ChallengeLiveDto } from '../../api/challenges.api';
import ChallengeStepImage, { authBearerHeaders } from '../ChallengeStepImage';
import { MISSION_STEPS } from '../../lib/challenge-step-copy';
import { CHALLENGE_PHASE_INDEX, CHALLENGE_SCORE_EVENTS, CHALLENGE_SCORE_FORMULA } from '../../lib/challenge-scoring-copy';

type StepImage = { stepKey: string; hasFile: boolean };

type Props = {
  challengeId: string;
  currentPhase: string | null;
  live: ChallengeLiveDto | null;
  stepImages: StepImage[];
};

export default function ChallengeScoringGuide({ challengeId, currentPhase, live, stepImages }: Props) {
  const mobile = useMediaQuery(MOBILE_SHELL_MEDIA_QUERY);
  const [selected, setSelected] = useState(() => CHALLENGE_PHASE_INDEX[currentPhase ?? ''] ?? 0);
  const [replaced, setReplaced] = useState<Record<string, number>>({});
  const [previews, setPreviews] = useState<Record<string, string>>({});
  const [uploadError, setUploadError] = useState('');

  useEffect(() => {
    const next = CHALLENGE_PHASE_INDEX[currentPhase ?? ''];
    if (next != null) setSelected(next);
  }, [currentPhase]);

  const mission = MISSION_STEPS[selected] ?? MISSION_STEPS[0];
  const events = CHALLENGE_SCORE_EVENTS.filter((event) => event.stepKey === mission.key);
  const stored = stepImages.find((step) => step.stepKey === mission.key);
  const hasFile = Boolean(stored?.hasFile) || replaced[mission.key] != null;

  const onReplace = async (file: File | undefined) => {
    if (!file) return;
    const stepKey = mission.key;
    const localUrl = URL.createObjectURL(file);
    setPreviews((current) => {
      const previous = current[stepKey];
      if (previous) URL.revokeObjectURL(previous);
      return { ...current, [stepKey]: localUrl };
    });
    setUploadError('');
    const body = new FormData();
    body.append('file', file);
    const res = await fetch(`${getApiBase()}/api/admin/challenges/${challengeId}/steps/${stepKey}/image`, {
      method: 'POST',
      headers: authBearerHeaders(),
      credentials: 'include',
      body,
    });
    if (!res.ok) {
      setPreviews((current) => {
        if (current[stepKey] === localUrl) {
          URL.revokeObjectURL(localUrl);
          const next = { ...current };
          delete next[stepKey];
          return next;
        }
        return current;
      });
      setUploadError('Could not replace the image');
      return;
    }
    setReplaced((current) => ({ ...current, [stepKey]: Date.now() }));
  };

  return (
    <div style={{ ...gridStyle, gridTemplateColumns: mobile ? '1fr' : 'minmax(0, 1fr) 320px' }}>
      <div style={{ minWidth: 0 }}>
        <div style={kickerStyle}>Missions</div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {MISSION_STEPS.map((step, index) => {
            const active = index === selected;
            return (
              <button
                key={step.key}
                type="button"
                onClick={() => setSelected(index)}
                style={{
                  ...missionButtonStyle,
                  borderColor: active ? '#111827' : '#EAECF0',
                  background: active ? '#F9FAFB' : '#FFFFFF',
                }}
              >
                <span style={{ fontSize: 12, fontWeight: 700, color: '#667085' }}>Mission {index + 1}</span>
                <span style={{ fontSize: 14, fontWeight: 700, color: '#101828' }}>{step.title}</span>
                <span style={{ fontSize: 13, color: '#667085' }}>{step.description}</span>
              </button>
            );
          })}
        </div>

        <div style={{ marginTop: 16 }}>
          <div style={kickerStyle}>Events in this mission</div>
          {events.map((event) => (
            <div key={event.label} style={eventRowStyle}>
              <span>{event.label}</span>
              <span style={{ fontWeight: 700 }}>{event.basePoints} base</span>
            </div>
          ))}
        </div>

        <div style={formulaStyle}>
          <div style={kickerStyle}>How points are calculated</div>
          <div>{CHALLENGE_SCORE_FORMULA.points}</div>
          <div>{CHALLENGE_SCORE_FORMULA.multiplier}</div>
          <div style={{ color: '#667085' }}>{CHALLENGE_SCORE_FORMULA.once}</div>
          <div style={{ color: '#667085' }}>This step lasts {mission.durationSeconds} seconds. Finishing early raises the multiplier, up to 2.</div>
        </div>

        {live ? (
          <div style={{ marginTop: 16 }}>
            <div style={kickerStyle}>Scored so far · {live.participantCount} in the challenge</div>
            {live.recentScoreEvents.length === 0 ? (
              <div style={{ fontSize: 13, color: '#667085' }}>No scored events yet.</div>
            ) : (
              live.recentScoreEvents.slice(0, 8).map((event) => (
                <div key={event.id} style={eventRowStyle}>
                  <span>{event.name} · {event.action}</span>
                  <span style={{ fontWeight: 700, color: '#027A48' }}>+{event.points}</span>
                </div>
              ))
            )}
          </div>
        ) : null}
      </div>

      <div style={imageColumnStyle}>
        <ChallengeStepImage
          challengeId={challengeId}
          stepKey={mission.key}
          hasFile={hasFile}
          fallbackSrc={mission.imageUrl}
          previewSrc={previews[mission.key] ?? null}
          refreshKey={replaced[mission.key] ?? 0}
          style={imageStyle}
        />
        <label style={replaceLabelStyle}>
          Replace image
          <input
            type="file"
            accept="image/gif,image/png,image/jpeg,image/webp"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              void onReplace(file);
            }}
          />
        </label>
        <div style={recommendStyle}>Recommended 1:1, 1470 × 1470.</div>
        {uploadError ? <div style={{ fontSize: 12, color: '#B42318' }}>{uploadError}</div> : null}
        <div style={{ fontSize: 13, fontWeight: 600, color: '#101828' }}>{mission.title}</div>
        <div style={{ fontSize: 12, color: '#667085' }}>{mission.caption}</div>
      </div>
    </div>
  );
}

const gridStyle: CSSProperties = { display: 'grid', gap: 20, alignItems: 'start' };
const kickerStyle: CSSProperties = { fontSize: 11, fontWeight: 700, letterSpacing: '0.04em', color: '#667085', marginBottom: 8 };
const missionButtonStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'flex-start',
  gap: 2,
  width: '100%',
  textAlign: 'left',
  padding: '10px 12px',
  borderRadius: 10,
  border: '1px solid #EAECF0',
  cursor: 'pointer',
};
const eventRowStyle: CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  gap: 12,
  padding: '8px 0',
  borderBottom: '1px solid #EAECF0',
  fontSize: 13,
  color: '#101828',
};
const formulaStyle: CSSProperties = {
  marginTop: 16,
  padding: 12,
  borderRadius: 10,
  background: '#F9FAFB',
  border: '1px solid #EAECF0',
  display: 'flex',
  flexDirection: 'column',
  gap: 6,
  fontSize: 13,
  color: '#101828',
};
const imageColumnStyle: CSSProperties = { display: 'flex', flexDirection: 'column', gap: 8, minWidth: 0 };
const imageStyle: CSSProperties = {
  width: '100%',
  aspectRatio: '1 / 1',
  objectFit: 'cover',
  borderRadius: 12,
  background: '#F2F4F7',
};
const recommendStyle: CSSProperties = { fontSize: 12, color: '#667085' };
const replaceLabelStyle: CSSProperties = {
  alignSelf: 'flex-start',
  fontSize: 12,
  fontWeight: 600,
  color: '#175CD3',
  cursor: 'pointer',
};
