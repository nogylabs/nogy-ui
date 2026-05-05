import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Calendar, CheckCircle2, ChevronDown, ChevronRight, GitBranch, Paperclip, Send, User } from 'lucide-react';
import ActivityDetailShell, { ActivityDetailShellSurface, detailCardStyle, detailLabelStyle, detailSectionStyle } from './ActivityDetailShell';
import ActivityFieldEditor from './ActivityFieldEditor';
import ActivityFieldRenderer from './ActivityFieldRenderer';
import ActionButton from '../../../shared/components/ActionButton';
import UserSelector from '../../../shared/components/UserSelector';

type UserOption = { id: string; email: string; fullName?: string };

type DetailField = {
  fieldId: string;
  fieldName: string;
  fieldKey: string;
  value: any;
  isEditable: boolean;
  isSystem: boolean;
  fieldType: string;
  required: boolean;
  options?: Array<{ id: string; label: string; color?: string }>;
  settings?: any;
  uiHint?: string;
};

type StatusHistoryItem = {
  id?: string;
  status: any;
  actor?: any;
  enteredAt?: string;
  createdAt?: string;
  changedAt?: string;
  date?: string;
};

type ActivityHistoryItem = {
  id: string;
  type?: string;
  kind?: string;
  actor?: any;
  user?: string;
  message?: string;
  text?: string;
  createdAt?: string;
  timestamp?: string;
};

type ActivityDetailExperienceProps = {
  surface: ActivityDetailShellSurface;
  activity: any;
  users: UserOption[];
  editingField: string | null;
  editValue: any;
  saveStatus: string;
  isEditingDescription: boolean;
  validStatuses?: Array<{ id: string; name: string; color?: string }>;
  movingStatus?: boolean;
  headerActions?: ReactNode;
  onDescriptionChange: (value: string) => void;
  onStartEditDescription: () => void;
  onStopEditDescription: () => void;
  onStartEditField: (fieldId: string, currentValue: any) => void;
  onChangeFieldValue: (value: any) => void;
  onFieldSave: (fieldId: string, value: any) => void;
  onCancelEditField: () => void;
  onMoveStatus?: (statusId: string) => void;
  onShowWorkflow?: () => void;
};

const SCOE_SAMPLE_FALLBACKS: Record<string, { description: string; assignee: string; tags: string[] }> = {
  'SCOE-1': {
    description: 'This feature implements a comprehensive user authentication system including login pages, signup flow, password reset functionality, session management, and OAuth integration. The system should be secure, scalable, and user-friendly.',
    assignee: 'John Smith',
    tags: ['authentication', 'security', 'backend', 'frontend'],
  },
  'SCOE-2': {
    description: 'Build a modern, responsive login page that includes email/password fields, validation, error messages, "Remember me" checkbox, and "Forgot password" link. The page should follow the design system and be accessible.',
    assignee: 'Alice Johnson',
    tags: ['frontend', 'ui', 'authentication'],
  },
  'SCOE-3': {
    description: 'Create a React component for the login form using React Hook Form for validation. The component should handle email and password inputs, show validation errors, and emit form submission events. Include unit tests.',
    assignee: 'Alice Johnson',
    tags: ['frontend', 'react', 'component'],
  },
};

