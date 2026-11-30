import Link from "next/link";

export function FilterTabs({
  items,
  current,
}: {
  items: { href: string; label: string; count?: number; value: string }[];
  current: string;
}) {
  return (
    <div className="mt-6 flex gap-1 overflow-x-auto border-b border-line [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      {items.map((item) => {
        const active = item.value === current;
        return (
          <Link
            key={item.value || "all"}
            href={item.href}
            className={`relative shrink-0 px-3 pb-3 pt-1 text-sm ${active ? "font-medium text-ink" : "text-ink-muted hover:text-ink"}`}
          >
            {item.label}
            {item.count != null ? <span className="ml-1 tabular-nums text-ink-muted">({item.count})</span> : null}
            {active ? <span aria-hidden className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-accent" /> : null}
          </Link>
        );
      })}
    </div>
  );
}
