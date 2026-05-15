import type { CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { X } from 'lucide-react';
import type { ToastPayload, ToastVariant } from './toast-types';
import { dismissToast } from './toast-api';
import LucideGlyph from '../LucideGlyph';
import UserBadge from '../UserBadge';

/** Rich toast left rail: compact glyph (~activity table scale), not oversized hero icon. */
const RICH_RAIL_WIDTH_PX = 68;
const RICH_ICON_RING_PX = 44;
const RICH_ICON_SIZE_DEFAULT = 22;
const RICH_LAYOUT_MIN_HEIGHT_PX = 96;

const shellCompact: CSSProperties = {
  position: 'fixed',
  bottom: 24,
  left: 24,
  zIndex: 9999,
  maxWidth: 420,
  borderRadius: 10,
  padding: '10px 12px',
  fontSize: 13,
  boxShadow: '0 10px 30px rgba(0,0,0,0.18)',
  border: '1px solid',
};

const shellRich: CSSProperties = {
  position: 'fixed',
  bottom: 24,
  left: 24,
  zIndex: 9999,
  width: 350,
  maxWidth: 'calc(100vw - 48px)',
  borderRadius: 16,
  boxShadow: '0 12px 40px rgba(0,0,0,0.18)',
  border: '1px solid',
  overflow: 'hidden',
  backdropFilter: 'blur(10px)',
};

function variantStyle(v: ToastVariant): CSSProperties {
  switch (v) {
    case 'green':
      return {
        background: '#ECFDF3',
        borderColor: '#6EE7B7',
        color: '#065F46',
      };
    case 'red':
      return {
        background: '#FEF3F2',
        borderColor: '#FDA29B',
        color: '#B42318',
      };
    case 'blue':
      return {
        background: '#EFF8FF',
        borderColor: '#84CAFF',
        color: '#175CD3',
      };
    case 'yellow':
      return {
        background: '#FFFAEB',
        borderColor: '#FEC84B',
        color: '#B54708',
      };
    default:
      return { background: '#fff', borderColor: '#EAECF0', color: '#344054' };
  }
}

function railIconBg(v: ToastVariant): string {
  switch (v) {
    case 'green':
      return 'rgba(34, 197, 94, 0.12)';
    case 'red':
      return 'rgba(240, 68, 56, 0.12)';
    case 'blue':
      return 'rgba(21, 112, 239, 0.12)';
    case 'yellow':
      return 'rgba(245, 158, 11, 0.15)';
    default:
      return 'rgba(15, 23, 42, 0.08)';
  }
}

type ToastHostProps = {
  toast: ToastPayload | null;
};

function defaultIconName(variant: ToastVariant): string {
  if (variant === 'green') return 'CircleCheck';
  return 'Info';
}

export default function ToastHost({ toast }: ToastHostProps) {
  const navigate = useNavigate();

  if (!toast) return null;

  const rich =
    Boolean(toast.rich) &&
    Boolean(toast.title || toast.subtitle || toast.reporter || toast.icon);

  if (rich) {
    const iconName = toast.icon?.name || defaultIconName(toast.variant);
    const iconSize = toast.icon?.size ?? RICH_ICON_SIZE_DEFAULT;
    const vs = variantStyle(toast.variant);

    const clickable = Boolean(toast.navigateTo);

    const node = (
      <div style={{ ...shellRich, ...vs }} role="status" aria-live="polite">
        <div
          tabIndex={clickable ? 0 : undefined}
          aria-label={clickable ? 'Open activity' : undefined}
          title={clickable ? 'Open activity' : undefined}
          onClick={() => {
            if (toast.navigateTo) {
              navigate(toast.navigateTo);
              dismissToast();
            }
          }}
          onKeyDown={(e) => {
            if (!toast.navigateTo) return;
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              navigate(toast.navigateTo);
              dismissToast();
            }
          }}
          style={{
            display: 'flex',
            alignItems: 'stretch',
            minHeight: RICH_LAYOUT_MIN_HEIGHT_PX,
            cursor: clickable ? 'pointer' : undefined,
            outline: 'none',
          }}
        >
          <div
            style={{
              width: RICH_RAIL_WIDTH_PX,
              flexShrink: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              borderRight: '1px solid rgba(15, 23, 42, 0.08)',
              background: 'rgba(255,255,255,0.22)',
            }}
          >
            <div
              style={{
                width: RICH_ICON_RING_PX,
                height: RICH_ICON_RING_PX,
                borderRadius: 999,
                background: railIconBg(toast.variant),
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <LucideGlyph name={iconName} size={iconSize} color="currentColor" />
            </div>
          </div>

          <div style={{ flex: 1, minWidth: 0, padding: '18px 18px 14px', position: 'relative' }}>
            <button
              type="button"
              aria-label="Dismiss"
              onClick={(e) => {
                e.stopPropagation();
                dismissToast();
              }}
              style={{
                position: 'absolute',
                top: 14,
                right: 14,
                border: 'none',
                background: 'transparent',
                cursor: 'pointer',
                padding: 4,
                color: 'inherit',
                opacity: 0.65,
                zIndex: 2,
              }}
            >
              <X size={20} />
            </button>

            {toast.title ? (
              <div
                style={{
                  fontSize: 16,
                  fontWeight: 700,
                  marginBottom: 12,
                  paddingRight: 36,
                  lineHeight: 1.25,
                }}
              >
                {toast.title}
              </div>
            ) : null}

            {toast.subtitle ? (
              <div
                style={{
                  fontSize: 15,
                  fontWeight: 500,
                  color: '#4B5563',
                  marginBottom: 14,
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
                title={toast.subtitle}
              >
                {toast.subtitle}
              </div>
            ) : null}

            {toast.reporter && (toast.reporter.email || toast.reporter.fullName) ? (
              <div style={{ marginBottom: 6 }}>
                <UserBadge
                  email={toast.reporter.email || '—'}
                  fullName={toast.reporter.fullName}
                  userId={toast.reporter.id}
                  avatarFileId={toast.reporter.avatarFileId}
                  size={28}
                  textSize={14}
                  textColor="#374151"
                />
              </div>
            ) : null}

            {toast.action ? (
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    toast.action?.onClick();
                  }}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 10,
                    padding: '10px 16px',
                    borderRadius: 10,
                    border: '1px solid rgba(15, 23, 42, 0.12)',
                    background: 'rgba(255,255,255,0.65)',
                    color: 'inherit',
                    cursor: 'pointer',
                    fontSize: 14,
                    fontWeight: 700,
                  }}
                >
                  {toast.action.icon ? (
                    <LucideGlyph name={toast.action.icon} size={18} color="currentColor" />
                  ) : null}
                  {toast.action.label}
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    );

    return createPortal(node, document.body);
  }

  const body =
    toast.lines && toast.lines.length > 0 ? (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 0 }}>
        {toast.lines.map((line, i) => (
          <div
            key={i}
            style={{
              fontWeight: line.semibold ? 600 : 400,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              display: '-webkit-box',
              WebkitLineClamp: line.semibold ? 2 : 3,
              WebkitBoxOrient: 'vertical' as const,
              wordBreak: 'break-word',
            }}
          >
            {line.text}
          </div>
        ))}
      </div>
    ) : (
      <div style={{ wordBreak: 'break-word' }}>{toast.message || ''}</div>
    );

  const node = (
    <div style={{ ...shellCompact, ...variantStyle(toast.variant) }} role="status" aria-live="polite">
      <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          {toast.title ? (
            <div style={{ fontWeight: 600, marginBottom: 6, fontSize: 14 }}>{toast.title}</div>
          ) : null}
          {body}
          {toast.action ? (
            <button
              type="button"
              onClick={() => toast.action?.onClick()}
              style={{
                marginTop: 10,
                padding: '6px 10px',
                fontSize: 13,
                fontWeight: 600,
                borderRadius: 6,
                border: '1px solid rgba(0,0,0,0.12)',
                background: 'rgba(255,255,255,0.85)',
                cursor: 'pointer',
                color: 'inherit',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
              }}
            >
              {toast.action.icon ? <LucideGlyph name={toast.action.icon} size={16} color="currentColor" /> : null}
              {toast.action.label}
            </button>
          ) : null}
        </div>
        <button
          type="button"
          aria-label="Dismiss"
          onClick={() => dismissToast()}
          style={{
            border: 'none',
            background: 'transparent',
            cursor: 'pointer',
            padding: 2,
            color: 'inherit',
            opacity: 0.75,
            flexShrink: 0,
          }}
        >
          <X size={18} />
        </button>
      </div>
    </div>
  );

  return createPortal(node, document.body);
}
