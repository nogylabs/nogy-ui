import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { User, X } from 'lucide-react';
import LetterFaceBadge from '../avatar/LetterFaceBadge';
import UserFaceAvatar from '../avatar/UserFaceAvatar';
import { VIEWER_USER_FILTER_TOKEN } from '../lib/viewer-user-filter';

export type UserSelectorOption = {
  id: string;
  email: string;
  fullName?: string;
  avatarFileId?: string | null;
  lifecycleStatus?: string | null;
};

function UserSelectorRowAvatar({ user, size }: { user: UserSelectorOption; size: number }) {
  if (user.id === VIEWER_USER_FILTER_TOKEN) {
    return (
      <span
        style={{
          width: size,
          height: size,
          borderRadius: '50%',
          background: '#F2F4F7',
          color: '#667085',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        <User size={Math.max(10, Math.floor(size * 0.45))} />
      </span>
    );
  }
  return (
    <UserFaceAvatar
      userId={user.id}
      avatarFileId={user.avatarFileId}
      fullName={user.fullName}
      lifecycleStatus={user.lifecycleStatus}
      size={size}
      style={avatarStyle}
    />
  );
}

function labelFor(user: UserSelectorOption) {
  return user.fullName || user.email;
}

/** Compact assignee-style chip (avatar + name). Reused by mention pills (NG-788-P2A). */
export function UserSelectorChip({
  user,
  onClick,
}: {
  user: Pick<UserSelectorOption, 'id' | 'email' | 'fullName' | 'avatarFileId' | 'lifecycleStatus'>;
  onClick?: () => void;
}) {
  const interactive = Boolean(onClick);
  return (
    <span
      role={interactive ? 'button' : undefined}
      tabIndex={interactive ? 0 : undefined}
      className="nogira-inline-user-mention"
      onClick={onClick}
      onKeyDown={
        interactive
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick?.();
              }
            }
          : undefined
      }
      style={{
        cursor: interactive ? 'pointer' : 'default',
      }}
      title={labelFor(user as UserSelectorOption)}
    >
      <span className="nogira-mention-avatar">
        <UserSelectorRowAvatar user={user as UserSelectorOption} size={14} />
      </span>
      <span className="nogira-mention-toast-widget-label">{labelFor(user as UserSelectorOption)}</span>
    </span>
  );
}

export type UserSelectorMenuProps = {
  users: UserSelectorOption[];
  value: string | string[] | null | undefined;
  onChange: (value: string | string[] | null) => void;
  disabled?: boolean;
  allowClear?: boolean;
  multiple?: boolean;
  maxResults?: number;
  showMyselfFilterOption?: boolean;
  style?: CSSProperties;
  searchPlaceholder?: string;
  onRequestClose?: () => void;
};

