import {
  FolderClock,
  FolderCode,
  FolderDot,
  FolderGit2,
  FolderHeart,
  FolderPen,
  FolderSearch,
  Folders,
  type LucideIcon,
} from 'lucide-react';
import FolderUsersIcon from '../components/FolderUsersIcon';

const FolderUsers = FolderUsersIcon as unknown as LucideIcon;

export function workspaceTypeIcon(type: string | undefined): LucideIcon {
  switch (type) {
    case 'PORTFOLIO':
      return Folders;
    case 'DEVELOPMENT':
      return FolderCode;
    case 'OPS':
      return FolderClock;
    case 'SERVICE_DESK':
      return FolderSearch;
    case 'BIZ_DEV':
      return FolderUsers;
    case 'MARKETING':
      return FolderHeart;
    case 'DOCUMENTATION':
      return FolderPen;
    case 'CUSTOM':
      return FolderDot;
    case 'PROGRAM':
      return FolderGit2;
    default:
      return Folders;
  }
}

export function WorkspaceTypeGlyph({ type, size = 16 }: { type?: string; size?: number }) {
  const Icon = workspaceTypeIcon(type);
  return <Icon size={size} />;
}
