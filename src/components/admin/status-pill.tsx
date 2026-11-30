export function StatusPill({
  tone = "neutral",
  children,
}: {
  tone?: "neutral" | "success" | "danger" | "warn" | "accent";
  children: React.ReactNode;
}) {
  const tones = {
    neutral: "bg-surface text-ink-muted",
    success: "bg-accent-subtle text-ink",
    danger: "bg-[color-mix(in_srgb,var(--danger)_14%,transparent)] text-danger",
    warn: "bg-[color-mix(in_srgb,var(--accent)_18%,transparent)] text-ink",
    accent: "bg-accent text-accent-ink",
  } as const;
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${tones[tone]}`}>{children}</span>;
}
