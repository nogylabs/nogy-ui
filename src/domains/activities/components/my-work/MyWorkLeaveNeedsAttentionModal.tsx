import { useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import ActionButton from '../../../../shared/components/ActionButton';
import PriorityOptionSelector, { type PriorityOption } from '../../../../shared/components/PriorityOptionSelector';
import StatusLabel from '../../../../shared/components/StatusLabel';
import type { ActivityValidStatus } from '../../lib/myWorkDropResolver';
import type { MyWorkColumnCard } from '../../lib/myWorkColumns';
import { MY_WORK_COLUMN_LABELS, type MyWorkColumnKey } from '../../lib/myWorkColumns';
import {
  fetchWorkspacePriorityOptions,
  type MyWorkPriorityOptionRow,
} from '../../lib/myWorkPriorityOptions';

export type LeaveNeedsAttentionModalResult = {
  priorityOptionId: string | null;
  clearPriority: boolean;
  dueDateIso: string | null;
  /** Optional when current status already fits the destination column (e.g. In Progress → Active Work). */
  statusId: string | null;
};

type PriorityCatalogRow = MyWorkPriorityOptionRow;

type Props = {
  card: MyWorkColumnCard;
  targetColumn: MyWorkColumnKey;
  statusOptions: ActivityValidStatus[];
  onClose: () => void;
  onSave: (result: LeaveNeedsAttentionModalResult) => void | Promise<void>;
  saving?: boolean;
};

export default function MyWorkLeaveNeedsAttentionModal({
  card,
  targetColumn,
  statusOptions,
  onClose,
  onSave,
  saving,
}: Props) {
  const modalRef = useRef<HTMLDivElement>(null);
  const [priorityCatalog, setPriorityCatalog] = useState<PriorityCatalogRow[]>([]);
  const [priorityOptionId, setPriorityOptionId] = useState<string | null>(null);
  const [dueDate, setDueDate] = useState(() => (card.dueDateIso ? card.dueDateIso.slice(0, 10) : ''));
  const [statusId, setStatusId] = useState(() => statusOptions[0]?.id ?? '');

  const priorityOptions: PriorityOption[] = useMemo(
    () => priorityCatalog.map((p) => ({ id: p.id, label: p.name, color: p.color })),
    [priorityCatalog],
  );

  useEffect(() => {
    if (statusOptions.length === 0) {
      setStatusId('');
      return;
    }
    if (!statusOptions.some((s) => s.id === statusId)) {
      setStatusId(statusOptions[0].id);
    }
  }, [statusOptions, statusId]);

  useEffect(() => {
    let cancelled = false;
    void fetchWorkspacePriorityOptions(card.workspaceId)
      .then((options) => {
        if (cancelled || !options.length) return;
        setPriorityCatalog(options);
        const byKey = card.priorityKey
          ? options.find((p) => (p.key || '').toUpperCase() === card.priorityKey!.toUpperCase())
          : null;
        setPriorityOptionId(byKey?.id ?? null);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [card.workspaceId, card.priorityKey]);

  useEffect(() => {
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

  // Status required only when valid transitions exist; otherwise keep current (already fits column).
  const canSave = statusOptions.length === 0 || Boolean(statusId);

  return (
    <div style={overlayStyle} data-testid="my-work-leave-needs-attention-modal">
      <div style={modalStyle} ref={modalRef}>
        <div style={headerStyle}>
          <div>
            <div style={{ fontSize: 16, fontWeight: 900, color: '#111827' }}>Leave Needs Attention</div>
            <div style={{ fontSize: 12, color: '#667085', marginTop: 2 }}>
              Adjust due date and priority for <strong>{card.activityKey}</strong>, then move to{' '}
              {MY_WORK_COLUMN_LABELS[targetColumn]}
            </div>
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
              allowClear
              onChange={(id) => setPriorityOptionId(id)}
              placeholder="Select priority"
            />
            <div style={{ fontSize: 11, color: '#667085', marginTop: 6 }}>
              Clear priority if urgency was keeping this card in Needs Attention.
            </div>
          </section>

          <section>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <div style={labelStyle}>Due date</div>
              <button
                type="button"
                onClick={() => setDueDate('')}
                style={{ border: 'none', background: 'transparent', color: '#667085', fontSize: 12, cursor: 'pointer' }}
              >
                Clear due date
              </button>
            </div>
            <input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} style={inputStyle} />
          </section>

          <section>
            <div style={labelStyle}>Destination status</div>
            {statusOptions.length === 0 ? (
              <div style={{ fontSize: 13, color: '#667085' }}>
                Keep current status (<strong>{card.statusName}</strong>) — already valid for this column. Update due date
                / priority above, then Save.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 220, overflowY: 'auto' }}>
                {statusOptions.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    disabled={saving}
                    onClick={() => setStatusId(s.id)}
                    style={{
                      ...listBtnStyle,
                      borderColor: statusId === s.id ? '#344054' : '#EAECF0',
                      background: statusId === s.id ? '#F9FAFB' : '#fff',
                    }}
                  >
                    <StatusLabel statusName={s.name} statusCategory={s.category} />
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, padding: 12, borderTop: '1px solid #EAECF0' }}>
          <ActionButton text="Cancel" color="gray" enabled={!saving} onClick={onClose} />
          <ActionButton
            text={saving ? 'Saving…' : 'Save & move'}
            color="black"
            enabled={!saving && canSave}
            onClick={() =>
              void onSave({
                priorityOptionId,
                clearPriority: priorityOptionId === null,
                dueDateIso: dueDate ? new Date(`${dueDate}T12:00:00.000Z`).toISOString() : null,
                statusId: statusOptions.length === 0 ? null : statusId || null,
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

const listBtnStyle: React.CSSProperties = {
  width: '100%',
  textAlign: 'left',
  padding: 10,
  borderRadius: 8,
  border: '1px solid #EAECF0',
  cursor: 'pointer',
};
