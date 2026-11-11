import { useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import ActionButton from '../../../../shared/components/ActionButton';
import PriorityOptionSelector, { type PriorityOption } from '../../../../shared/components/PriorityOptionSelector';
import StatusSelector from '../../../../shared/components/StatusSelector';
import type { ActivityValidStatus } from '../../lib/myWorkDropResolver';
import type { MyWorkColumnCard } from '../../lib/myWorkColumns';

export type NeedsAttentionModalResult = {
  statusId?: string | null;
  priorityKey?: string | null;
  dueDateIso?: string | null;
  markBlocked?: boolean;
};

type PriorityCatalogRow = { id: string; key?: string; name: string; color?: string | null };

type Props = {
  card: MyWorkColumnCard;
  statusOptions: ActivityValidStatus[];
  onClose: () => void;
  onSave: (result: NeedsAttentionModalResult) => void | Promise<void>;
  saving?: boolean;
};

function toSelectorStatuses(list: ActivityValidStatus[]) {
  return list.map((s) => ({ id: s.id, name: s.name, category: s.category, color: s.color }));
}

function priorityKeyFromSelection(optionId: string | null, catalog: PriorityCatalogRow[]): string | null {
  if (!optionId) return null;
  const row = catalog.find((p) => p.id === optionId);
  if (!row) return null;
  if (row.key) return row.key;
  return row.name.trim().toUpperCase().replace(/\s+/g, '_');
}

export default function MyWorkNeedsAttentionModal({ card, statusOptions, onClose, onSave, saving }: Props) {
  const modalRef = useRef<HTMLDivElement>(null);
  const [priorityCatalog, setPriorityCatalog] = useState<PriorityCatalogRow[]>([]);
  const [priorityOptionId, setPriorityOptionId] = useState<string | null>(null);
  const [dueDate, setDueDate] = useState(() => (card.dueDateIso ? card.dueDateIso.slice(0, 10) : ''));
  const [markBlocked, setMarkBlocked] = useState(card.statusCategory === 'BLOCKED');

  const priorityOptions: PriorityOption[] = useMemo(
    () => priorityCatalog.map((p) => ({ id: p.id, label: p.name, color: p.color })),
    [priorityCatalog],
  );

  const blockedStatuses = useMemo(
    () => statusOptions.filter((s) => s.category === 'BLOCKED'),
    [statusOptions],
  );
  const blockedSelector = useMemo(() => toSelectorStatuses(blockedStatuses), [blockedStatuses]);

  const [statusId, setStatusId] = useState<string>(() => {
    const match = blockedStatuses.find((s) => s.key === card.statusKey);
    return match?.id ?? blockedStatuses[0]?.id ?? '';
  });

  useEffect(() => {
    let cancelled = false;
    const base = (window as any)._env_?.REACT_APP_API_BASE_URL as string;
    void fetch(`${base}/api/search/options`, { credentials: 'include' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { priorities?: PriorityCatalogRow[] } | null) => {
        if (cancelled || !data?.priorities?.length) return;
        setPriorityCatalog(data.priorities);
        const byKey = card.priorityKey
          ? data.priorities.find((p) => (p.key || '').toUpperCase() === card.priorityKey!.toUpperCase())
          : null;
        setPriorityOptionId(byKey?.id ?? null);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [card.priorityKey]);

  useEffect(() => {
    // Defer outside-click so the drop gesture that opened the modal does not close it (NG-757-P10).
    let remove: (() => void) | undefined;
    const timer = window.setTimeout(() => {
      const onDown = (e: MouseEvent) => {
        if (!modalRef.current?.contains(e.target as Node)) onClose();
      };
      document.addEventListener('mousedown', onDown);
      remove = () => document.removeEventListener('mousedown', onDown);
    }, 150);
    return () => {
      window.clearTimeout(timer);
      remove?.();
    };
  }, [onClose]);

  return (
    <div style={overlayStyle}>
      <div style={modalStyle} ref={modalRef}>
        <div style={headerStyle}>
          <div>
            <div style={{ fontSize: 16, fontWeight: 900, color: '#111827' }}>Needs attention</div>
            <div style={{ fontSize: 12, color: '#667085', marginTop: 2 }}>Set priority, due date, or blocked status for {card.activityKey}</div>
          </div>
          <button type="button" style={iconCloseStyle} onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <section>
            <div style={labelStyle}>Priority</div>
            <PriorityOptionSelector
              value={priorityOptionId}
              options={priorityOptions}
              onChange={(id) => setPriorityOptionId(id)}
              placeholder="Select priority"
            />
          </section>

          <section>
            <div style={labelStyle}>Due date</div>
            <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} style={inputStyle} />
          </section>

          <section>
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#111827', cursor: 'pointer' }}>
              <input type="checkbox" checked={markBlocked} onChange={(e) => setMarkBlocked(e.target.checked)} />
              Mark as blocked
            </label>
            {markBlocked && blockedSelector.length > 0 ? (
              <div style={{ marginTop: 10 }}>
                <StatusSelector
                  currentStatusId={statusId || blockedSelector[0].id}
                  allStatuses={blockedSelector}
                  validNextStatuses={blockedSelector}
                  onChange={(next) => setStatusId(next)}
                />
              </div>
            ) : null}
          </section>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, padding: 12, borderTop: '1px solid #EAECF0' }}>
          <ActionButton text="Cancel" color="gray" enabled={!saving} onClick={onClose} />
          <ActionButton
            text={saving ? 'Saving…' : 'Save'}
            color="black"
            enabled={!saving}
            onClick={() =>
              void onSave({
                statusId: markBlocked ? statusId || null : null,
                priorityKey: priorityKeyFromSelection(priorityOptionId, priorityCatalog),
                dueDateIso: dueDate ? new Date(dueDate).toISOString() : null,
                markBlocked,
              })
            }
          />
        </div>
      </div>
    </div>
  );
}

const overlayStyle: React.CSSProperties = {
  position: 'fixed',
  inset: 0,
  background: 'rgba(17, 24, 39, 0.45)',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: 18,
  zIndex: 1100,
};

const modalStyle: React.CSSProperties = {
  width: 'min(520px, 100%)',
  background: 'var(--ng-surface-panel, #fff)',
  borderRadius: 12,
  border: '1px solid #EAECF0',
  boxShadow: '0 10px 40px rgba(0,0,0,0.2)',
  overflow: 'hidden',
};

const headerStyle: React.CSSProperties = {
  padding: 14,
  borderBottom: '1px solid #EAECF0',
  display: 'flex',
  alignItems: 'flex-start',
  justifyContent: 'space-between',
  gap: 12,
};

const iconCloseStyle: React.CSSProperties = {
  width: 34,
  height: 34,
  borderRadius: 10,
  border: '1px solid #EAECF0',
  background: 'var(--ng-surface-panel, #fff)',
  cursor: 'pointer',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
};

const labelStyle: React.CSSProperties = {
  fontSize: 13,
  fontWeight: 800,
  color: '#111827',
  marginBottom: 8,
};

const inputStyle: React.CSSProperties = {
  width: '100%',
  border: '1px solid #D0D5DD',
  borderRadius: 10,
  padding: '10px 12px',
  fontSize: 13,
};
