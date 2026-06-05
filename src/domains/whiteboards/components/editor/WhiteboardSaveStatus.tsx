import type { SaveStatus } from '../../hooks/useWhiteboardAutosave';

type Props = {
  status: SaveStatus;
  savedAt: string | null;
  error: string | null;
};

const pillStyle: React.CSSProperties = {
  fontSize: 11,
  fontWeight: 500,
  padding: '3px 8px',
  borderRadius: 999,
  border: '1px solid #EAECF0',
  background: '#F9FAFB',
  color: '#667085',
};

export default function WhiteboardSaveStatus({ status, savedAt, error }: Props) {
  let label = 'Saved';
  let color = '#667085';
  let bg = '#F9FAFB';

  if (status === 'dirty') {
    label = 'Unsaved changes';
    color = '#B54708';
    bg = '#FFFAEB';
  } else if (status === 'saving') {
    label = 'Saving…';
    color = '#175CD3';
    bg = '#EFF8FF';
  } else if (status === 'error') {
    label = 'Save error';
    color = '#B42318';
    bg = '#FEF3F2';
  } else if (status === 'saved') {
    label = 'Saved';
    color = '#027A48';
    bg = '#ECFDF3';
  }

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <span style={{ ...pillStyle, color, background: bg, borderColor: color + '33' }}>{label}</span>
      {savedAt && status === 'saved' ? (
        <span style={{ fontSize: 11, color: '#667085' }}>Saved at {savedAt}</span>
      ) : null}
      {error ? (
        <span style={{ fontSize: 11, color: '#B42318' }} role="alert">{error}</span>
      ) : null}
    </div>
  );
}