/** Searchable user list (Create Activity assignee dropdown). Reused for inline popovers (NG-501.3). */
export function UserSelectorMenu({
  users,
  value,
  onChange,
  disabled = false,
  allowClear = true,
  multiple = false,
  maxResults = 80,
  showMyselfFilterOption = false,
  style,
  searchPlaceholder = 'Search by name or email...',
  onRequestClose,
}: UserSelectorMenuProps) {
  const mySelfOption = useMemo(
    (): UserSelectorOption => ({
      id: VIEWER_USER_FILTER_TOKEN,
      email: '',
      fullName: 'Myself',
    }),
    [],
  );
  const catalogUsers = useMemo(
    () => (showMyselfFilterOption ? [mySelfOption, ...users] : users),
    [showMyselfFilterOption, mySelfOption, users],
  );
  const [query, setQuery] = useState('');

  const selectedIds = useMemo(
    () => (multiple ? (Array.isArray(value) ? value : []) : []),
    [multiple, value],
  );
  const selectedSingleId = !multiple && typeof value === 'string' ? value : '';

  const filteredUsers = useMemo(() => {
    if (!query.trim()) return catalogUsers.slice(0, maxResults);
    const normalized = query.trim().toLowerCase();
    return catalogUsers
      .filter((user) => {
        const fullName = (user.fullName || '').toLowerCase();
        const email = (user.email || '').toLowerCase();
        return fullName.includes(normalized) || email.includes(normalized);
      })
      .slice(0, maxResults);
  }, [catalogUsers, query, maxResults]);

  const toggleMultiUser = (userId: string) => {
    if (disabled) return;
    const current = Array.isArray(value) ? value : [];
    const next = current.includes(userId) ? current.filter((id) => id !== userId) : [...current, userId];
    onChange(next);
  };

  const selectSingleUser = (userId: string) => {
    if (disabled) return;
    onChange(userId || null);
    setQuery('');
    onRequestClose?.();
  };

  const clearSelection = () => {
    if (disabled || !allowClear) return;
    onChange(multiple ? [] : null);
    setQuery('');
    onRequestClose?.();
  };

  return (
    <div style={{ ...dropdownStyle, ...style }} onClick={(e) => e.stopPropagation()} onMouseDown={(e) => e.stopPropagation()}>
      <input
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder={searchPlaceholder}
        style={searchStyle}
        autoFocus
        disabled={disabled}
      />
      <div style={listStyle}>
        {allowClear && !multiple ? (
          <button
            type="button"
            disabled={disabled}
            onClick={clearSelection}
            style={{
              ...itemStyle,
              ...(!selectedSingleId ? selectedItemStyle : null),
            }}
          >
            <LetterFaceBadge letter="U" size={22} />
            <div style={itemTextWrapStyle}>
              <span style={{ fontSize: 13, color: '#111827' }}>Unassigned</span>
            </div>
          </button>
        ) : null}
        {filteredUsers.map((user) => {
          const selected = multiple ? selectedIds.includes(user.id) : user.id === selectedSingleId;
          return (
            <button
              key={user.id}
              type="button"
              disabled={disabled}
              onClick={() => (multiple ? toggleMultiUser(user.id) : selectSingleUser(user.id))}
              style={{
                ...itemStyle,
                ...(selected ? selectedItemStyle : null),
              }}
            >
              <UserSelectorRowAvatar user={user} size={24} />
              <div style={itemTextWrapStyle}>
                <span style={{ fontSize: 13, color: '#111827' }}>{labelFor(user)}</span>
                <span style={{ fontSize: 12, color: '#667085' }}>{user.email}</span>
              </div>
            </button>
          );
        })}
        {filteredUsers.length === 0 ? <div style={emptyStyle}>No users found</div> : null}
      </div>
    </div>
  );
}

type UserSelectorProps = {
  users: UserSelectorOption[];
  value: string | string[] | null | undefined;
  onChange: (value: string | string[] | null) => void;
  placeholder?: string;
  disabled?: boolean;
  allowClear?: boolean;
  multiple?: boolean;
  maxResults?: number;
  /** NG-099 Ph2b: pinned “Myself” row (token `currentUser`); board/search filters only. */
  showMyselfFilterOption?: boolean;
};

export default function UserSelector({
  users,
  value,
  onChange,
  placeholder = 'Select user...',
  disabled = false,
  allowClear = true,
  multiple = false,
  maxResults = 80,
  showMyselfFilterOption = false,
}: UserSelectorProps) {
  const mySelfOption = useMemo(
    (): UserSelectorOption => ({
      id: VIEWER_USER_FILTER_TOKEN,
      email: '',
      fullName: 'Myself',
    }),
    [],
  );
  const catalogUsers = useMemo(
    () => (showMyselfFilterOption ? [mySelfOption, ...users] : users),
    [showMyselfFilterOption, mySelfOption, users],
  );
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  const selectedIds = useMemo(
    () => (multiple ? (Array.isArray(value) ? value : []) : []),
    [multiple, value],
  );

  const selectedSingleId = !multiple && typeof value === 'string' ? value : '';
  const selectedSingleUser = !multiple ? catalogUsers.find((user) => user.id === selectedSingleId) || null : null;
  const selectedUsers = multiple ? catalogUsers.filter((user) => selectedIds.includes(user.id)) : [];

  useEffect(() => {
    const onOutsideClick = (event: MouseEvent) => {
      if (!wrapperRef.current) return;
      if (!wrapperRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutsideClick);
    return () => document.removeEventListener('mousedown', onOutsideClick);
  }, []);

  const clearSelection = () => {
    if (disabled || !allowClear) return;
    onChange(multiple ? [] : null);
  };

  return (
    <div ref={wrapperRef} style={containerStyle}>
      <div
        style={{
          ...controlStyle,
          ...(disabled ? disabledControlStyle : null),
        }}
        onClick={() => {
          if (disabled) return;
          setOpen((current) => !current);
        }}
      >
        {!multiple ? (
          <div style={singleValueWrapStyle}>
            {selectedSingleUser ? (
              <UserSelectorRowAvatar user={selectedSingleUser} size={22} />
            ) : allowClear ? (
              <LetterFaceBadge letter="U" size={22} />
            ) : (
              <span style={avatarPlaceholderStyle}>
                <User size={12} />
              </span>
            )}
            <span style={{ ...valueTextStyle, color: selectedSingleUser ? '#344054' : '#98A2B3' }}>
              {selectedSingleUser ? labelFor(selectedSingleUser) : placeholder}
            </span>
          </div>
        ) : (
          <div style={chipWrapStyle}>
            {selectedUsers.length > 0 ? (
              selectedUsers.map((user) => (
                <span key={user.id} style={chipStyle}>
                  <UserSelectorRowAvatar user={user} size={16} />
                  {labelFor(user)}
                </span>
              ))
            ) : (
              <span style={{ ...valueTextStyle, color: '#98A2B3' }}>{placeholder}</span>
            )}
          </div>
        )}

        {allowClear && !disabled && (multiple ? selectedUsers.length > 0 : Boolean(selectedSingleUser)) ? (
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              clearSelection();
            }}
            style={clearButtonStyle}
            aria-label="Clear selected user"
          >
            <X size={14} />
          </button>
        ) : (
          <User size={14} style={{ color: '#667085', flexShrink: 0 }} />
        )}
      </div>

      {open && !disabled ? (
        <UserSelectorMenu
          users={users}
          value={value}
          onChange={onChange}
          disabled={disabled}
          allowClear={allowClear}
          multiple={multiple}
          maxResults={maxResults}
          showMyselfFilterOption={showMyselfFilterOption}
          onRequestClose={() => setOpen(false)}
        />
      ) : null}
    </div>
  );
}

