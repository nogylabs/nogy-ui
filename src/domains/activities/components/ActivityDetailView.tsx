import ActivityDetailExperience from './ActivityDetailExperience';
import type { ReactNode } from 'react';

interface ActivityDetails {
  id: string;
  key: string;
  summary: string;
  description: string | null;
  activityType: {
    id: string;
    name: string;
    icon?: string;
    color?: string;
  };
  currentStatus: {
    id: string;
    name: string;
    color?: string;
    category: string;
  };
  flow: {
    id: string;
    name: string;
    currentVersion: number;
    nodes?: any[];
    transitions?: any[];
  } | null;
  fields: Array<{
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
  }>;
  comments: Array<{
    id: string;
    text: string;
    author: { id: string; email: string; fullName?: string };
    createdAt: string;
    updatedAt: string;
  }>;
  reporter: { id: string; email: string; fullName?: string };
  assignee: { id: string; email: string; fullName?: string } | null;
  createdAt: string;
  updatedAt: string;
  startDate?: string | null;
  dueDate?: string | null;
}

interface ActivityDetailViewProps {
  activity: ActivityDetails;
  users: Array<{ id: string; email: string; fullName?: string }>;
  editingField: string | null;
  editValue: any;
  saveStatus: string;
  onSaveDescription: (markdown: string) => Promise<void>;
  onStartEditField: (fieldId: string, currentValue: any) => void;
  onChangeFieldValue: (value: any) => void;
  onFieldSave: (fieldId: string, value: any) => void | false | Promise<boolean | void>;
  onCancelEditField: () => void;
  validStatuses?: Array<{ id: string; name: string; color?: string }>;
  explicitTransitionCount?: number;
  movingStatus?: boolean;
  headerActions?: ReactNode;
  onMoveStatus?: (statusId: string) => void;
  onShowWorkflow: () => void;
  onChangeActivityType?: (targetTypeId: string, targetTypeName?: string) => void;
  typeChangeDisabled?: boolean;
  onSummarySave?: (summary: string) => void | boolean | Promise<boolean | void>;
  presentation?: 'desktop' | 'mobile';
  onDescriptionDirtyChange?: (dirty: boolean) => void;
}

export default function ActivityDetailView({
  activity,
  users,
  editingField,
  editValue,
  saveStatus,
  onSaveDescription,
  onStartEditField,
  onChangeFieldValue,
  onFieldSave,
  onCancelEditField,
  validStatuses = [],
  explicitTransitionCount,
  movingStatus = false,
  headerActions,
  onMoveStatus,
  onShowWorkflow,
  onChangeActivityType,
  typeChangeDisabled,
  onSummarySave,
  presentation = 'desktop',
  onDescriptionDirtyChange,
}: ActivityDetailViewProps) {
  return (
    <ActivityDetailExperience
      surface="page"
      presentation={presentation}
      onDescriptionDirtyChange={onDescriptionDirtyChange}
      activity={activity}
      users={users}
      editingField={editingField}
      editValue={editValue}
      saveStatus={saveStatus}
      validStatuses={validStatuses}
      explicitTransitionCount={explicitTransitionCount}
      movingStatus={movingStatus}
      headerActions={headerActions}
      onSaveDescription={onSaveDescription}
      onStartEditField={onStartEditField}
      onChangeFieldValue={onChangeFieldValue}
      onFieldSave={onFieldSave}
      onCancelEditField={onCancelEditField}
      onMoveStatus={onMoveStatus}
      onShowWorkflow={onShowWorkflow}
      onChangeActivityType={onChangeActivityType}
      typeChangeDisabled={typeChangeDisabled}
      onSummarySave={onSummarySave}
    />
  );
}
