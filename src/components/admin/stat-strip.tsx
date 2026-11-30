export function StatStrip({ items }: { items: { label: string; value: string; mono?: boolean }[] }) {
  return (
    <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
      {items.map((item) => (
        <div key={item.label} className="rounded-[16px] border border-line bg-surface px-4 py-3">
          <p className="text-xs text-ink-muted">{item.label}</p>
          <p className={`mt-1 text-lg ${item.mono ? "figure" : "font-medium"}`}>{item.value}</p>
        </div>
      ))}
    </div>
  );
}
