export type ToastVariant = 'blue' | 'green' | 'yellow' | 'red';

/** Lucide icon by export name (e.g. activity type `icon` field). */
export type ToastIconConfig = {
  name: string;
  /**
   * Optional stroke override for compact toasts. **`rich`** layout always uses the variant **text** color (`currentColor`), not activity-type branding.
   */
  color?: string | null;
  /** Rich layout defaults ~**22px** (near **ActivityTable** type icon **16px**, slightly larger for emphasis). */
  size?: number;
};

export type ToastReporterPayload = {
  id: string;
  email: string;
  fullName?: string | null;
  avatarFileId?: string | null;
};

export type ToastPayload = {
  variant: ToastVariant;
  /**
   * Split layout: left Lucide rail + title + subtitle + reporter row.
   * Use for create-success; simple errors stay compact (`message` only).
   */
  rich?: boolean;
  icon?: ToastIconConfig;
  title?: string;
  /** e.g. summary; truncated with ellipsis in UI when long */
  subtitle?: string;
  reporter?: ToastReporterPayload;
  /** Single-line body (compact toasts, e.g. errors). */
  message?: string;
  /** Legacy multi-line body (non-rich). */
  lines?: Array<{ text: string; semibold?: boolean }>;
  durationMs?: number;
  /**
   * Rich toast: clicking the surface (except dismiss) navigates here, then dismisses.
   * Replaces a separate “Open full page” control — whole toast is the affordance.
   */
  navigateTo?: string;
  /** Compact / legacy — optional inline control (most Phase 1 rich toasts use `navigateTo` instead). */
  action?: { label: string; onClick: () => void; /** Lucide icon name for button leading icon */ icon?: string };
};

export const TOAST_DEFAULT_DURATION_MS: Record<ToastVariant, number> = {
  green: 5000,
  blue: 6000,
  yellow: 8000,
  red: 12000,
};
