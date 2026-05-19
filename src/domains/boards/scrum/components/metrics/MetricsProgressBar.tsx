type Props = {
  value: number;
  height?: number;
};

export default function MetricsProgressBar({ value, height = 8 }: Props) {
  return (
    <div style={{ height, background: '#EAECF0', borderRadius: 4, overflow: 'hidden' }}>
      <div style={{ height: '100%', width: `${Math.min(100, value)}%`, background: '#3B82F6' }} />
    </div>
  );
}
