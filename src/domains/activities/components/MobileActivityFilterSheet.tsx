import { useEffect, useRef, useState, type CSSProperties } from 'react';
import ActionButton from '../../../shared/components/ActionButton';
import ResponsiveSheet from '../../../shared/components/ResponsiveSheet';
import type { UserSelectorOption } from '../../../shared/components/UserSelector';
import type { WorkspaceSelectorOption } from '../../../shared/components/WorkspaceSelector';
import type { StatusTagOption } from '../../../shared/components/StatusTagSelector';
import type { ActivityTypeTagOption } from '../../../shared/components/ActivityTypeTagSelector';
import ActivityFiltersBar, { type ActivityFiltersBarMode } from './ActivityFiltersBar';
import type { SearchUrlState } from './search/searchUrlState';

type FilterDraft = Pick<
  SearchUrlState,
  'q' | 'workspaceIds' | 'assigneeIds' | 'reporterIds' | 'typeKeys' | 'statusKeys' | 'statusCategories'
>;

type MobileActivityFilterSheetProps = {
  open: boolean;
  mode: ActivityFiltersBarMode;
  workspaceId?: string;
  values: FilterDraft;
  onClose: () => void;
  onApply: (values: FilterDraft) => void;
  workspaces: WorkspaceSelectorOption[];
  users: UserSelectorOption[];
  types: ActivityTypeTagOption[];
  statuses: StatusTagOption[];
  optionsLoading: boolean;
  parseCsv: (raw: string | null) => string[];
  csv: (values: string[]) => string;
  showMyselfFilterOption?: boolean;
};

const EMPTY_DRAFT: FilterDraft = {
  q: '',
  workspaceIds: '',
  assigneeIds: '',
  reporterIds: '',
  typeKeys: '',
  statusKeys: '',
  statusCategories: '',
};

function activeFilterCount(draft: FilterDraft): number {
  return Object.values(draft).filter(Boolean).length;
}

export default function MobileActivityFilterSheet({
  open,
  mode,
  workspaceId,
  values,
  onClose,
  onApply,
  workspaces,
  users,
  types,
  statuses,
  optionsLoading,
  parseCsv,
  csv,
  showMyselfFilterOption = false,
}: MobileActivityFilterSheetProps) {
  const [draft, setDraft] = useState<FilterDraft>(values);
  const valuesRef = useRef(values);
  valuesRef.current = values;

  useEffect(() => {
    if (open) setDraft(valuesRef.current);
  }, [open]);

  const updateDraft = (updates: Partial<Record<keyof SearchUrlState, string | null>>) => {
    setDraft((current) => {
      const next = { ...current };
      for (const [key, value] of Object.entries(updates) as Array<[keyof SearchUrlState, string | null]>) {
        if (!(key in next)) continue;
        next[key as keyof FilterDraft] = value ?? '';
      }
      return next;
    });
  };

  const count = activeFilterCount(draft);

  return (
    <ResponsiveSheet
      open={open}
      onClose={onClose}
      title="Filter Activities"
      placement="bottom"
      footer={
        <div style={actionsStyle}>
          <ActionButton
            text="Clear"
            color="gray"
            size="md"
            onClick={() => setDraft(EMPTY_DRAFT)}
            style={{ flex: 1 }}
          />
          <ActionButton
            text={count > 0 ? `Apply (${count})` : 'Apply'}
            color="black"
            size="md"
            onClick={() => {
              onApply(draft);
              onClose();
            }}
            style={{ flex: 1 }}
          />
        </div>
      }
    >
      <ActivityFiltersBar
        mode={mode}
        presentation="sheet"
        workspaceId={workspaceId}
        q={draft.q}
        workspaceIds={draft.workspaceIds}
        assigneeIds={draft.assigneeIds}
        reporterIds={draft.reporterIds}
        typeKeys={draft.typeKeys}
        statusKeys={draft.statusKeys}
        statusCategories={draft.statusCategories}
        onUpdate={updateDraft}
        workspaces={workspaces}
        users={users}
        types={types}
        statuses={statuses}
        optionsLoading={optionsLoading}
        parseCsv={parseCsv}
        csv={csv}
        showMyselfFilterOption={showMyselfFilterOption}
      />
    </ResponsiveSheet>
  );
}

const actionsStyle: CSSProperties = {
  display: 'flex',
  gap: 12,
};