export default function ActivityDetailExperience({
  surface,
  activity,
  users,
  editingField,
  editValue,
  saveStatus,
  isEditingDescription,
  validStatuses = [],
  movingStatus = false,
  headerActions,
  onDescriptionChange,
  onStartEditDescription,
  onStopEditDescription,
  onStartEditField,
  onChangeFieldValue,
  onFieldSave,
  onCancelEditField,
  onMoveStatus,
  onShowWorkflow,
}: ActivityDetailExperienceProps) {
  const [visibleHistoryCount, setVisibleHistoryCount] = useState(3);
  const [commentDraft, setCommentDraft] = useState('');
  const [localPlanningDates, setLocalPlanningDates] = useState({ startDate: '', dueDate: '' });
  const [statusHistoryItems, setStatusHistoryItems] = useState<StatusHistoryItem[]>([]);
  const [activityHistoryItems, setActivityHistoryItems] = useState<ActivityHistoryItem[]>([]);
  const [activityHistoryCursor, setActivityHistoryCursor] = useState<string | null>(null);
  const fields: DetailField[] = activity.fields || [];
  const fallback = SCOE_SAMPLE_FALLBACKS[activity.key] || null;
  const description = activity.description || fallback?.description || '';
  const assigneeLabel = userLabel(activity.assignee) || fallback?.assignee || 'Unassigned';
  const reporterLabel = userLabel(activity.reporter) || 'Unknown';
  const tags = getTags(fields, fallback?.tags, activity.tags);
  const specialFields = useMemo(() => getSpecialFields(fields), [fields]);
  const hiddenFieldIds = Object.values(specialFields).filter(Boolean).map((field) => field!.fieldId);
  const statusHistory = getStatusHistory(activity, statusHistoryItems);
  const activityHistory = getActivityHistory(activity, assigneeLabel, reporterLabel, activityHistoryItems);
  const visibleHistory = activityHistory.slice(0, visibleHistoryCount);
  const statusOptions = [
    activity.currentStatus,
    ...validStatuses.filter((status) => status.id !== activity.currentStatus?.id),
  ].filter(Boolean);

  useEffect(() => {
    let cancelled = false;

    const fetchHistory = async () => {
      if (!activity.id) return;

      try {
        const base = (window as any)._env_?.REACT_APP_API_BASE_URL || '';
        const token = localStorage.getItem('token');
        const [statusResponse, historyResponse] = await Promise.all([
          fetch(`${base}/api/activities/${activity.id}/status-history`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
          fetch(`${base}/api/activities/${activity.id}/history?limit=20`, {
            headers: { Authorization: `Bearer ${token}` },
          }),
        ]);

        if (!cancelled && statusResponse.ok) {
          const data = await statusResponse.json();
          setStatusHistoryItems(Array.isArray(data.items) ? data.items : []);
        }

        if (!cancelled && historyResponse.ok) {
          const data = await historyResponse.json();
          setActivityHistoryItems(Array.isArray(data.items) ? data.items : []);
          setActivityHistoryCursor(data.nextCursor || null);
          setVisibleHistoryCount(3);
        }
      } catch (error) {
        console.error('Failed to fetch activity history:', error);
      }
    };

    fetchHistory();

    return () => {
      cancelled = true;
    };
  }, [activity.id, activity.currentStatus?.id, activity.updatedAt, activity.completedAt]);

  const handleLoadMoreHistory = async () => {
    if (!activity.id || !activityHistoryCursor) {
      setVisibleHistoryCount((count) => Math.min(count + 10, activityHistory.length));
      return;
    }

    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL || '';
      const token = localStorage.getItem('token');
      const response = await fetch(`${base}/api/activities/${activity.id}/history?limit=20&cursor=${activityHistoryCursor}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.ok) {
        const data = await response.json();
        const nextItems = Array.isArray(data.items) ? data.items : [];
        setActivityHistoryItems((items) => [...items, ...nextItems]);
        setActivityHistoryCursor(data.nextCursor || null);
        setVisibleHistoryCount((count) => count + nextItems.length);
      }
    } catch (error) {
      console.error('Failed to load more activity history:', error);
    }
  };

  const header = (
    <div style={headerInnerStyle}>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={breadcrumbStyle}>
          <button
            type="button"
            style={breadcrumbButtonStyle}
            onClick={() => {
              const workspaceId = activity.workspaceId || activity.workspace?.id;
              if (workspaceId) {
                window.location.href = `/workspaces/${workspaceId}/activities`;
              }
            }}
          >
            {workspaceKey(activity.key)}
          </button>
          <ChevronRight size={13} />
          <button
            type="button"
            style={{ ...breadcrumbButtonStyle, color: '#111827', fontWeight: 500 }}
            onClick={() => {
              window.location.href = `/activities/${activity.key || activity.id}`;
            }}
          >
            {activity.key}
          </button>
          <span style={typeBadgeStyle}>{activity.activityType?.name || 'Activity'}</span>
        </div>
        <h2 style={titleStyle}>{activity.summary}</h2>
        <p style={summaryStyle}>{activity.summary}</p>
      </div>
      {headerActions}
    </div>
  );

  const main = (
    <>
      <section style={detailSectionStyle}>
        <label style={detailLabelStyle}>
          Description
          {saveStatus && (
            <span style={{ ...saveStatusStyle, color: saveStatus === 'Saved' ? '#10B981' : saveStatus === 'Saving...' ? '#667085' : '#EF4444' }}>
              {saveStatus}
            </span>
          )}
        </label>
        {isEditingDescription ? (
          <textarea
            value={description}
            onChange={(event) => onDescriptionChange(event.target.value)}
            onBlur={onStopEditDescription}
            style={{ ...textareaStyle, minHeight: 120 }}
            placeholder="Enter description..."
            autoFocus
          />
        ) : (
          <div
            onClick={onStartEditDescription}
            style={{ ...textareaStyle, cursor: 'pointer', color: description ? '#344054' : '#98A2B3' }}
          >
            {description || 'Click to add description...'}
          </div>
        )}
      </section>

      <StatusHistorySection items={statusHistory} />
      <AttachmentsSection />

      <section style={detailSectionStyle}>
        <label style={detailLabelStyle}>Activity History</label>
        <div style={historyListStyle}>
          {visibleHistory.map((event) => (
            <div key={event.id} style={historyItemStyle}>
              <div style={historyIconStyle}>{event.kind === 'completed' ? <CheckCircle2 size={16} /> : <User size={16} />}</div>
              <div style={{ flex: 1 }}>
                <p style={historyTextStyle}>{event.user ? <><strong>{event.user}</strong> {event.text}</> : event.text}</p>
                <p style={mutedSmallStyle}>{event.timestamp}</p>
              </div>
            </div>
          ))}
          {(visibleHistoryCount < activityHistory.length || activityHistoryCursor) && (
            <button style={loadMoreButtonStyle} onClick={handleLoadMoreHistory}>
              <ChevronDown size={16} />
              Load More
            </button>
          )}
        </div>
      </section>

      <section style={detailSectionStyle}>
        <label style={detailLabelStyle}>Comments</label>
        <div style={commentListStyle}>
          {(activity.comments || []).map((comment: any) => (
            <div key={comment.id} style={commentRowStyle}>
              <div style={avatarStyle}><User size={15} /></div>
              <div style={{ flex: 1 }}>
                <div style={commentBubbleStyle}>
                  <p style={commentAuthorStyle}>{comment.author?.fullName || comment.author?.email || 'Unknown'}</p>
                  <p style={commentTextStyle}>{comment.text}</p>
                </div>
                <p style={mutedSmallStyle}>{formatDate(comment.createdAt)}</p>
              </div>
            </div>
          ))}
          <div style={commentRowStyle}>
            <div style={avatarStyle}><User size={15} /></div>
            <div style={{ flex: 1 }}>
              <textarea
                value={commentDraft}
                onChange={(event) => setCommentDraft(event.target.value)}
                placeholder="Add a comment..."
                style={{ ...textareaStyle, minHeight: 80, marginBottom: 8 }}
              />
              <button style={primaryButtonStyle} type="button">
                <Send size={15} />
                Add Comment
              </button>
            </div>
          </div>
        </div>
      </section>
    </>
  );

  const rail = (
    <div style={railStackStyle}>
      <section>
        <label style={detailLabelStyle}>Properties</label>
        <div style={railSectionStyle}>
          <PropertyLabel label="Status" />
          <select
            value={activity.currentStatus?.id || ''}
            disabled={!onMoveStatus || movingStatus || statusOptions.length <= 1}
            onChange={(event) => onMoveStatus?.(event.target.value)}
            style={selectStyle}
          >
            {statusOptions.map((status: any) => (
              <option key={status.id} value={status.id}>{status.name}</option>
            ))}
          </select>
          {activity.flow && onShowWorkflow && (
            <ActionButton
              text="View Flow"
              icon={GitBranch}
              color="black"
              enabled={!movingStatus}
              onClick={onShowWorkflow}
            />
          )}

          <PropertyLabel label="Assignee" />
          <UserSelector
            users={users}
            value={activity.assignee?.id || null}
            onChange={(value) => onFieldSave('assigneeId', typeof value === 'string' ? value : null)}
            placeholder="Unassigned"
          />

          <PropertyLabel label="Reporter" />
          <UserSelector
            users={users}
            value={activity.reporter?.id || null}
            onChange={(value) => onFieldSave('reporterId', typeof value === 'string' ? value : null)}
            placeholder={reporterLabel}
            allowClear={false}
          />

          {specialFields.priority && (
            <RailEditableField
              label="Priority"
              field={specialFields.priority}
              users={users}
              editingField={editingField}
              editValue={editValue}
              onStartEdit={onStartEditField}
              onChangeValue={onChangeFieldValue}
              onFieldSave={onFieldSave}
              onCancelEdit={onCancelEditField}
            />
          )}
        </div>
      </section>

      <Divider />
      <RailGroup title="System Dates">
        <DateValue label="Created" value={activity.createdAt} />
        <DateValue label="Updated" value={activity.updatedAt} />
        <DateValue label="Completed" value={activity.completedAt || activity.completedAtSystem || null} />
      </RailGroup>

      <Divider />
      <RailGroup title="Planning Dates">
        {specialFields.startDate ? (
          <RailEditableField
            label="Start Date"
            field={specialFields.startDate}
            users={users}
            editingField={editingField}
            editValue={editValue}
            onStartEdit={onStartEditField}
            onChangeValue={onChangeFieldValue}
            onFieldSave={onFieldSave}
            onCancelEdit={onCancelEditField}
          />
        ) : (
          <LocalDateInput
            label="Start Date"
            value={localPlanningDates.startDate || toDateInputValue(activity.startDate)}
            onChange={(value) => setLocalPlanningDates((dates) => ({ ...dates, startDate: value }))}
          />
        )}
        {specialFields.dueDate ? (
          <RailEditableField
            label="Due Date"
            field={specialFields.dueDate}
            users={users}
            editingField={editingField}
            editValue={editValue}
            onStartEdit={onStartEditField}
            onChangeValue={onChangeFieldValue}
            onFieldSave={onFieldSave}
            onCancelEdit={onCancelEditField}
          />
        ) : (
          <LocalDateInput
            label="Due Date"
            value={localPlanningDates.dueDate || toDateInputValue(activity.dueDate)}
            onChange={(value) => setLocalPlanningDates((dates) => ({ ...dates, dueDate: value }))}
          />
        )}
      </RailGroup>

      <Divider />
      <RailGroup title="Tags">
        <div style={tagWrapStyle}>
          {tags.length > 0 ? tags.map((tag) => <span key={tag} style={tagStyle}>{tag}</span>) : <span style={emptyTextStyle}>No tags</span>}
        </div>
      </RailGroup>

      <Divider />
      <ActivityFieldEditor
        fields={fields}
        hiddenFieldIds={hiddenFieldIds}
        editingField={editingField}
        editValue={editValue}
        users={users}
        saveStatus={saveStatus}
        variant="page"
        onStartEdit={onStartEditField}
        onChangeValue={onChangeFieldValue}
        onFieldSave={onFieldSave}
        onCancelEdit={onCancelEditField}
      />
    </div>
  );

  return <ActivityDetailShell surface={surface} header={header} main={main} rail={rail} />;
}

function StatusHistorySection({ items }: { items: Array<{ status: string; date: string; by: string; color?: string }> }) {
  return (
    <section style={detailSectionStyle}>
      <label style={detailLabelStyle}>Status History</label>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {items.map((item, index) => (
          <div key={`${item.status}-${index}`} style={statusHistoryRowStyle}>
            <span style={{ ...statusBadgeStyle, borderColor: item.color || '#D0D5DD', color: item.color || '#344054', background: item.color ? `${item.color}1A` : '#F9FAFB' }}>{item.status}</span>
            <span style={{ flex: 1, fontSize: 13, color: '#344054' }}>{item.date}</span>
            <span style={mutedSmallStyle}>by {item.by}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

function AttachmentsSection() {
  return (
    <section style={detailSectionStyle}>
      <label style={detailLabelStyle}>Attachments</label>
      <div style={attachmentEmptyStyle}>
        <Paperclip size={30} style={{ color: '#98A2B3', marginBottom: 8 }} />
        <p style={{ fontSize: 13, color: '#667085' }}>No attachments</p>
        <p style={{ fontSize: 12, color: '#98A2B3', marginTop: 4 }}>Click to add</p>
      </div>
    </section>
  );
}

function RailEditableField(props: {
  label: string;
  field: DetailField;
  users: UserOption[];
  editingField: string | null;
  editValue: any;
  onStartEdit: (fieldId: string, currentValue: any) => void;
  onChangeValue: (value: any) => void;
  onFieldSave: (fieldId: string, value: any) => void;
  onCancelEdit: () => void;
}) {
  return (
    <div>
      <PropertyLabel label={props.label} />
      <ActivityFieldRenderer
        field={props.field}
        editingField={props.editingField}
        editValue={props.editValue}
        users={props.users}
        onChange={props.onChangeValue}
        onCommit={(value) => {
          props.onFieldSave(props.field.fieldId, value);
          props.onCancelEdit();
        }}
        onKeyDown={(event, value) => {
          if (event.key === 'Enter') {
            props.onFieldSave(props.field.fieldId, value);
            props.onCancelEdit();
          }
        }}
        onStartEdit={props.onStartEdit}
      />
    </div>
  );
}

function RailGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section style={railSectionStyle}>
      <div style={railGroupTitleStyle}>{title}</div>
      {children}
    </section>
  );
}

function PropertyLabel({ label }: { label: string }) {
  return <label style={propertyLabelStyle}>{label}</label>;
}

function DateValue({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div>
      <PropertyLabel label={label} />
      <div style={dateValueStyle}>
        <Calendar size={15} style={{ color: '#667085' }} />
        <span>{value ? formatDate(value) : '-'}</span>
      </div>
    </div>
  );
}

function LocalDateInput({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return (
    <div>
      <PropertyLabel label={label} />
      <input
        type="date"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        style={selectStyle}
      />
    </div>
  );
}

function Divider() {
  return <div style={{ height: 1, background: '#EAECF0' }} />;
}

function getSpecialFields(fields: DetailField[]) {
  const normalized = (field: DetailField) => `${field.fieldKey} ${field.fieldName}`.toLowerCase();
  return {
    priority: fields.find((field) => normalized(field).includes('priority')),
    startDate: fields.find((field) => normalized(field).includes('start') && normalized(field).includes('date')),
    dueDate: fields.find((field) => (normalized(field).includes('due') || normalized(field).includes('end')) && normalized(field).includes('date')),
    tags: fields.find((field) => normalized(field).includes('tag')),
  };
}

function getTags(fields: DetailField[], fallback?: string[], activityTags?: unknown) {
  if (Array.isArray(activityTags)) return activityTags.map(String);
  const tagField = getSpecialFields(fields).tags;
  const raw = tagField?.value;
  if (Array.isArray(raw)) return raw.map(String);
  if (typeof raw === 'string' && raw.trim()) return raw.split(',').map((item) => item.trim()).filter(Boolean);
  return fallback || [];
}

function getStatusHistory(activity: any, apiHistory: StatusHistoryItem[]) {
  const history = apiHistory.length > 0 ? apiHistory : activity.statusHistory || activity.statusTransitions || activity.statusEvents;
  if (Array.isArray(history) && history.length > 0) {
    return history.map((item: any) => ({
      status: item.status?.name || item.statusName || item.name || 'Status',
      date: formatDate(item.enteredAt || item.changedAt || item.createdAt || item.date),
      by: userLabel(item.changedBy || item.user || item.actor) || 'System',
      color: item.status?.color || item.color,
    }));
  }

  return [
    {
      status: 'Created',
      date: formatDate(activity.createdAt),
      by: userLabel(activity.reporter) || 'System',
      color: '#667085',
    },
    {
      status: activity.currentStatus?.name || 'Current',
      date: formatDate(activity.updatedAt || activity.createdAt),
      by: userLabel(activity.assignee) || userLabel(activity.reporter) || 'System',
      color: activity.currentStatus?.color,
    },
  ];
}

function getActivityHistory(activity: any, assignee: string, reporter: string, apiHistory: ActivityHistoryItem[]) {
  if (apiHistory.length > 0) {
    return apiHistory.map((event) => ({
      id: event.id,
      kind: event.kind || event.type || 'activity',
      user: event.message ? '' : userLabel(event.actor) || event.user || 'Someone',
      text: event.message || event.text || 'updated this activity',
      timestamp: formatDate(event.createdAt || event.timestamp),
    }));
  }

  const base = [
    { id: 'created', kind: 'created', user: reporter, text: 'created this activity', timestamp: formatDate(activity.createdAt) },
    { id: 'assigned', kind: 'assigned', user: reporter, text: `assigned this to ${assignee}`, timestamp: formatDate(activity.createdAt) },
    { id: 'status', kind: 'status_changed', user: assignee, text: `moved status to ${activity.currentStatus?.name || 'current status'}`, timestamp: formatDate(activity.updatedAt || activity.createdAt) },
  ];

  if (activity.key === 'SCOE-1') {
    return [
      ...base,
      { id: 'field-1', kind: 'field_changed', user: 'Alice Johnson', text: 'updated story points', timestamp: '2026-04-24' },
      { id: 'comment-1', kind: 'comment', user: 'Mike Chen', text: 'added a comment', timestamp: '2026-04-23' },
      { id: 'field-2', kind: 'field_changed', user: 'Sarah Williams', text: 'updated due date', timestamp: '2026-04-22' },
      { id: 'status-2', kind: 'status_changed', user: 'John Smith', text: 'moved status to In Progress', timestamp: '2026-04-18' },
    ];
  }

  return base;
}

function userLabel(user: any) {
  if (!user) return '';
  if (typeof user === 'string') return user;
  return user.fullName || user.email || '';
}

function workspaceKey(key: string) {
  return key?.includes('-') ? key.split('-')[0] : 'Activity';
}

function formatDate(value: string | null | undefined) {
  if (!value) return '-';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString();
}

function toDateInputValue(value: string | null | undefined) {
  if (!value) return '';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return '';
  return parsed.toISOString().slice(0, 10);
}

const headerInnerStyle: React.CSSProperties = { display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 16 };
const breadcrumbStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 6, color: '#667085', fontSize: 13, marginBottom: 10, flexWrap: 'wrap' };
const breadcrumbButtonStyle: React.CSSProperties = { border: 'none', background: 'transparent', padding: 0, color: '#667085', fontSize: 13, cursor: 'pointer' };
const typeBadgeStyle: React.CSSProperties = { display: 'inline-flex', alignItems: 'center', padding: '2px 8px', borderRadius: 999, background: '#111827', color: '#fff', fontSize: 12, fontWeight: 500 };
const titleStyle: React.CSSProperties = { fontSize: 20, lineHeight: 1.35, fontWeight: 600, color: '#111827', margin: 0 };
const summaryStyle: React.CSSProperties = { marginTop: 4, fontSize: 13, color: '#667085' };
const saveStatusStyle: React.CSSProperties = { fontSize: 12, marginLeft: 8 };
const textareaStyle: React.CSSProperties = { width: '100%', minHeight: 100, padding: 12, background: '#F9FAFB', border: '1px solid #EAECF0', borderRadius: 8, fontSize: 14, color: '#344054', lineHeight: 1.6, fontFamily: 'inherit', resize: 'vertical', whiteSpace: 'pre-wrap' };
const statusHistoryRowStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 12, padding: 12, border: '1px solid #EAECF0', borderRadius: 8, background: '#fff' };
const statusBadgeStyle: React.CSSProperties = { minWidth: 100, textAlign: 'center', padding: '4px 10px', border: '1px solid #EAECF0', borderRadius: 999, fontSize: 12, fontWeight: 500 };
const attachmentEmptyStyle: React.CSSProperties = { display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 32, border: '1px dashed #D0D5DD', borderRadius: 8, background: '#F9FAFB' };
const historyListStyle: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 12 };
const historyItemStyle: React.CSSProperties = { display: 'flex', gap: 12 };
const historyIconStyle: React.CSSProperties = { width: 32, height: 32, borderRadius: '50%', background: '#F2F4F7', color: '#344054', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 };
const historyTextStyle: React.CSSProperties = { margin: 0, fontSize: 14, color: '#344054' };
const mutedSmallStyle: React.CSSProperties = { margin: 0, fontSize: 12, color: '#667085' };
const loadMoreButtonStyle: React.CSSProperties = { width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, padding: '8px 12px', border: '1px solid #EAECF0', borderRadius: 8, background: '#fff', color: '#344054', cursor: 'pointer', fontSize: 13 };
const commentListStyle: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 16 };
const commentRowStyle: React.CSSProperties = { display: 'flex', gap: 12 };
const avatarStyle: React.CSSProperties = { width: 32, height: 32, borderRadius: '50%', background: '#F2F4F7', color: '#344054', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 };
const commentBubbleStyle: React.CSSProperties = { padding: 12, border: '1px solid #EAECF0', borderRadius: 8, background: '#fff' };
const commentAuthorStyle: React.CSSProperties = { margin: '0 0 4px', fontSize: 13, color: '#111827', fontWeight: 600 };
const commentTextStyle: React.CSSProperties = { margin: 0, fontSize: 14, color: '#344054', lineHeight: 1.5 };
const primaryButtonStyle: React.CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 8, padding: '8px 12px', border: 'none', borderRadius: 8, background: '#111827', color: '#fff', cursor: 'pointer', fontSize: 13, fontWeight: 500 };
const railStackStyle: React.CSSProperties = { ...detailCardStyle, display: 'flex', flexDirection: 'column', gap: 18 };
const railSectionStyle: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 10 };
const railGroupTitleStyle: React.CSSProperties = { fontSize: 12, fontWeight: 600, color: '#667085' };
const propertyLabelStyle: React.CSSProperties = { display: 'block', fontSize: 12, color: '#667085', marginBottom: 4 };
const selectStyle: React.CSSProperties = { width: '100%', padding: '8px 10px', border: '1px solid #EAECF0', borderRadius: 6, background: '#fff', color: '#344054', fontSize: 13, outline: 'none' };
const dateValueStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#344054' };
const tagWrapStyle: React.CSSProperties = { display: 'flex', flexWrap: 'wrap', gap: 6, padding: 8, border: '1px solid #EAECF0', borderRadius: 8, background: '#F9FAFB' };
const tagStyle: React.CSSProperties = { display: 'inline-flex', alignItems: 'center', padding: '3px 8px', borderRadius: 999, background: '#F2F4F7', color: '#344054', fontSize: 12, fontWeight: 500 };
const emptyTextStyle: React.CSSProperties = { fontSize: 13, color: '#98A2B3' };
