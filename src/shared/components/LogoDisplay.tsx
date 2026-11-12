import { useEffect, useState } from 'react';
import NogiraBrandMark from './NogiraBrandMark';

interface LogoDisplayProps {
  className?: string;
  style?: React.CSSProperties;
  fallbackText?: string;
  maxWidth?: number;
  maxHeight?: number;
}

interface Logo {
  data: string;
  mimeType: string;
  fileName?: string;
}

type PublicBrand = {
  logo: Logo | null;
  applicationName: string;
};

function loadPublicBrand(): Promise<PublicBrand> {
  const fallback: PublicBrand = { logo: null, applicationName: 'NoGira' };
  const base = (window as { _env_?: { REACT_APP_API_BASE_URL?: string } })._env_?.REACT_APP_API_BASE_URL;
  return fetch(`${base}/api/system/settings/logo/public`, { credentials: 'include' })
    .then(async (response) => {
      const data = await response.json();
      return {
        logo: data.success && data.logo?.data ? data.logo : null,
        applicationName: typeof data.applicationName === 'string' && data.applicationName.trim()
          ? data.applicationName.trim()
          : 'NoGira',
      } satisfies PublicBrand;
    })
    .catch((error) => {
      console.error('Failed to fetch logo:', error);
      return fallback;
    });
}

export function usePublicBrand() {
  const [brand, setBrand] = useState<PublicBrand>({ logo: null, applicationName: 'NoGira' });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    void loadPublicBrand().then((next) => {
      if (!active) return;
      setBrand(next);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  return { ...brand, loading };
}

export function InstanceBrand({ size = 24 }: { size?: number }) {
  const { logo, applicationName, loading } = usePublicBrand();
  const name = loading ? '' : applicationName;
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 8,
        minWidth: 0,
        // NG-756-PX6 — inherit parent (sidebar shell-fg / mobile header-fg); never hardcode black
        color: 'inherit',
      }}
    >
      {logo?.data ? (
        <img src={logo.data} alt="" style={{ width: size, height: size, objectFit: 'contain', borderRadius: 6, flexShrink: 0 }} />
      ) : (
        <NogiraBrandMark size={size} borderRadius={6} />
      )}
      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: 600 }}>{name || 'NoGira'}</span>
    </span>
  );
}

export default function LogoDisplay({
  className,
  style,
  fallbackText,
  maxWidth = 200,
  maxHeight = 80,
}: LogoDisplayProps) {
  const { logo, applicationName, loading } = usePublicBrand();

  if (loading) {
    return null;
  }

  if (!logo?.data) {
    return (
      <div
        className={className}
        style={{
          ...style,
          fontSize: 24,
          fontWeight: 600,
          color: '#111827',
          textAlign: 'center',
        }}
      >
        {fallbackText || applicationName}
      </div>
    );
  }

  return (
    <img
      src={logo.data}
      alt={applicationName}
      className={className}
      style={{
        ...style,
        maxWidth,
        maxHeight,
        width: 'auto',
        height: 'auto',
        objectFit: 'contain',
      }}
    />
  );
}
