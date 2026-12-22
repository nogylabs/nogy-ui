import { forwardRef } from 'react';
import type { LucideProps } from 'lucide-react';

/** Lucide folder-users glyph. The installed lucide-react package does not export it yet. */
const FolderUsersIcon = forwardRef<SVGSVGElement, LucideProps>(
  ({ size = 24, color = 'currentColor', strokeWidth = 2, absoluteStrokeWidth, className, ...props }, ref) => {
    const computedStrokeWidth = absoluteStrokeWidth ? (Number(strokeWidth) * 24) / Number(size) : strokeWidth;
    return (
      <svg
        ref={ref}
        xmlns="http://www.w3.org/2000/svg"
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke={color}
        strokeWidth={computedStrokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className}
        {...props}
      >
        <path d="M5.254 20H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h3.9a2 2 0 0 1 1.69.9l.81 1.2a2 2 0 0 0 1.67.9H20a2 2 0 0 1 2 2v1.255" />
        <circle cx="13" cy="15" r="3" />
        <path d="M17 22a4 4 0 0 0-8 0" />
        <path d="M22 22a4 4 0 0 0-1.76-3.314 1 1 0 0 1-.14-1.543 3 3 0 0 0-.6-4.741" />
      </svg>
    );
  },
);

FolderUsersIcon.displayName = 'FolderUsersIcon';

export default FolderUsersIcon;
