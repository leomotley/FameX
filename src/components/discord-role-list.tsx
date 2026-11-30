import { ROLE_MARKS } from "@/lib/loyalty-levels";
import { ThemeIcon } from "./theme-icon";

function markFor(name: string) {
  const key = name.toLowerCase();
  return ROLE_MARKS.find((mark) => mark.match === key || mark.name.toLowerCase() === key);
}

export function DiscordRoleList({ roles, boosting }: { roles: string; boosting: boolean }) {
  const names = [...new Set([...(boosting ? ["Server Booster"] : []), ...roles.split(",").map((role) => role.trim()).filter(Boolean)])];
  if (names.length === 0) return <span className="text-sm text-ink-muted">No Discord roles yet.</span>;
  const pills = names
    .map((name) => {
      const mark = markFor(name);
      return {
        name: mark?.name ?? name,
        color: mark?.color,
        colorLight: mark?.colorLight,
        colorTextLight: mark?.colorTextLight,
        icon: mark?.icon,
        iconLight: mark?.iconLight,
        rank: mark?.rank ?? -1,
      };
    })
    .sort((left, right) => right.rank - left.rank);
  return (
    <span className="flex flex-wrap gap-1.5">
      {pills.map((pill) =>
        pill.color ? (
          <span
            key={pill.name}
            className="fx-level inline-flex h-7 items-center gap-1.5 rounded-full border px-2 text-xs font-medium"
            style={{
              ["--level" as string]: pill.color,
              ["--level-light" as string]: pill.colorLight ?? pill.color,
              ["--level-text-light" as string]: pill.colorTextLight ?? pill.colorLight ?? pill.color,
              color: "var(--level-text)",
              borderColor: "color-mix(in srgb, var(--level-ink) 40%, transparent)",
              background: "var(--level-fill)",
            }}
          >
            {pill.icon ? <ThemeIcon dark={pill.icon} light={pill.iconLight} size={14} /> : null}
            {pill.name}
          </span>
        ) : (
          <span key={pill.name} className="inline-flex h-7 items-center rounded-full border border-line px-2 text-xs font-medium text-ink-muted">
            {pill.name}
          </span>
        ),
      )}
    </span>
  );
}
