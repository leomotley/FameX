"use client";

import { useMemo, useRef, useState } from "react";
import { ChevronRight, X } from "lucide-react";
import { StatusPill } from "@/components/admin/status-pill";
import { Toggle } from "@/components/ui/toggle";
import { setServiceEnabledAction, setServiceFeaturedAction, updateServiceAction } from "@/lib/actions/admin";
import { formatCount, formatRatePence, parsePoundsToPence } from "@/lib/format";
import { listRatePence } from "@/lib/money";

export type ServiceRow = {
  id: string;
  providerServiceId: number;
  name: string;
  nameOverride: string;
  placeholderName: string;
  platformOverride: string;
  offeringOverride: string;
  placeholderPlatform: string;
  placeholderOffering: string;
  category: string;
  categoryLabel: string;
  description: string;
  providerMin: number;
  providerMax: number;
  providerRateUsdMicros: number;
  ratePence: number;
  rateOverride: string;
  enabled: boolean;
  available: boolean;
  featured: boolean;
  featuredSort: number;
  averageTime: string | null;
};

export function ServicesBoard({
  services,
  pricing,
  labels,
}: {
  services: ServiceRow[];
  pricing: { usdToGbpMicros: number; markupBps: number };
  labels: {
    displayName: string;
    description: string;
    customRate: string;
    customRateHelp: string;
    enabled: string;
    save: string;
  };
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const current = useMemo(() => services.find((service) => service.id === editing) ?? null, [editing, services]);

  return (
    <>
      <div className="mt-4 overflow-x-auto rounded-[16px] border border-line">
        <table className="w-full min-w-[64rem] text-left text-sm">
          <thead className="border-b border-line bg-surface text-ink-muted">
            <tr>
              <th className="px-3 py-3 font-medium">Service</th>
              <th className="px-3 py-3 font-medium text-right">Rate per 1,000</th>
              <th className="px-3 py-3 font-medium text-right">Limits</th>
              <th className="px-3 py-3 font-medium">On FameX</th>
              <th className="px-3 py-3 font-medium">Enabled</th>
              <th className="px-3 py-3 font-medium">Status</th>
              <th className="px-3 py-3 font-medium text-right">
                <span className="sr-only">Edit</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {services.map((service) => (
              <tr key={service.id} className="border-b border-line last:border-0 hover:bg-surface/70">
                <td className="px-3 py-3">
                  <p className="font-medium text-ink">{service.name}</p>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    {service.providerServiceId} · {service.categoryLabel}
                    {service.averageTime ? ` · Avg ${service.averageTime}` : ""}
                  </p>
                </td>
                <td className="px-3 py-3 text-right tabular-nums">
                  <span className="figure">{formatRatePence(service.ratePence)}</span>
                </td>
                <td className="px-3 py-3 text-right tabular-nums text-ink-muted">
                  {formatCount(service.providerMin)} – {formatCount(service.providerMax)}
                </td>
                <td className="px-3 py-3">
                  <FeaturedToggle id={service.id} featured={service.featured} />
                </td>
                <td className="px-3 py-3">
                  <VisibleToggle id={service.id} enabled={service.enabled} />
                </td>
                <td className="px-3 py-3">
                  <StatusPill tone={service.available ? "success" : "danger"}>
                    {service.available ? "Available" : "Unavailable"}
                  </StatusPill>
                </td>
                <td className="px-3 py-3">
                  <div className="flex justify-end">
                    <button
                      type="button"
                      className="fx-icon-btn"
                      aria-label={`Edit ${service.name}`}
                      onClick={() => setEditing(service.id)}
                    >
                      <ChevronRight size={16} strokeWidth={1.5} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-sm text-ink-muted">Turn on FameX to sell a service. Unavailable provider services cannot be sold.</p>

      {current ? (
        <ServiceEditDrawer
          service={current}
          pricing={pricing}
          labels={labels}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </>
  );
}

function VisibleToggle({ id, enabled }: { id: string; enabled: boolean }) {
  const formRef = useRef<HTMLFormElement>(null);
  return (
    <form ref={formRef} action={setServiceEnabledAction}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="enabled" value={enabled ? "0" : "1"} />
      <div className="[&>label]:justify-end [&>label>span:first-child]:sr-only">
        <Toggle label="Enabled" checked={enabled} onChange={() => formRef.current?.requestSubmit()} />
      </div>
    </form>
  );
}

function FeaturedToggle({ id, featured }: { id: string; featured: boolean }) {
  const formRef = useRef<HTMLFormElement>(null);
  return (
    <form ref={formRef} action={setServiceFeaturedAction}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="featured" value={featured ? "0" : "1"} />
      <div className="[&>label]:justify-end [&>label>span:first-child]:sr-only">
        <Toggle label="On FameX" checked={featured} onChange={() => formRef.current?.requestSubmit()} />
      </div>
    </form>
  );
}

export function ServiceEditDrawer({
  service,
  pricing,
  labels,
  onClose,
}: {
  service: ServiceRow;
  pricing: { usdToGbpMicros: number; markupBps: number };
  labels: {
    displayName: string;
    description: string;
    customRate: string;
    customRateHelp: string;
    enabled: string;
    save: string;
  };
  onClose: () => void;
}) {
  const [rate, setRate] = useState(service.rateOverride);
  const [visible, setVisible] = useState(service.enabled);
  const [onFamex, setOnFamex] = useState(service.featured);

  const previewPence = useMemo(() => {
    const override = rate.trim() ? parsePoundsToPence(rate) : null;
    if (rate.trim() && override == null) return service.ratePence;
    return listRatePence(
      { providerRateUsdMicros: service.providerRateUsdMicros, rateOverridePence: override },
      pricing,
      0,
    );
  }, [rate, pricing, service.providerRateUsdMicros, service.ratePence]);

  const providerRateUsd = service.providerRateUsdMicros / 1_000_000;
  const providerRateLabel = `$${providerRateUsd.toFixed(4).replace(/0+$/, "").replace(/\.$/, "") || "0"}`;

  return (
    <div className="fixed inset-0 z-[80]">
      <button type="button" className="absolute inset-0 bg-black/50" aria-label="Close" onClick={onClose} />
      <div className="absolute inset-y-0 right-0 w-full max-w-md overflow-y-auto border-l border-line bg-bg p-5 shadow-[0_12px_40px_rgba(0,0,0,0.18)]">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="h2">Edit service</h2>
          <button type="button" className="fx-icon-btn" aria-label="Close" onClick={onClose}>
            <X size={16} strokeWidth={1.5} />
          </button>
        </div>

        <div className="mb-4 grid gap-2 rounded-[16px] border border-line bg-surface p-3 text-sm">
          <Stat label="Provider number" value={String(service.providerServiceId)} />
          <Stat label="Limits" value={`${formatCount(service.providerMin)} – ${formatCount(service.providerMax)}`} />
          <Stat label="Provider rate" value={`${providerRateLabel} per 1,000`} />
          <Stat label="Average time" value={service.averageTime ?? "No data"} />
        </div>

        <form action={updateServiceAction} className="grid gap-3">
          <input type="hidden" name="id" value={service.id} />
          <label className="fx-field">
            <span className="fx-label">{labels.displayName}</span>
            <input className="fx-input" name="name" defaultValue={service.nameOverride} placeholder={service.placeholderName} />
          </label>
          <label className="fx-field">
            <span className="fx-label">Platform</span>
            <input className="fx-input" name="platform" defaultValue={service.platformOverride} placeholder={service.placeholderPlatform} />
          </label>
          <label className="fx-field">
            <span className="fx-label">Offering</span>
            <input className="fx-input" name="offering" defaultValue={service.offeringOverride} placeholder={service.placeholderOffering} />
          </label>
          <label className="fx-field">
            <span className="fx-label">{labels.description}</span>
            <textarea className="fx-input h-auto min-h-20 py-3" name="description" defaultValue={service.description} />
          </label>
          <label className="fx-field">
            <span className="fx-label">Category label</span>
            <input className="fx-input" name="categoryLabel" defaultValue={service.categoryLabel} />
          </label>
          <label className="fx-field">
            <span className="fx-label">{labels.customRate}</span>
            <span className="fx-help">{labels.customRateHelp}</span>
            <input
              className="fx-input"
              name="rate"
              inputMode="decimal"
              value={rate}
              placeholder="Uses FX and markup"
              onChange={(event) => setRate(event.target.value)}
            />
          </label>
          <p className="rounded-[16px] border border-line bg-surface px-3 py-2 text-sm text-ink-muted">
            Price preview: <span className="figure text-ink">{formatRatePence(previewPence)}</span> per 1,000
          </p>
          <label className="fx-field">
            <span className="fx-label">FameX sort order</span>
            <span className="fx-help">Lower numbers appear first on the storefront.</span>
            <input className="fx-input" name="featuredSort" inputMode="numeric" defaultValue={service.featuredSort} />
          </label>
          <Toggle name="featured" label="On FameX" detail="Show this service to customers." checked={onFamex} onChange={setOnFamex} />
          <Toggle name="enabled" label={labels.enabled} checked={visible} onChange={setVisible} disabled={!service.available && !visible} />
          {!service.available ? (
            <p className="text-sm text-ink-muted">This service is unavailable at the provider, so customers cannot buy it.</p>
          ) : null}
          <div className="mt-2 flex flex-wrap gap-2">
            <button type="button" className="fx-btn fx-btn-outline" onClick={onClose}>
              Cancel
            </button>
            <button className="fx-btn fx-btn-primary" type="submit">
              Save changes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <span className="text-ink-muted">{label}</span>
      <span className="tabular-nums text-ink">{value}</span>
    </div>
  );
}
