type Props = {
  loggedLabel: string;
  loggedDetail: string;
  expectedLabel: string;
  expectedDetail: string;
  balanceLabel: string;
  balanceDetail: string;
  balancePositive: boolean;
};

function SummaryCard({
  label,
  value,
  detail,
  accent,
}: {
  label: string;
  value: string;
  detail: string;
  accent?: boolean;
}) {
  return (
    <div
      style={{
        border: '1px solid #EAECF0',
        borderRadius: 10,
        background: '#fff',
        padding: '12px 16px',
        boxShadow: '0 1px 0 rgba(0,0,0,0.02)',
      }}
    >
      <p style={{ margin: 0, fontSize: 10, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em', color: '#667085' }}>
        {label}
      </p>
      <div style={{ marginTop: 6, display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 8 }}>
        <p style={{ margin: 0, fontSize: 20, fontWeight: 600, color: accent ? '#067647' : '#111827' }}>{value}</p>
        <p style={{ margin: 0, fontSize: 11, color: '#667085', paddingBottom: 2 }}>{detail}</p>
      </div>
    </div>
  );
}

export default function MyTimeSummaryCards({
  loggedLabel,
  loggedDetail,
  expectedLabel,
  expectedDetail,
  balanceLabel,
  balanceDetail,
  balancePositive,
}: Props) {
  return (
    <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))' }}>
      <SummaryCard label="Logged" value={loggedLabel} detail={loggedDetail} />
      <SummaryCard label="Expected" value={expectedLabel} detail={expectedDetail} />
      <SummaryCard label="Balance" value={balanceLabel} detail={balanceDetail} accent={balancePositive} />
    </div>
  );
}