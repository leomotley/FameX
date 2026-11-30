import { ROLE_MARKS } from "@/lib/loyalty-levels";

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
      return { name: mark?.name ?? name, color: mark?.color, icon: mark?.icon, rank: mark?.rank ?? -1 };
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
              color: "var(--level-ink)",
              borderColor: "color-mix(in srgb, var(--level-ink) 40%, transparent)",
              background: "var(--level-fill)",
            }}
          >
            {pill.icon ? <img src={pill.icon} alt="" width={14} height={14} className="size-3.5" /> : null}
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
