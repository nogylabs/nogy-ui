import { useMemo, useState } from 'react';

type Props = {
  from: string | null;
  to: string | null;
  onChange: (range: { from: string | null; to: string | null }) => void;
};

function ymd(d: Date) {
  return d.toISOString().slice(0, 10);
}

function parseYmd(s: string) {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export default function DateRangeMonthPicker({ from, to, onChange }: Props) {
  const initial = from ? parseYmd(from) : new Date();
  const [cursor, setCursor] = useState(new Date(Date.UTC(initial.getUTCFullYear(), initial.getUTCMonth(), 1)));
  const [draftFrom, setDraftFrom] = useState<string | null>(from);
  const [draftTo, setDraftTo] = useState<string | null>(to);

  const days = useMemo(() => {
    const year = cursor.getUTCFullYear();
    const month = cursor.getUTCMonth();
    const firstDow = new Date(Date.UTC(year, month, 1)).getUTCDay();
    const dim = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    const cells: Array<{ ymd: string; inMonth: boolean }> = [];
    for (let i = 0; i < firstDow; i++) {
      const d = new Date(Date.UTC(year, month, -firstDow + i + 1));
      cells.push({ ymd: ymd(d), inMonth: false });
    }
    for (let d = 1; d <= dim; d++) {
      cells.push({ ymd: ymd(new Date(Date.UTC(year, month, d))), inMonth: true });
    }
    while (cells.length % 7 !== 0) {
      const last = parseYmd(cells[cells.length - 1].ymd);
      last.setUTCDate(last.getUTCDate() + 1);
      cells.push({ ymd: ymd(last), inMonth: false });
    }
    return cells;
  }, [cursor]);

  const selectDay = (day: string) => {
    if (!draftFrom || (draftFrom && draftTo)) {
      setDraftFrom(day);
      setDraftTo(null);
      return;
    }
    if (day < draftFrom) {
      setDraftTo(draftFrom);
      setDraftFrom(day);
    } else {
      setDraftTo(day);
    }
  };

  const inRange = (day: string) => {
    if (!draftFrom) return false;
    if (!draftTo) return day === draftFrom;
    return day >= draftFrom && day <= draftTo;
  };

  return (
    <div style={wrap}>
      <div style={header}>
        <button type="button" style={navBtn} onClick={() => setCursor(new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() - 1, 1)))}>
          ‹
        </button>
        <span style={{ fontSize: 13, fontWeight: 600 }}>
          {cursor.toLocaleString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' })}
        </span>
        <button type="button" style={navBtn} onClick={() => setCursor(new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + 1, 1)))}>
          ›
        </button>
      </div>
      <div style={grid}>
        {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => (
          <div key={d} style={{ ...cell, fontWeight: 600, color: '#98A2B3' }}>
            {d}
          </div>
        ))}
        {days.map((d) => (
          <button
            key={d.ymd + String(d.inMonth)}
            type="button"
            onClick={() => selectDay(d.ymd)}
            style={{
              ...cell,
              opacity: d.inMonth ? 1 : 0.35,
              background: inRange(d.ymd) ? '#EFF8FF' : 'transparent',
              borderColor: draftFrom === d.ymd || draftTo === d.ymd ? '#1570EF' : 'transparent',
              fontWeight: draftFrom === d.ymd || draftTo === d.ymd ? 600 : 400,
            }}
          >
            {Number(d.ymd.slice(8))}
          </button>
        ))}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 8 }}>
        <button
          type="button"
          style={ghost}
          onClick={() => {
            setDraftFrom(null);
            setDraftTo(null);
            onChange({ from: null, to: null });
          }}
        >
          Clear
        </button>
        <button
          type="button"
          style={primary}
          onClick={() => onChange({ from: draftFrom, to: draftTo || draftFrom })}
          disabled={!draftFrom}
        >
          Apply
        </button>
      </div>
    </div>
  );
}

const wrap: React.CSSProperties = { border: '1px solid #EAECF0', borderRadius: 8, padding: 10, background: '#fff' };
const header: React.CSSProperties = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 };
const navBtn: React.CSSProperties = { border: '1px solid #D0D5DD', background: '#fff', borderRadius: 6, width: 28, height: 28, cursor: 'pointer' };
const grid: React.CSSProperties = { display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 2 };
const cell: React.CSSProperties = {
  border: '1px solid transparent',
  borderRadius: 6,
  height: 32,
  fontSize: 12,
  background: 'transparent',
  cursor: 'pointer',
};
const ghost: React.CSSProperties = { border: 'none', background: 'transparent', color: '#667085', cursor: 'pointer', fontSize: 12 };
const primary: React.CSSProperties = {
  border: 'none',
  background: '#111827',
  color: '#fff',
  borderRadius: 6,
  padding: '6px 12px',
  fontSize: 12,
  cursor: 'pointer',
};
