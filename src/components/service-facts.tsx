import { ArrowDown, ArrowUp, CircleMinus, RefreshCw } from "lucide-react";
import { formatCount } from "@/lib/format";
import { Tip } from "./tip";

export function ServiceFacts({
  min,
  max,
  refill,
  cancel,
  labels,
}: {
  min: number;
  max: number;
  refill: boolean;
  cancel: boolean;
  labels: { min: string; max: string; refill: string; cancel: string; yes: string; no: string };
}) {
  return (
    <ul className="flex flex-wrap gap-4 text-sm">
      <Fact label={labels.min} value={formatCount(min)}>
        <ArrowDown size={16} strokeWidth={1.5} />
      </Fact>
      <Fact label={labels.max} value={formatCount(max)}>
        <ArrowUp size={16} strokeWidth={1.5} />
      </Fact>
      <Fact label={labels.refill} value={refill ? labels.yes : labels.no}>
        <RefreshCw size={16} strokeWidth={1.5} />
      </Fact>
      <Fact label={labels.cancel} value={cancel ? labels.yes : labels.no}>
        <CircleMinus size={16} strokeWidth={1.5} />
      </Fact>
    </ul>
  );
}

function Fact({ label, value, children }: { label: string; value: string; children: React.ReactNode }) {
  return (
    <li>
      <Tip label={`${label}: ${value}`}>
        <span className="text-ink-muted">{children}</span>
        <span className="figure text-ink">{value}</span>
      </Tip>
    </li>
  );
}
