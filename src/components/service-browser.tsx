"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, CircleMinus, RefreshCw } from "lucide-react";
import { compareCatalogue, comparePlatforms, serviceHeadings } from "@/lib/catalogue-name";
import { formatCount, formatPence } from "@/lib/format";
import type { ServiceView } from "@/lib/service-view";
import { FilterMenu } from "./filter-menu";
import { OrderDialog } from "./order-dialog";
import { PlatformIcon } from "./platform-icon";
import { Tip } from "./tip";
import { TextInput } from "./ui/field";

const groupedTypes = [
  ["followers", "Followers"],
  ["likes", "Likes"],
  ["views", "Views"],
] as const;

function offeringMatches(offering: string, selected: string) {
  if (selected === "all") return true;
  const wanted = selected.toLowerCase();
  if (wanted === "followers" || wanted === "likes" || wanted === "views") {
    const value = offering.toLowerCase();
    return value === wanted || value.endsWith(` ${wanted}`);
  }
  return offering === selected;
}

function typeOptions(offerings: string[], allLabel: string) {
  const grouped = new Set<string>(["followers", "likes", "views"]);
  return [
    { value: "all", label: allLabel },
    ...groupedTypes.map(([value, label]) => ({ value, label })),
    ...offerings.filter((item) => !grouped.has(item.toLowerCase())).map((item) => ({ value: item, label: item })),
  ];
}

