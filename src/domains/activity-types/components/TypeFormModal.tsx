import { useState } from 'react';
import { X, Search } from 'lucide-react';
import * as LucideIcons from 'lucide-react';
import IconPickerModal from './IconPickerModal';

const renderIcon = (iconName?: string, size = 18, color?: string) => {
  if (!iconName) return <span style={{ fontSize: size }}>📋</span>;
  const IconComponent = (LucideIcons as any)[iconName];
  if (!IconComponent) return <span style={{ fontSize: size }}>📋</span>;
  return <IconComponent size={size} color={color || 'currentColor'} />;
};

type ActivityType = {
  id: string;
  key: string;
  name: string;
  description?: string;
  icon?: string;
  color?: string;
  createdAt: string;
};

type TypeFormModalProps = {
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => void;
  activityType: ActivityType | null;
};

export default function TypeFormModal({ isOpen, onClose, onSaved, activityType }: TypeFormModalProps) {
  const [key, setKey] = useState(activityType?.key || '');
  const [name, setName] = useState(activityType?.name || '');
  const [description, setDescription] = useState(activityType?.description || '');
  const [icon, setIcon] = useState(activityType?.icon || '');
  const [color, setColor] = useState(activityType?.color || '#6B7280');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [iconPickerOpen, setIconPickerOpen] = useState(false);

  const handleIconSelect = (iconName: string) => {
    setIcon(iconName);
    setIconPickerOpen(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!key || !name) {
      setError('Key and name are required');
      return;
    }

    if (!/^[A-Z0-9_]+$/.test(key)) {
      setError('Key must be uppercase letters, numbers, and underscores only');
      return;
    }

    setLoading(true);

    try {
      const base = (window as any)._env_?.REACT_APP_API_BASE_URL;
      const url = activityType
        ? `${base}/api/workspace-settings/activity-types/${activityType.id}`
        : `${base}/api/workspace-settings/activity-types`;
      const method = activityType ? 'PATCH' : 'POST';

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ key, name, description, icon, color }),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        setError(data?.message || 'Failed to save activity type');
        setLoading(false);
        return;
      }

      onSaved();
    } catch (err) {
      setError('Network error. Please try again.');
      setLoading(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div style={overlayStyle} onClick={onClose}>
      <div style={{ ...modalStyle, maxWidth: 600 }} onClick={(e) => e.stopPropagation()}>
        <div style={headerStyle}>
          <h3 style={{ fontSize: 18, fontWeight: 600 }}>{activityType ? 'Edit' : 'Add'} Activity Type</h3>
          <button onClick={onClose} style={closeBtnStyle}>
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          {error && <div style={errorStyle}>{error}</div>}

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            <div>
              <label style={labelStyle}>Key *</label>
              <input
                type="text"
                value={key}
                onChange={(e) => setKey(e.target.value.toUpperCase())}
                placeholder="STORY"
                style={inputStyle}
                disabled={!!activityType}
                required
              />
              <p style={hintStyle}>Uppercase, numbers, underscores</p>
            </div>

            <div>
              <label style={labelStyle}>Name *</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Story"
                style={inputStyle}
                required
              />
            </div>
          </div>

          <div>
            <label style={labelStyle}>Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe this activity type..."
              style={{ ...inputStyle, minHeight: 80, fontFamily: 'inherit' }}
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '70% 30%', gap: 16 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ position: 'relative' }}>
                <label style={labelStyle}>Icon</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    onClick={() => setIconPickerOpen(!iconPickerOpen)}
                    style={iconSearchBtnStyle}
                    title="Select icon"
                  >
                    <Search size={16} />
                  </button>
                  <input
                    type="text"
                    value={icon}
                    readOnly
                    placeholder="Select an icon"
                    style={{ ...inputStyle, flex: 1, background: '#F9FAFB', cursor: 'default' }}
                  />
                </div>
              </div>

              <div>
                <label style={labelStyle}>Color</label>
                <input
                  type="color"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  style={{ ...inputStyle, height: 40 }}
                />
              </div>
            </div>

            <div>
              <label style={labelStyle}>Preview</label>
              <div style={previewBoxStyle}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 64, height: 64, borderRadius: 8, background: color }}>
                  {renderIcon(icon, 32, '#fff')}
                </div>
              </div>
            </div>
          </div>

          {iconPickerOpen && (
            <IconPickerModal
              selectedIcon={icon}
              onSelect={handleIconSelect}
              onClose={() => setIconPickerOpen(false)}
            />
          )}

          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end', marginTop: 8 }}>
            <button type="button" onClick={onClose} style={cancelBtnStyle} disabled={loading}>
              Cancel
            </button>
            <button type="submit" style={submitBtnStyle} disabled={loading}>
              {loading ? 'Saving...' : activityType ? 'Save Changes' : 'Create Type'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

const overlayStyle: React.CSSProperties = { position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0, 0, 0, 0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 2000 };
const modalStyle: React.CSSProperties = { background: 'var(--ng-surface-panel, #fff)', borderRadius: 12, padding: 24, width: '90%', maxWidth: 500, boxShadow: '0 10px 25px rgba(0, 0, 0, 0.2)' };
const headerStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 };
const closeBtnStyle: React.CSSProperties = { background: 'none', border: 'none', cursor: 'pointer', padding: 4, color: '#667085' };
const labelStyle: React.CSSProperties = { display: 'block', fontSize: 14, fontWeight: 500, marginBottom: 6, color: '#344054' };
const inputStyle: React.CSSProperties = { width: '100%', padding: '10px 12px', border: '1px solid #EAECF0', borderRadius: 8, fontSize: 14, outline: 'none' };
const hintStyle: React.CSSProperties = { fontSize: 12, color: '#667085', marginTop: 4 };
const cancelBtnStyle: React.CSSProperties = { padding: '10px 20px', border: '1px solid #EAECF0', borderRadius: 8, background: 'var(--ng-surface-panel, #fff)', color: '#344054', fontSize: 14, fontWeight: 500, cursor: 'pointer' };
const submitBtnStyle: React.CSSProperties = { padding: '10px 20px', border: 'none', borderRadius: 8, background: '#111827', color: '#fff', fontSize: 14, fontWeight: 500, cursor: 'pointer' };
const errorStyle: React.CSSProperties = { background: '#FEF3F2', color: '#B42318', padding: '10px 12px', borderRadius: 8, fontSize: 13 };
const iconSearchBtnStyle: React.CSSProperties = { padding: '10px 12px', border: '1px solid #EAECF0', borderRadius: 8, background: 'var(--ng-surface-panel, #fff)', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#667085' };
const previewBoxStyle: React.CSSProperties = { display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, background: '#F5F5F5', border: '1px solid #EAECF0', borderRadius: 8, minHeight: 120 };
