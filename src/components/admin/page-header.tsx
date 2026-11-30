import type { ReactNode } from "react";

export function PageHeader({
  title,
  count,
  actions,
  children,
}: {
  title: string;
  count?: number;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="h1">{title}</h1>
          {count != null ? (
            <span className="rounded-full bg-surface px-2.5 py-0.5 text-sm tabular-nums text-ink-muted">{count}</span>
          ) : null}
        </div>
        {children}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}
