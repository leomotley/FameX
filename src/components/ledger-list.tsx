import Link from "next/link";
import { formatDateTime, formatPence } from "@/lib/format";

export function LedgerList({
  entries,
  empty = "No balance activity yet.",
}: {
  entries: { id: string; amountPence: number; title: string; detail: string; href?: string; createdAt: Date }[];
  empty?: string;
}) {
  if (entries.length === 0) return <p className="mt-3 text-ink-muted">{empty}</p>;
  return (
    <div className="mt-4 grid gap-2">
      {entries.map((entry) => {
        const body = (
          <>
            <p className="truncate">{entry.title}</p>
            {entry.detail ? <p className="mt-1 truncate text-sm text-ink-muted">{entry.detail}</p> : null}
            <p className="mt-1 text-sm text-ink-muted">{formatDateTime(entry.createdAt)}</p>
          </>
        );
        return (
          <article key={entry.id} className="flex items-center justify-between gap-3 rounded-[16px] border border-line bg-surface px-4 py-3">
            {entry.href ? (
              <Link href={entry.href} className="min-w-0 flex-1 text-ink">
                {body}
              </Link>
            ) : (
              <div className="min-w-0 flex-1">{body}</div>
            )}
            <span className={`figure shrink-0 ${entry.amountPence < 0 ? "text-danger" : "text-accent-text"}`}>{formatPence(entry.amountPence)}</span>
          </article>
        );
      })}
    </div>
  );
}
