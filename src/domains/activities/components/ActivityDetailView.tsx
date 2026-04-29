import { Paperclip } from 'lucide-react';
import ActivityFlowSection from './ActivityFlowSection';
import ActivityFieldEditor from './ActivityFieldEditor';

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
}

interface ActivityDetailViewProps {
  activity: ActivityDetails;
  users: Array<{ id: string; email: string; fullName?: string }>;
  editingField: string | null;
  editValue: any;
  saveStatus: string;
  isEditingDescription: boolean;
  onDescriptionChange: (value: string) => void;
  onStartEditDescription: () => void;
  onStopEditDescription: () => void;
  onStartEditField: (fieldId: string, currentValue: any) => void;
  onChangeFieldValue: (value: any) => void;
  onFieldSave: (fieldId: string, value: any) => void;
  onCancelEditField: () => void;
  onShowWorkflow: () => void;
}

export default function ActivityDetailView({
  activity,
  users,
  editingField,
  editValue,
  saveStatus,
  isEditingDescription,
  onDescriptionChange,
  onStartEditDescription,
  onStopEditDescription,
  onStartEditField,
  onChangeFieldValue,
  onFieldSave,
  onCancelEditField,
  onShowWorkflow,
}: ActivityDetailViewProps) {
  return (
    <div style={contentStyle}>
      <div style={rowStyle}>
        {/* Column 1 (66%) - Description, Attachments, Comments */}
        <div style={column1Style}>
          {/* Description */}
          <div style={sectionStyle}>
            <label style={labelStyle}>Description</label>
            {isEditingDescription ? (
              <textarea
                value={activity.description || ''}
                onChange={(e) => onDescriptionChange(e.target.value)}
                style={{
                  ...descriptionStyle,
                  minHeight: 100,
                  border: '1px solid #EAECF0',
                  background: '#fff',
                  resize: 'vertical',
                }}
                placeholder="Enter description..."
                onBlur={() => onStopEditDescription()}
              />
            ) : (
              <div
                onClick={() => onStartEditDescription()}
                style={{
                  ...descriptionStyle,
                  minHeight: 100,
                  border: '1px solid #EAECF0',
                  background: activity.description ? '#F9FAFB' : '#fff',
                  cursor: 'pointer',
                  color: activity.description ? '#344054' : '#98A2B3',
                }}
              >
                {activity.description || 'Click to add description...'}
              </div>
            )}
          </div>

          {/* Attachments */}
          <div style={sectionStyle}>
            <label style={labelStyle}>Attachments</label>
            <div style={placeholderStyle}>
              <Paperclip size={48} style={{ color: '#D0D5DD', marginBottom: 8 }} />
              <p style={{ fontSize: 13, color: '#667085' }}>No attachments yet</p>
            </div>
          </div>

          {/* Comments */}
          <div style={sectionStyle}>
            <label style={labelStyle}>Comments</label>
            {activity.comments && activity.comments.length > 0 ? (
              <div style={commentsListStyle}>
                {activity.comments.map((comment) => (
                  <div key={comment.id} style={commentItemStyle}>
                    <div style={commentHeaderStyle}>
                      <strong>{comment.author.fullName || comment.author.email}</strong>
                      <span style={{ fontSize: 12, color: '#667085' }}>
                        {new Date(comment.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <p style={{ fontSize: 14, color: '#344054', marginTop: 4 }}>
                      {comment.text}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <div style={placeholderStyle}>
                <p style={{ fontSize: 13, color: '#667085' }}>No comments yet</p>
              </div>
            )}
          </div>
        </div>

        {/* Column 2 (33%) - Workflow, Details */}
        <div style={column2Style}>
          {activity.flow && (
            <ActivityFlowSection
              flow={activity.flow}
              currentStatus={activity.currentStatus}
              variant="page"
              onViewFlow={onShowWorkflow}
            />
          )}

          <ActivityFieldEditor
            fields={activity.fields}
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
      </div>
    </div>
  );
}

const contentStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 24,
};

const rowStyle: React.CSSProperties = {
  display: 'flex',
  gap: 24,
  alignItems: 'flex-start',
};

const column1Style: React.CSSProperties = {
  flex: '0 0 66.666%',
};

const column2Style: React.CSSProperties = {
  flex: '0 0 33.333%',
};

const sectionStyle: React.CSSProperties = {
  marginBottom: 24,
};

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: 13,
  fontWeight: 500,
  color: '#344054',
  marginBottom: 8,
};

const descriptionStyle: React.CSSProperties = {
  padding: 16,
  background: '#F9FAFB',
  border: '1px solid #EAECF0',
  borderRadius: 6,
  minHeight: 150,
  fontSize: 14,
  color: '#344054',
  whiteSpace: 'pre-wrap',
  lineHeight: 1.6,
};

const placeholderStyle: React.CSSProperties = {
  padding: 40,
  background: '#F9FAFB',
  border: '1px dashed #D0D5DD',
  borderRadius: 6,
  textAlign: 'center',
};

const commentsListStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 12,
};

const commentItemStyle: React.CSSProperties = {
  padding: 16,
  background: '#F9FAFB',
  border: '1px solid #EAECF0',
  borderRadius: 6,
};

const commentHeaderStyle: React.CSSProperties = {
  display: 'flex',
  justifyContent: 'space-between',
  alignItems: 'center',
  fontSize: 12,
};
