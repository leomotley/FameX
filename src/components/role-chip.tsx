import { ThemeIcon } from "./theme-icon";

export function RoleChip({
  role,
}: {
  role: { name: string; color: string; colorLight: string; colorTextLight: string; icon: string; iconLight: string };
}) {
  return (
    <span
      className="fx-level inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium"
      style={{
        ["--level" as string]: role.color,
        ["--level-light" as string]: role.colorLight,
        ["--level-text-light" as string]: role.colorTextLight,
        color: "var(--level-text)",
        borderColor: "color-mix(in srgb, var(--level-ink) 40%, transparent)",
        background: "var(--level-fill)",
      }}
    >
      <ThemeIcon dark={role.icon} light={role.iconLight} size={14} />
      {role.name}
    </span>
  );
}
