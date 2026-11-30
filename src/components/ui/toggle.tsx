"use client";

export function Toggle({
  name,
  label,
  detail,
  defaultChecked = false,
  checked,
  onChange,
  disabled = false,
}: {
  name?: string;
  label: string;
  detail?: string;
  defaultChecked?: boolean;
  checked?: boolean;
  onChange?: (checked: boolean) => void;
  disabled?: boolean;
}) {
  const controlled = checked !== undefined;
  return (
    <label className={`flex items-start justify-between gap-4 ${disabled ? "opacity-50" : ""}`}>
      <span className="min-w-0">
        <span className="block text-sm text-ink">{label}</span>
        {detail ? <span className="mt-0.5 block text-xs text-ink-muted">{detail}</span> : null}
      </span>
      <span className="relative inline-flex shrink-0">
        <input
          type="checkbox"
          name={name}
          className="peer sr-only"
          disabled={disabled}
          {...(controlled ? { checked, onChange: (event) => onChange?.(event.target.checked) } : { defaultChecked })}
        />
        <span className="h-6 w-11 rounded-full bg-line-strong transition-colors peer-checked:bg-accent peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--focus)] peer-disabled:cursor-not-allowed" />
        <span className="pointer-events-none absolute left-0.5 top-0.5 size-5 rounded-full bg-bg transition-transform peer-checked:translate-x-5" />
      </span>
    </label>
  );
}
