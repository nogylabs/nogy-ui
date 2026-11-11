import { useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import ActionButton from '../../../../shared/components/ActionButton';
import StatusSelector from '../../../../shared/components/StatusSelector';
import UserSelector from '../../../../shared/components/UserSelector';
import { fetchActivityPickerUsers } from '../../../../shared/lib/activityUserOptions';
import type { ActivityValidStatus } from '../../lib/myWorkDropResolver';
import type { MyWorkColumnCard } from '../../lib/myWorkColumns';

export type WaitingModalResult = {
  statusId?: string | null;
  assigneeId?: string | null;
  reporterId?: string | null;
};

type Props = {
  card: MyWorkColumnCard;
  optionalStatus: boolean;
  statusOptions: ActivityValidStatus[];
  onClose: () => void;
  onSave: (result: WaitingModalResult) => void | Promise<void>;
  saving?: boolean;
};

function pickDefaultWaitingStatusId(options: ActivityValidStatus[]): string {
  const byKey = options.find((s) => s.key.toUpperCase() === 'WAITING');
  if (byKey) return byKey.id;
  const byCat = options.find((s) => s.category.toUpperCase() === 'WAITING');
  if (byCat) return byCat.id;
  return options[0]?.id ?? '';
}

function toSelectorStatuses(list: ActivityValidStatus[]) {
  return list.map((s) => ({ id: s.id, name: s.name, category: s.category, color: s.color }));
}

export default function MyWorkMoveToWaitingModal({
  card,
  optionalStatus,
  statusOptions,
  onClose,
  onSave,
  saving,
}: Props) {
  const modalRef = useRef<HTMLDivElement>(null);
  const selectorStatuses = useMemo(() => toSelectorStatuses(statusOptions), [statusOptions]);
  const initialStatusId = useMemo(() => {
    const fromCard = statusOptions.find((s) => s.key === card.statusKey)?.id;
    return fromCard ?? pickDefaultWaitingStatusId(statusOptions);
  }, [statusOptions, card.statusKey]);

  const [statusId, setStatusId] = useState<string>(initialStatusId);
  const [assigneeId, setAssigneeId] = useState<string | null>(card.assignee?.id ?? null);
  const [reporterId, setReporterId] = useState<string | null>(card.reporterId);
  const [users, setUsers] = useState<Array<{ id: string; email: string; fullName?: string }>>([]);

  useEffect(() => {
    setStatusId(initialStatusId);
  }, [initialStatusId]);

  useEffect(() => {
    let cancelled = false;
    const base = (window as any)._env_?.REACT_APP_API_BASE_URL as string;
    void fetchActivityPickerUsers(base, card.workspaceId).then((rows) => {
      if (!cancelled) setUsers(rows);
    });
    return () => {
      cancelled = true;
    };
  }, [card.workspaceId]);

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
            <div style={{ fontSize: 16, fontWeight: 900, color: '#111827' }}>Move to Waiting</div>
            <div style={{ fontSize: 12, color: '#667085', marginTop: 2 }}>
              {optionalStatus ? 'Status change is optional when already delegated.' : 'Pick how this item should wait.'}
            </div>
          </div>
          <button type="button" style={iconCloseStyle} onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div style={{ padding: 12, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <section>
            <div style={labelStyle}>Target status {optionalStatus ? '(optional)' : ''}</div>
            {statusOptions.length === 0 ? (
              <div style={{ fontSize: 12, color: '#667085' }}>No mapped waiting statuses — save without status change.</div>
            ) : (
              <StatusSelector
                currentStatusId={statusId || selectorStatuses[0]?.id}
                allStatuses={selectorStatuses}
                validNextStatuses={selectorStatuses}
                onChange={(next) => setStatusId(next)}
              />
            )}
          </section>

          <section>
            <div style={labelStyle}>Assignee</div>
            <UserSelector
              users={users}
              value={assigneeId}
              onChange={(id) => setAssigneeId(typeof id === 'string' ? id : null)}
              placeholder="Select assignee"
            />
          </section>

          <section>
            <div style={labelStyle}>Reporter</div>
            <UserSelector
              users={users}
              value={reporterId}
              onChange={(id) => setReporterId(typeof id === 'string' ? id : null)}
              placeholder="Select reporter"
            />
          </section>
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, padding: 12, borderTop: '1px solid #EAECF0' }}>
          <ActionButton text="Cancel" color="gray" enabled={!saving} onClick={onClose} />
          <ActionButton
            text={saving ? 'Saving…' : 'Save'}
            color="black"
            enabled={!saving}
            onClick={() => void onSave({ statusId: optionalStatus ? statusId : statusId, assigneeId, reporterId })}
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
