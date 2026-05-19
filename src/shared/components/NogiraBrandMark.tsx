type NogiraBrandMarkProps = {
  size?: number;
  borderRadius?: number;
};

/** Sidebar / header brand tile — uses the same pack as `/favicon-32x32.png`. */
export default function NogiraBrandMark({ size = 24, borderRadius = 6 }: NogiraBrandMarkProps) {
  return (
    <img
      src="/favicon-32x32.png"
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
