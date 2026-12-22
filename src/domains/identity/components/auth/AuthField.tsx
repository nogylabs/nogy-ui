import type {ReactElement} from 'react';
import type {LucideIcon} from 'lucide-react';
import './auth-field.css';
interface AuthFieldProps {
  label: string;
  icon: LucideIcon;
  required?: boolean;
  multiline?: boolean;
  children: ReactElement;
}

export function AuthField({ label, icon: Icon, required, multiline, children }: AuthFieldProps) {
  return (
    <label className="ng-auth-field">
      <span className="ng-auth-field__label">
        {label}
        {required && <span className="ng-auth-field__required" aria-hidden="true">*</span>}
      </span>
      <span
        className={`ng-auth-field__control${multiline ? ' ng-auth-field__control--multiline' : ''}`}
        style={{ display: 'block' }}
      >
        <Icon size={16} className="ng-auth-field__icon" aria-hidden="true" />
        {children}
      </span>
    </label>
  );
}

