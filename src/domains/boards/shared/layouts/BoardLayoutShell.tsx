import { ReactNode } from 'react';

type BoardLayoutShellProps = {
  /** Toolbar row (e.g. KanbanToolbar) — fixed height strip above the canvas */
  toolbar: ReactNode;
  /** Main board canvas (columns, DnD, etc.) — grows and scrolls inside workspace main */
  children: ReactNode;
  /** Optional className for the root (not used in MVP0 inline-style shell) */
  className?: string;
};

/**
 * Full-bleed workspace board shell: fills the Layout `<main>` height without touching global Layout (NG-087).
 * Future board types (Scrum, Roadmap, …) should mount the same shell for consistent canvas behavior.
 */
export default function BoardLayoutShell({ toolbar, children }: BoardLayoutShellProps) {
  return (
    <div
      style={{
        /** Workspace `<main>` does not pass a definite % height; pin to viewport below Topbar (NG-087: no Layout edits). */
        height: 'calc(100vh - 56px)',
        minHeight: 0,
        maxHeight: 'calc(100vh - 56px)',
        display: 'flex',
        flexDirection: 'column',
        background: '#F9FAFB',
      }}
    >
      {toolbar}
      <div
        style={{
          flex: 1,
          minHeight: 0,
          minWidth: 0,
          display: 'flex',
          flexDirection: 'column',
          position: 'relative',
        }}
      >
        {children}
      </div>
    </div>
  );
}
