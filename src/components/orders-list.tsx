"use client";

import { useState } from "react";
import { Copy, ExternalLink, RotateCcw } from "lucide-react";
import { RowActions } from "./admin/row-actions";
import { OrderDialog } from "./order-dialog";
import { PlatformIcon } from "./platform-icon";
import type { ServiceView } from "@/lib/service-view";

export function OrdersList({
  orders,
  services,
  balancePence,
  methods,
  links,
  errors,
}: {
  orders: {
    id: string;
    number: number;
    name: string;
    platform: string;
    providerServiceId: number;
    charge: string;
    meta: string;
    serviceId: string | null;
    link: string;
    selected: boolean;
  }[];
  services: ServiceView[];
  balancePence: number;
  methods: { id: string; name: string; instructions?: string; provider?: string; minPence: number; maxPence: number; feeFixedPence?: number; feeVariableBps?: number }[];
  links: string[];
  errors: Record<string, string>;
}) {
  const [buying, setBuying] = useState<ServiceView | null>(null);
  const [seed, setSeed] = useState<string[]>([]);
  const byId = new Map(services.map((service) => [service.id, service]));
  function open(serviceId: string | null, link: string) {
    const service = serviceId ? byId.get(serviceId) : undefined;
    if (!service) return;
    setSeed(link ? [link, ...links] : links);
    setBuying(service);
  }
  return (
    <>
      {orders.map((order) => (
        <RowActions
          key={order.id}
          href={order.serviceId ? undefined : `/orders?order=${order.number}`}
          onActivate={order.serviceId ? () => open(order.serviceId, order.link) : undefined}
          label={`Actions for order ${order.number}`}
          className={order.selected ? "border-accent bg-accent-subtle" : ""}
          items={[
            ...(order.serviceId ? [{ label: "Order again", icon: <RotateCcw size={16} strokeWidth={1.5} />, onSelect: () => open(order.serviceId, order.link) }] : []),
            { label: "Open", icon: <ExternalLink size={16} strokeWidth={1.5} />, href: `/orders?order=${order.number}` },
            { label: "Copy link", icon: <Copy size={16} strokeWidth={1.5} />, copy: order.link },
            { label: "Copy service ID", icon: <Copy size={16} strokeWidth={1.5} />, copy: String(order.providerServiceId) },
          ]}
        >
          <div className="flex items-start justify-between gap-3">
            <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
              <PlatformIcon name={order.platform} />
              <span>{order.name}</span>
              <span className="figure text-ink-muted">#{order.providerServiceId}</span>
            </span>
            <span className="figure shrink-0">{order.charge}</span>
          </div>
          <p className="mt-2 text-sm text-ink-muted">{order.meta}</p>
        </RowActions>
      ))}
      {buying ? (
        <OrderDialog key={buying.id} service={buying} balancePence={balancePence} errors={errors} methods={methods} links={seed} onClose={() => setBuying(null)} />
      ) : null}
    </>
  );
}
