export type NoticeVariant = 'info' | 'warning' | 'error';

export type NoticePayload = {
  variant: NoticeVariant;
  title?: string;
  message: string;
};

export type ConfirmPayload = {
  variant?: 'warning' | 'danger';
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
};
