import { useEffect, useMemo, useState, type CSSProperties, type FormEvent } from 'react';
import ActionButton from '../../../../../shared/components/ActionButton';

export type StartSprintFormData = {
  name: string;
  durationWeeks: number;
  goal: string;
  startDate: string;
  endDate: string;
};

type StartSprintModalProps = {
  mode?: 'new' | 'start';
  defaultName?: string;
  defaultGoal?: string;
  onClose: () => void;
  onStart: (data: StartSprintFormData) => void;
};

type DurationPreset = '1' | '2' | '3' | '4' | 'custom';

const labelStyle: CSSProperties = { display: 'block', marginBottom: 6, fontSize: 14, fontWeight: 500, color: '#344054' };
const inputStyle: CSSProperties = {
  width: '100%',
  marginBottom: 14,
  padding: '8px 12px',
  border: '1px solid #D0D5DD',
  borderRadius: 8,
  fontSize: 14,
  boxSizing: 'border-box',
};

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function addWeeks(isoDate: string, weeks: number): string {
  const d = new Date(isoDate + 'T12:00:00');
  d.setDate(d.getDate() + weeks * 7);
  return d.toISOString().slice(0, 10);
}

export default function StartSprintModal({
  mode = 'start',
  defaultName = 'Sprint',
  defaultGoal = '',
  onClose,
  onStart,
}: StartSprintModalProps) {
  const isNew = mode === 'new';
  const [name, setName] = useState(defaultName);
  const [goal, setGoal] = useState(defaultGoal);
  const [durationPreset, setDurationPreset] = useState<DurationPreset>('2');
  const [customWeeks, setCustomWeeks] = useState(2);
  const [startDate, setStartDate] = useState(todayIso);
  const [endDate, setEndDate] = useState(() => addWeeks(todayIso(), 2));

  const durationWeeks = useMemo(() => {
    if (durationPreset === 'custom') return Math.max(1, Math.min(12, customWeeks));
    return Number(durationPreset);
  }, [durationPreset, customWeeks]);

  useEffect(() => {
    setEndDate(addWeeks(startDate, durationWeeks));
  }, [startDate, durationWeeks]);

  useEffect(() => {
    setName(defaultName);
    setGoal(defaultGoal);
  }, [defaultName, defaultGoal]);

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!name.trim()) return;
    if (!isNew && !goal.trim()) return;
    onStart({
      name: name.trim(),
      durationWeeks,
      goal: goal.trim(),
      startDate,
      endDate,
    });
  };

  return (
    <div
      role="presentation"
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0,0,0,0.5)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 2000,
      }}
      onClick={onClose}
    >
      <form
        id="start-sprint-form"
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        style={{ background: 'var(--ng-surface-panel, #fff)', borderRadius: 10, padding: 24, width: 'min(480px, 92vw)' }}
      >
        <h2 style={{ margin: '0 0 8px', fontSize: 20, fontWeight: 600 }}>{isNew ? 'New Sprint' : 'Start Sprint'}</h2>
        <p style={{ margin: '0 0 20px', fontSize: 14, color: '#667085' }}>
          {isNew
            ? 'Create a planned sprint with name, duration, and dates.'
            : 'Configure sprint dates and goal, then start the planned sprint.'}
        </p>

        <label style={labelStyle} htmlFor="sprint-name">
          Sprint name
        </label>
        <input id="sprint-name" value={name} onChange={(e) => setName(e.target.value)} style={inputStyle} required />

        <label style={labelStyle} htmlFor="sprint-duration">
          Duration
        </label>
        <select
          id="sprint-duration"
          value={durationPreset}
          onChange={(e) => setDurationPreset(e.target.value as DurationPreset)}
          style={inputStyle}
        >
          <option value="1">1 week</option>
          <option value="2">2 weeks</option>
          <option value="3">3 weeks</option>
          <option value="4">4 weeks</option>
          <option value="custom">Custom</option>
        </select>

        {durationPreset === 'custom' && (
          <>
            <label style={labelStyle} htmlFor="custom-weeks">
              Custom duration (weeks)
            </label>
            <input
              id="custom-weeks"
              type="number"
              min={1}
              max={12}
              value={customWeeks}
              onChange={(e) => setCustomWeeks(Number(e.target.value) || 1)}
              style={inputStyle}
            />
          </>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
          <div>
            <label style={labelStyle} htmlFor="start-date">
              Start date
            </label>
            <input
              id="start-date"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              style={{ ...inputStyle, marginBottom: 0 }}
              required
            />
          </div>
          <div>
            <label style={labelStyle} htmlFor="end-date">
              End date
            </label>
            <input
              id="end-date"
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              style={{ ...inputStyle, marginBottom: 0 }}
              required
            />
          </div>
        </div>

        <label style={{ ...labelStyle, marginTop: 14 }} htmlFor="sprint-goal">
          Sprint goal
          {isNew ? null : <span style={{ color: '#B42318' }}> (required)</span>}
        </label>
        <textarea
          id="sprint-goal"
          value={goal}
          onChange={(e) => setGoal(e.target.value)}
          rows={3}
          style={{ ...inputStyle, resize: 'vertical' }}
          placeholder={isNew ? 'Optional sprint goal' : 'Required to start this sprint'}
          required={!isNew}
        />

        <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end', marginTop: 20 }}>
          <ActionButton text="Cancel" color="gray" onClick={onClose} />
          <ActionButton
            text={isNew ? 'Create Sprint' : 'Start Sprint'}
            color="black"
            type="submit"
            form="start-sprint-form"
            enabled={Boolean(name.trim() && (isNew || goal.trim()))}
          />
        </div>
      </form>
    </div>
  );
}
