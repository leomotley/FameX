function axisMarks(count: number) {
  if (count <= 1) return [0];
  if (count <= 5) return Array.from({ length: count }, (_, index) => index);
  const step = count > 10 ? 4 : 3;
  const marks = [0];
  for (let index = step; index < count - 1; index += step) marks.push(index);
  marks.push(count - 1);
  return marks;
}

function placeLabel(index: number, count: number) {
  if (index === 0) return { left: 0 };
  if (index === count - 1) return { right: 0 };
  return { left: `${((index + 0.5) / count) * 100}%`, transform: "translateX(-50%)" };
}

function niceCeil(value: number) {
  if (value <= 1) return 1;
  const exp = 10 ** Math.floor(Math.log10(value));
  const fraction = value / exp;
  const nice = fraction <= 1 ? 1 : fraction <= 2 ? 2 : fraction <= 5 ? 5 : 10;
  return nice * exp;
}

export function Bars({
  title,
  rows,
  format = (value) => String(value),
  framed = true,
}: {
  title?: string;
  rows: { label: string; value: number }[];
  format?: (value: number) => string;
  framed?: boolean;
}) {
  const peak = Math.max(0, ...rows.map((row) => row.value));
  const integer = rows.every((row) => Number.isInteger(row.value));
  const top = niceCeil(peak);
  const mid = integer ? Math.floor(top / 2) : top / 2;
  const ticks = mid === 0 || mid === top ? [top, 0] : [top, mid, 0];
  const chart = (
    <div className="flex gap-2">
      <div className="flex h-40 w-14 shrink-0 flex-col justify-between text-right text-[10px] leading-none text-ink-muted">
        {ticks.map((tick) => (
          <span key={tick}>{format(tick)}</span>
        ))}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex h-40 items-end gap-1 border-b border-l border-line">
          {rows.map((row, index) => {
            const height = top === 0 ? 0 : (row.value / top) * 100;
            const align = index === 0 ? "left-0" : index === rows.length - 1 ? "right-0" : "left-1/2 -translate-x-1/2";
            return (
              <div key={row.label} tabIndex={0} className="group relative flex h-full min-w-0 flex-1 items-end outline-none">
                <span className={`pointer-events-none absolute top-1 z-20 hidden whitespace-nowrap rounded-[8px] bg-ink px-2 py-1 text-xs text-bg group-hover:block group-focus:block ${align}`}>
                  {row.label}
                  <span className="mx-1">·</span>
                  {format(row.value)}
                </span>
                {row.value > 0 ? <span className="block w-full rounded-t-[4px] bg-accent" style={{ height: `${height}%` }} /> : null}
              </div>
            );
          })}
        </div>
        <div className="relative mt-2 h-4">
          {axisMarks(rows.length).map((index) => (
            <span key={rows[index].label} className="absolute whitespace-nowrap text-[11px] text-ink-muted" style={placeLabel(index, rows.length)}>
              {rows[index].label}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
  if (!framed) {
    return (
      <div className="relative focus-within:z-10 hover:z-10">
        {title ? <h2 className="h3">{title}</h2> : null}
        <div className={title ? "mt-4" : undefined}>{chart}</div>
      </div>
    );
  }
  return (
    <article className="relative rounded-[16px] border border-line bg-surface p-4 focus-within:z-10 hover:z-10">
      {title ? <h2 className="h3">{title}</h2> : null}
      <div className={title ? "mt-4" : undefined}>{chart}</div>
    </article>
  );
}
