export function Mark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <rect width="48" height="48" rx="14" fill="var(--accent)" />
      <polygon points="12.7,36.7 38.2,16.2 31.8,9.8 11.3,35.3" fill="var(--accent-ink)" />
      <polygon
        points="36.7,35.3 16.2,9.8 9.8,16.2 35.3,36.7"
        fill="var(--accent-ink)"
        stroke="var(--accent)"
        strokeWidth="4"
        strokeLinejoin="miter"
        paintOrder="stroke"
      />
    </svg>
  );
}

export function Logo({ height = 32, wordmark = true }: { height?: number; wordmark?: boolean }) {
  const showWord = wordmark && height >= 24;
  return (
    <span className="inline-flex items-center" style={{ gap: Math.round(height * 0.28) }}>
      <Mark size={height} />
      {showWord ? (
        <span className="font-display text-ink" style={{ fontWeight: 700, fontSize: Math.round(height * 0.82), letterSpacing: "-0.04em", lineHeight: 1 }}>
          FameX
        </span>
      ) : null}
    </span>
  );
}