const containerStyle: React.CSSProperties = {
  position: 'relative',
  width: '100%',
};

const controlStyle: React.CSSProperties = {
  width: '100%',
  minHeight: 38,
  padding: '8px 10px',
  border: '1px solid #EAECF0',
  borderRadius: 8,
  background: '#FFFFFF',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 8,
  cursor: 'pointer',
};

const disabledControlStyle: React.CSSProperties = {
  opacity: 0.6,
  cursor: 'not-allowed',
  background: '#F9FAFB',
};

const valueTextStyle: React.CSSProperties = {
  fontSize: 13,
  lineHeight: 1.4,
};

const singleValueWrapStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 8,
  minWidth: 0,
  flex: 1,
};

const avatarStyle: React.CSSProperties = {
  borderRadius: '50%',
  flexShrink: 0,
};

const avatarPlaceholderStyle: React.CSSProperties = {
  width: 22,
  height: 22,
  borderRadius: '50%',
  background: '#F2F4F7',
  color: '#667085',
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexShrink: 0,
};

const chipWrapStyle: React.CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: 6,
  flex: 1,
};

const chipStyle: React.CSSProperties = {
  display: 'inline-flex',
  alignItems: 'center',
  gap: 6,
  fontSize: 12,
  color: '#344054',
  background: '#F2F4F7',
  borderRadius: 999,
  padding: '2px 8px',
};

const clearButtonStyle: React.CSSProperties = {
  border: 'none',
  background: 'transparent',
  padding: 0,
  cursor: 'pointer',
  color: '#667085',
  display: 'inline-flex',
  alignItems: 'center',
};

const dropdownStyle: React.CSSProperties = {
  position: 'absolute',
  top: 'calc(100% + 4px)',
  left: 0,
  right: 0,
  border: '1px solid #EAECF0',
  borderRadius: 8,
  background: '#FFFFFF',
  boxShadow: '0 8px 20px rgba(16, 24, 40, 0.08)',
  zIndex: 20,
};

const searchStyle: React.CSSProperties = {
  width: '100%',
  border: 'none',
  borderBottom: '1px solid #EAECF0',
  outline: 'none',
  fontSize: 13,
  padding: '10px 12px',
  boxSizing: 'border-box',
};

const listStyle: React.CSSProperties = {
  maxHeight: 220,
  overflowY: 'auto',
};

const itemStyle: React.CSSProperties = {
  width: '100%',
  textAlign: 'left',
  border: 'none',
  borderBottom: '1px solid #F2F4F7',
  background: '#FFFFFF',
  cursor: 'pointer',
  padding: '8px 12px',
  display: 'flex',
  alignItems: 'center',
  gap: 10,
};

const itemTextWrapStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 2,
  minWidth: 0,
};

const selectedItemStyle: React.CSSProperties = {
  background: '#F9FAFB',
};

const emptyStyle: React.CSSProperties = {
  fontSize: 13,
  color: '#667085',
  padding: '12px',
  textAlign: 'center',
};
