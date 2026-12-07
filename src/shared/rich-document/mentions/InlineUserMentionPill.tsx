import { UserSelectorChip } from '../../components/UserSelector';

type Props = {
  userId: string;
  label?: string;
  avatarFileId?: string | null;
  onClick?: () => void;
};

/** View-mode @user pill — same chip as assignee UserSelector (NG-788-P2A). */
export default function InlineUserMentionPill({ userId, label, avatarFileId, onClick }: Props) {
  return (
    <UserSelectorChip
      user={{
        id: userId,
        email: '',
        fullName: label?.trim() || 'User',
        avatarFileId: avatarFileId ?? null,
        lifecycleStatus: 'ACTIVE',
      }}
      onClick={onClick}
    />
  );
}