export function ServiceBrowser({
  services,
  signedIn,
  balancePence = 0,
  errors = {},
  methods = [],
  links = [],
  initialServiceId,
  initialType,
  labels,
}: {
  services: ServiceView[];
  signedIn: boolean;
  balancePence?: number;
  errors?: Record<string, string>;
  methods?: { id: string; name: string; instructions?: string; provider?: string; minPence: number; maxPence: number; feeFixedPence?: number; feeVariableBps?: number }[];
  links?: string[];
  initialServiceId?: string;
  initialType?: string;
  labels: {
    search: string;
    all: string;
    platform: string;
    type: string;
    allPlatforms: string;
    allTypes: string;
    category: string;
    empty: string;
    perThousand: string;
    min: string;
    max: string;
    refill: string;
    cancel: string;
    yes: string;
    no: string;
    order: string;
  };
}) {
  const [query, setQuery] = useState("");
  const [platform, setPlatform] = useState("all");
  const [offering, setOffering] = useState(initialType === "followers" || initialType === "likes" || initialType === "views" ? initialType : "all");
  const [buying, setBuying] = useState<ServiceView | null>(services.find((service) => service.id === initialServiceId) ?? null);
  const [page, setPage] = useState(0);
  const platforms = useMemo(
    () =>
      [...new Set(services.map((service) => service.platform))].sort(comparePlatforms),
    [services],
  );
  const offerings = useMemo(() => [...new Set(services.map((service) => service.offering))].sort((a, b) => a.localeCompare(b, "en-GB")), [services]);
  const visible = useMemo(
    () =>
      services
        .filter((service) => {
          if (platform !== "all" && service.platform !== platform) return false;
          if (!offeringMatches(service.offering, offering)) return false;
          const needle = query.trim().toLowerCase();
          return !needle || `${service.name} ${service.detail} ${service.platform} ${service.offering}`.toLowerCase().includes(needle);
        })
        .sort(compareCatalogue),
    [offering, platform, query, services],
  );
  const pageSize = 8;
  const pages = Math.max(1, Math.ceil(visible.length / pageSize));
  const safePage = Math.min(page, pages - 1);
  const pageItems = visible.slice(safePage * pageSize, safePage * pageSize + pageSize);
  const headings = useMemo(() => {
    const labels = serviceHeadings(visible);
    return new Map(visible.map((item, index) => [item.id, labels[index]]));
  }, [visible]);

  return (
    <div className="grid min-w-0 max-w-full grid-cols-1 gap-6">
      <div className="flex items-center gap-2">
        <TextInput value={query} onChange={(event) => { setQuery(event.target.value); setPage(0); }} placeholder={labels.search} aria-label={labels.search} />
        <FilterMenu
          label="Filters"
          groups={[
            { id: "platform", title: labels.platform, value: platform, onChange: (value) => { setPlatform(value); setPage(0); }, options: [{ value: "all", label: labels.allPlatforms }, ...platforms.map((item) => ({ value: item, label: item, icon: item }))] },
            { id: "type", title: labels.type, value: offering, onChange: (value) => { setOffering(value); setPage(0); }, options: typeOptions(offerings, labels.allTypes) },
          ]}
        />
      </div>
      {visible.length === 0 ? <p className="text-ink-muted">{labels.empty}</p> : null}
      <div className="grid min-w-0 gap-3">
        {pageItems.map((service) => {
          const destination = `/new-order?service=${service.id}`;
          const href = `/sign-in?next=${encodeURIComponent(destination)}`;
          const order = signedIn ? (
            <button type="button" className="fx-btn fx-btn-primary w-full shrink-0 md:w-auto" onClick={() => setBuying(service)}>
              {labels.order}
            </button>
          ) : (
            <Link href={href} className="fx-btn fx-btn-primary w-full shrink-0 md:w-auto">
              {labels.order}
            </Link>
          );
          return (
            <article key={service.id} className="min-w-0 overflow-hidden rounded-[18px] border border-line bg-surface px-4 py-4 md:flex md:flex-wrap md:items-center md:justify-between md:gap-x-6 md:gap-y-4 sm:px-5">
              <div className="min-w-0 md:flex-1">
                <div className="flex min-w-0 items-start justify-between gap-3">
                  <div className="flex min-w-0 flex-1 items-start gap-2">
                    <PlatformIcon name={service.platform} />
                    <span className="flex min-w-0 flex-wrap items-baseline gap-x-2">
                      <h2 className="text-base font-semibold leading-snug [overflow-wrap:anywhere]">{headings.get(service.id) ?? service.name}</h2>
                      <span className="text-sm text-ink-muted">#{service.providerServiceId}</span>
                    </span>
                  </div>
                  <div className="shrink-0 text-right md:hidden">
                    <div className="text-base font-semibold tabular-nums">{formatPence(service.ratePence)}</div>
                    <div className="text-xs text-ink-muted">{labels.perThousand}</div>
                  </div>
                </div>
                {service.detail ? <p className="mt-2 text-sm text-ink-muted [overflow-wrap:anywhere]">{service.detail}</p> : null}
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3 md:hidden">
                <Tip label={`${labels.min}: ${formatCount(service.min)}`}>
                  <ArrowDown size={16} strokeWidth={1.5} aria-hidden />
                  <span className="text-sm font-medium tabular-nums text-ink">{formatCount(service.min)}</span>
                </Tip>
                <Tip label={`${labels.max}: ${formatCount(service.max)}`}>
                  <ArrowUp size={16} strokeWidth={1.5} aria-hidden />
                  <span className="text-sm font-medium tabular-nums text-ink">{formatCount(service.max)}</span>
                </Tip>
                <Tip label={`${labels.refill}: ${service.refill ? labels.yes : labels.no}`}>
                  <RefreshCw size={16} strokeWidth={1.5} aria-hidden />
                  <span className="text-sm">{service.refill ? labels.yes : labels.no}</span>
                </Tip>
                <Tip label={`${labels.cancel}: ${service.cancel ? labels.yes : labels.no}`}>
                  <CircleMinus size={16} strokeWidth={1.5} aria-hidden />
                  <span className="text-sm">{service.cancel ? labels.yes : labels.no}</span>
                </Tip>
              </div>
              <div className="mt-4 md:hidden">{order}</div>
              <div className="hidden w-full flex-wrap items-center justify-between gap-x-5 gap-y-3 md:flex md:ml-auto md:w-auto md:flex-nowrap md:justify-end md:gap-8">
                <div>
                  <Tip label={`${labels.min}: ${formatCount(service.min)}`}>
                    <ArrowDown size={16} strokeWidth={1.5} aria-hidden />
                    <span className="text-sm font-medium tabular-nums text-ink">{formatCount(service.min)}</span>
                  </Tip>
                  <p className="mt-1">
                    <Tip label={`${labels.refill}: ${service.refill ? labels.yes : labels.no}`}>
                      <RefreshCw size={16} strokeWidth={1.5} aria-hidden />
                      <span className="text-sm">{service.refill ? labels.yes : labels.no}</span>
                    </Tip>
                  </p>
                </div>
                <div>
                  <Tip label={`${labels.max}: ${formatCount(service.max)}`}>
                    <ArrowUp size={16} strokeWidth={1.5} aria-hidden />
                    <span className="text-sm font-medium tabular-nums text-ink">{formatCount(service.max)}</span>
                  </Tip>
                  <p className="mt-1">
                    <Tip label={`${labels.cancel}: ${service.cancel ? labels.yes : labels.no}`}>
                      <CircleMinus size={16} strokeWidth={1.5} aria-hidden />
                      <span className="text-sm">{service.cancel ? labels.yes : labels.no}</span>
                    </Tip>
                  </p>
                </div>
                <div className="text-center">
                  <div className="text-base font-semibold tabular-nums">{formatPence(service.ratePence)}</div>
                  <div className="text-sm text-ink-muted">{labels.perThousand}</div>
                </div>
                {order}
              </div>
            </article>
          );
        })}
      </div>
      {pages > 1 ? (
        <div className="flex items-center justify-between gap-3">
          <button type="button" className="fx-btn fx-btn-outline fx-btn-sm" disabled={safePage === 0} onClick={() => setPage(safePage - 1)}>
            Previous
          </button>
          <span className="text-sm text-ink-muted">
            {safePage + 1} of {pages}
          </span>
          <button type="button" className="fx-btn fx-btn-outline fx-btn-sm" disabled={safePage >= pages - 1} onClick={() => setPage(safePage + 1)}>
            Next
          </button>
        </div>
      ) : null}
      {buying ? <OrderDialog service={buying} balancePence={balancePence} errors={errors} methods={methods} links={links} onClose={() => setBuying(null)} /> : null}
    </div>
  );
}

