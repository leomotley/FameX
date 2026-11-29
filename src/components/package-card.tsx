import { cn } from "@/lib/utils";

export function PackageCard({
  pressed,
  badge,
  count,
  unit,
  meta,
  price,
  onClick,
  type = "button",
  compact = false,
}: {
  pressed: boolean;
  badge?: string;
  count: string;
  unit: string;
  meta: string;
  price: string;
  onClick?: () => void;
  type?: "button" | "submit";
  compact?: boolean;
}) {
  return (
    <button type={type} className={cn("fx-pack", compact && "!gap-2 !p-3")} aria-pressed={pressed} onClick={onClick}>
      {badge ? (
        <div className="fx-pack-top">
          <span className="fx-badge fx-badge-quiet">{badge}</span>
        </div>
      ) : null}
      <div>
        <div className={cn("fx-pack-count", compact && "text-[28px] leading-8")}>{count}</div>
        <div className="fx-pack-unit">{unit}</div>
      </div>
      <div className="fx-pack-meta">
        {meta ? <span>{meta}</span> : <span />}
        <span className="fx-pack-price">{price}</span>
      </div>
    </button>
  );
}
