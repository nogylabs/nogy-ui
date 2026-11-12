import { useEffect, useState } from 'react';
import {
  BRAND_LOGO_ATTR,
  brandMarkSrc,
  readBrandLogoPack,
  type BrandLogoPack,
} from '../theme/brandLogo';

type NogiraBrandMarkProps = {
  size?: number;
  borderRadius?: number;
};

/** Sidebar / header brand tile — light pack = black mark; default = white mark. */
export default function NogiraBrandMark({ size = 24, borderRadius = 6 }: NogiraBrandMarkProps) {
  const [pack, setPack] = useState<BrandLogoPack>(() =>
    typeof document !== 'undefined' ? readBrandLogoPack() : 'default',
  );

  useEffect(() => {
    const el = document.documentElement;
    const sync = () => setPack(readBrandLogoPack(el));
    sync();
    const mo = new MutationObserver(sync);
    mo.observe(el, { attributes: true, attributeFilter: [BRAND_LOGO_ATTR] });
    return () => mo.disconnect();
  }, []);

  return (
    <img
      src={brandMarkSrc(pack)}
      alt=""
      width={size}
      height={size}
      style={{
        width: size,
        height: size,
        borderRadius,
        display: 'block',
        flexShrink: 0,
      }}
    />
  );
}
