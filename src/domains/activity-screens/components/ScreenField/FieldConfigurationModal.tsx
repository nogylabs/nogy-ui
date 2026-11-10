import { useState } from 'react';
import { X } from 'lucide-react';
import type { FieldDefinition, FieldConfiguration } from './SortableScreenField';

interface FieldConfigurationModalProps {
  field: FieldDefinition;
  configuration: FieldConfiguration;
  onSave: (config: FieldConfiguration) => void;
  onClose: () => void;
}

export default function FieldConfigurationModal({
  field,
  configuration,
  onSave,
  onClose,
}: FieldConfigurationModalProps) {
  const [config, setConfig] = useState<FieldConfiguration>(configuration);

  const handleSave = () => {
    onSave(config);
    onClose();
  };

  const renderDefaultValueInput = (field: FieldDefinition) => {
    switch (field.type) {
      case 'TEXT':
        return <input type="text" placeholder="Enter default value" value={config.defaultValue} onChange={(e) => setConfig({...config, defaultValue: e.target.value})} style={inputStyle} />;
      case 'SELECT':
        return <select value={config.defaultValue} onChange={(e) => setConfig({...config, defaultValue: e.target.value})} style={selectStyle}><option value="">Select option</option></select>;
      case 'DATE':
        return <input type="date" value={config.defaultValue} onChange={(e) => setConfig({...config, defaultValue: e.target.value})} style={inputStyle} />;
      default:
        return <input type="text" placeholder="Enter default value" value={config.defaultValue} onChange={(e) => setConfig({...config, defaultValue: e.target.value})} style={inputStyle} />;
    }
  };

  return (
    <div style={overlayStyle} onClick={onClose}>
      <div style={modalStyle} onClick={(e) => e.stopPropagation()}>
        <div style={modalHeaderStyle}>
          <h3 style={{ fontSize: 18, fontWeight: 600 }}>Configure {field.name}</h3>
          <button onClick={onClose} style={closeBtnStyle}>
            <X size={20} />
          </button>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
          <div>
            <h4 style={{ fontSize: 16, fontWeight: 600, color: '#111827', marginBottom: 16 }}>
              Creation Layout
            </h4>
            <div style={{ display: 'grid', gap: 16 }}>
              <div style={fieldStyle}>
                <label style={labelStyle}>Preloaded default value</label>
                {renderDefaultValueInput(field)}
              </div>
              <div style={fieldStyle}>
                <label style={labelStyle}>Required to</label>
                <select value={config.requiredTo} onChange={(e) => setConfig({...config, requiredTo: e.target.value as 'none' | 'everyone'})} style={selectStyle}>
                  <option value="none">None</option>
                  <option value="everyone">Everyone</option>
                </select>
              </div>
              <div style={fieldStyle}>
                <label style={labelStyle}>Hide to</label>
                <select value={config.hideToCreation} onChange={(e) => setConfig({...config, hideToCreation: e.target.value as 'none' | 'all'})} style={selectStyle}>
                  <option value="none">None</option>
                  <option value="all">All</option>
                </select>
              </div>
            </div>
          </div>

          <div style={{ height: 1, backgroundColor: '#EAECF0', margin: '8px 0' }} />

          <div>
            <h4 style={{ fontSize: 16, fontWeight: 600, color: '#111827', marginBottom: 16 }}>
              View Layout
            </h4>
            <div style={{ display: 'grid', gap: 16 }}>
              <div style={fieldStyle}>
                <label style={labelStyle}>Required to</label>
                <select value={config.requiredTo} onChange={(e) => setConfig({...config, requiredTo: e.target.value as 'none' | 'everyone'})} style={selectStyle}>
                  <option value="none">None</option>
                  <option value="everyone">Everyone</option>
                </select>
              </div>
              <div style={fieldStyle}>
                <label style={labelStyle}>Hide to</label>
                <select value={config.hideToView} onChange={(e) => setConfig({...config, hideToView: e.target.value as 'none' | 'all'})} style={selectStyle}>
                  <option value="none">None</option>
                  <option value="all">All</option>
                </select>
              </div>
              <div style={fieldStyle}>
                <label style={labelStyle}>Editable by</label>
                <select value={config.editableBy} onChange={(e) => setConfig({...config, editableBy: e.target.value as 'all' | 'none'})} style={selectStyle}>
                  <option value="all">All</option>
                  <option value="none">None</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 12, justifyContent: 'flex-end', marginTop: 24 }}>
          <button onClick={onClose} style={cancelBtnStyle}>Cancel</button>
          <button onClick={handleSave} style={saveBtnStyle}>Save Configuration</button>
        </div>
      </div>
    </div>
  );
}

const fieldStyle: React.CSSProperties = { display: 'flex', flexDirection: 'column', gap: 6 };
const labelStyle: React.CSSProperties = { fontSize: 14, fontWeight: 500, color: '#344054' };
const inputStyle: React.CSSProperties = { padding: '8px 12px', border: '1px solid #EAECF0', borderRadius: 6, fontSize: 14, outline: 'none' };
const selectStyle: React.CSSProperties = { width: '100%', padding: '8px 12px', border: '1px solid #EAECF0', borderRadius: 6, fontSize: 14, outline: 'none', background: 'var(--ng-surface-panel, #fff)' };
const overlayStyle: React.CSSProperties = { position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0, 0, 0, 0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 };
const modalStyle: React.CSSProperties = { background: 'var(--ng-surface-panel, #fff)', borderRadius: 12, padding: 24, width: '90%', maxWidth: 600, boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)' };
const modalHeaderStyle: React.CSSProperties = { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 };
const closeBtnStyle: React.CSSProperties = { background: 'none', border: 'none', cursor: 'pointer', padding: 4, color: '#667085', display: 'flex', alignItems: 'center' };
const cancelBtnStyle: React.CSSProperties = { padding: '8px 16px', border: '1px solid #EAECF0', borderRadius: 6, background: 'var(--ng-surface-panel, #fff)', color: '#344054', fontSize: 14, fontWeight: 500, cursor: 'pointer' };
const saveBtnStyle: React.CSSProperties = { padding: '8px 16px', border: 'none', borderRadius: 6, background: '#111827', color: '#fff', fontSize: 14, fontWeight: 500, cursor: 'pointer' };
