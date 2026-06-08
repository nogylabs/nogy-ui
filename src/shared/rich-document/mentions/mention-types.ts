export type MentionKind = 'activity' | 'wiki' | 'whiteboard';

export type ActivityMentionPayload = {
  kind: 'activity';
  activityId: string;
  key: string;
  title: string;
  workspaceId: string;
  workspaceName?: string;
  status?: string;
  statusCategory?: string;
  statusColor?: string;
  priority?: string;
  activityTypeIcon?: string;
  activityTypeColor?: string;
  activityTypeName?: string;
};

export type WikiMentionPayload = {
  kind: 'wiki';
  pageId: string;
  title: string;
  workspaceId: string;
};

export type WhiteboardMentionPayload = {
  kind: 'whiteboard';
  whiteboardId: string;
  title: string;
  workspaceId: string;
};

export type MentionPayload = ActivityMentionPayload | WikiMentionPayload | WhiteboardMentionPayload;
