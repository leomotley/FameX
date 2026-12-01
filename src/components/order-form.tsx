"use client";

import { useActionState, useMemo, useState } from "react";
import { useFormStatus } from "react-dom";
import { ArrowDown, ArrowUp, CircleMinus, Clock3, RefreshCw } from "lucide-react";
import { placeOrderAction, type OrderState } from "@/lib/actions/orders";
import { serviceHeadings } from "@/lib/catalogue-name";
import { useFormTone } from "./claim-fx";
import { useLoyalty } from "./loyalty-context";
import { useTopUp } from "./top-up";
import { FilterMenu } from "./filter-menu";
import { Tip } from "./tip";
import { PlatformIcon } from "./platform-icon";
import { Field, TextArea, TextInput } from "./ui/field";
import { compareCatalogue, comparePlatforms } from "@/lib/catalogue-name";
import { chargeForQuantity } from "@/lib/money";
import { linesOf, quantityPresets, type OrderKind } from "@/lib/order-kind";
import { formatCount, formatPence, safeInt } from "@/lib/format";
import type { ServiceView } from "@/lib/service-view";
import { QuantityInput } from "./quantity-input";

const copy = {
  search: "Search by name",
  link: "Link",
  linkHelp: "Paste the full link, starting with https://",
  quantity: "Quantity",
  custom: "Custom quantity",
  comments: "Comments",
  commentsHelp: "One comment on each line.",
  usernames: "Usernames",
  usernamesHelp: "One username on each line.",
  username: "Username",
  answer: "Answer number",
  groups: "Groups",
  groupsHelp: "One group on each line.",

  min: "Minimum",
  max: "Maximum",
  posts: "New posts",
  oldPosts: "Existing posts",
  delay: "Delay",
  expiry: "Expiry",
  expiryHelp: "Optional. Use day/month/year, for example 29/11/2026.",
  drip: "Drip-feed",
  runs: "Runs",
  interval: "Interval in minutes",
  charge: "Charge",
  balance: "Balance",
  submit: "Place order",
  platform: "Platform",
  type: "Type",
  average: "Average time",
  allPlatforms: "All platforms",
  allTypes: "All types",
  allAverages: "Any average",
  under15: "Under 15 minutes",
  underHour: "Under 1 hour",
  underSixHours: "Under 6 hours",
  sixHoursPlus: "6 hours or more",
  noAverage: "No average yet",
  subscriptionNote: "You're charged for the maximum on each post included. If you don't set a post limit, this charge covers one post.",
  minutes: "minutes",
};

const AVERAGE_FILTERS = [
  { value: "all", label: copy.allAverages },
  { value: "under15", label: copy.under15 },
  { value: "under60", label: copy.underHour },
  { value: "under360", label: copy.underSixHours },
  { value: "slow", label: copy.sixHoursPlus },
  { value: "unknown", label: copy.noAverage },
] as const;

function matchesAverageFilter(averageMs: number | null, filter: string) {
  if (filter === "all") return true;
  if (filter === "unknown") return averageMs == null;
  if (averageMs == null) return false;
  const minutes = averageMs / 60_000;
  if (filter === "under15") return minutes < 15;
  if (filter === "under60") return minutes < 60;
  if (filter === "under360") return minutes < 360;
  if (filter === "slow") return minutes >= 360;
  return true;
}

function Submit({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button className="fx-btn fx-btn-primary w-full" type="submit" disabled={pending}>
      {pending ? "…" : label}
    </button>
  );
}

export function OrderForm({
  services,
  balancePence,
  errors,
  initialServiceId,
  discountLabel = "",
}: {
  services: ServiceView[];
  balancePence: number;
  errors: Record<string, string>;
  initialServiceId?: string;
  discountLabel?: string;
}) {
  const [state, formAction] = useActionState(placeOrderAction, {} as OrderState);
  const loyalty = useLoyalty();
  const [query, setQuery] = useState("");
  const [platform, setPlatform] = useState("all");
  const [offering, setOffering] = useState("all");
  const [average, setAverage] = useState("all");
  const opening = services.find((item) => item.id === initialServiceId) ?? services[0];
  const openingPresets = opening ? quantityPresets(Math.max(opening.min, 1), Math.max(opening.max, opening.min), opening.ratePence) : [];
  const [serviceId, setServiceId] = useState(opening?.id ?? "");
  const [quantity, setQuantity] = useState(
    opening && (opening.kind === "comments" || opening.kind === "mentions" || opening.kind === "invites") ? 0 : (openingPresets[0] ?? 0),
  );
  const [min, setMin] = useState(opening?.min || 100);
  const [max, setMax] = useState(opening?.max || 100);
  const [posts, setPosts] = useState(0);
  const [oldPosts, setOldPosts] = useState(0);
  const [idempotencyKey] = useState(() => crypto.randomUUID().replace(/-/g, ""));
  const [page, setPage] = useState(0);
  const [picking, setPicking] = useState(false);
  const topUp = useTopUp();

  const platforms = useMemo(() => [...new Set(services.map((item) => item.platform))].sort(comparePlatforms), [services]);
  const offerings = useMemo(() => [...new Set(services.map((item) => item.offering))].sort((a, b) => a.localeCompare(b, "en-GB")), [services]);
  const matches = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const filtered = services.filter((item) => {
      if (platform !== "all" && item.platform !== platform) return false;
      if (offering !== "all" && item.offering !== offering) return false;
      if (!matchesAverageFilter(item.averageMs, average)) return false;
      return !needle || `${item.name} ${item.detail}`.toLowerCase().includes(needle);
    });
    return filtered.sort(compareCatalogue);
  }, [average, offering, platform, query, services]);
  const pageSize = 8;
  const pages = Math.max(1, Math.ceil(matches.length / pageSize));
  const safePage = Math.min(page, pages - 1);
  const pageItems = matches.slice(safePage * pageSize, safePage * pageSize + pageSize);
  const headings = useMemo(() => {
    const labels = serviceHeadings(matches);
    return new Map(matches.map((item, index) => [item.id, labels[index]]));
  }, [matches]);
  const service = services.find((item) => item.id === serviceId) ?? services[0];
  const presets = service ? quantityPresets(Math.max(service.min, 1), Math.max(service.max, service.min), service.ratePence) : [];

  useFormTone(state.error);
  const billable = billableQuantity(service?.kind, safeInt(quantity), safeInt(max), safeInt(posts), safeInt(oldPosts));
  const charge = service ? chargeForQuantity(billable, service.ratePence) : 0;
  const listCharge = service ? chargeForQuantity(billable, service.fullRatePence ?? service.ratePence) : 0;
  const saved = Math.max(0, listCharge - charge);

  if (!service) return <p className="text-ink-muted">No services are available.</p>;

  const shortfall = Math.max(0, charge - balancePence);
  function choose(item: ServiceView) {
    setServiceId(item.id);
    if (item.kind === "comments" || item.kind === "mentions" || item.kind === "invites") {
      setQuantity(0);
    } else {
      const next = quantityPresets(Math.max(item.min, 1), Math.max(item.max, item.min), item.ratePence);
      setQuantity(next[0] ?? item.min);
    }
    setMin(item.min || 100);
    setMax(item.max || 100);
    setPicking(false);
  }
  const catalogue = (
    <>
      <div className="flex items-center gap-2">
        <TextInput value={query} onChange={(event) => { setQuery(event.target.value); setPage(0); }} placeholder={copy.search} aria-label={copy.search} />
        <FilterMenu
          label="Filters"
          groups={[
            {
              id: "platform",
              title: copy.platform,
              value: platform,
              onChange: (value) => {
                setPlatform(value);
                setPage(0);
              },
              options: [{ value: "all", label: copy.allPlatforms }, ...platforms.map((item) => ({ value: item, label: item, icon: item }))],
            },
            {
              id: "type",
              title: copy.type,
              value: offering,
              onChange: (value) => {
                setOffering(value);
                setPage(0);
              },
              options: [{ value: "all", label: copy.allTypes }, ...offerings.map((item) => ({ value: item, label: item }))],
            },
            {
              id: "average",
              title: copy.average,
              value: average,
              onChange: (value) => {
                setAverage(value);
                setPage(0);
              },
              options: AVERAGE_FILTERS.map((item) => ({ value: item.value, label: item.label })),
            },
          ]}
        />
      </div>
      <div className="mt-3 grid gap-2">
        {pageItems.length === 0 ? <p className="rounded-[16px] border border-line bg-surface px-4 py-6 text-sm text-ink-muted">No services match.</p> : null}
        {pageItems.map((item) => {
          const selected = item.id === service.id;
          return (
            <button key={item.id} type="button" onClick={() => choose(item)} className={`rounded-[16px] border px-4 py-3 text-left ${selected ? "border-accent" : "border-line bg-surface"}`}>
              <span className="flex items-center gap-3">
                <span className={`grid size-4 shrink-0 place-items-center rounded-full border ${selected ? "border-accent" : "border-line-strong"}`}>
                  {selected ? <span className="size-2 rounded-full bg-accent" /> : null}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex min-w-0 items-center gap-2">
                    <PlatformIcon name={item.platform} />
                    <span className="min-w-0 font-medium [overflow-wrap:anywhere]">{headings.get(item.id) ?? item.name}</span>
                    <span className="text-sm text-ink-muted">#{item.providerServiceId}</span>
                  </span>
                  {item.detail ? <span className="mt-1 block text-sm text-ink-muted">{item.detail}</span> : null}
                </span>
                <span className="shrink-0 text-right text-sm sm:hidden">
                  <span className="block font-semibold tabular-nums">{formatPence(item.ratePence)}</span>
                  <span className="block text-xs text-ink-muted">per 1,000</span>
                </span>
                <span className="hidden shrink-0 items-center gap-4 text-sm sm:flex">
                  {item.averageTime ? (
                    <Tip label={`Average fulfilment: ${item.averageTime}`}>
                      <Clock3 size={16} strokeWidth={1.5} aria-hidden />
                      <span className="tabular-nums">{item.averageTime}</span>
                    </Tip>
                  ) : null}
                  <span className="grid gap-1">
                    <Tip label={`Minimum: ${formatCount(item.min)}`}>
                      <ArrowDown size={16} strokeWidth={1.5} aria-hidden />
                      <span className="tabular-nums text-ink">{formatCount(item.min)}</span>
                    </Tip>
                    <Tip label={`Refill: ${item.refill ? "Yes" : "No"}`}>
                      <RefreshCw size={16} strokeWidth={1.5} aria-hidden />
                      <span>{item.refill ? "Yes" : "No"}</span>
                    </Tip>
                  </span>
                  <span className="grid gap-1">
                    <Tip label={`Maximum: ${formatCount(item.max)}`}>
                      <ArrowUp size={16} strokeWidth={1.5} aria-hidden />
                      <span className="tabular-nums text-ink">{formatCount(item.max)}</span>
                    </Tip>
                    <Tip label={`Cancel: ${item.cancel ? "Yes" : "No"}`}>
                      <CircleMinus size={16} strokeWidth={1.5} aria-hidden />
                      <span>{item.cancel ? "Yes" : "No"}</span>
                    </Tip>
                  </span>
                  <span className="text-right">
                    <span className="block font-semibold">{formatPence(item.ratePence)}</span>
                    <span className="block text-xs text-ink-muted">per 1,000</span>
                  </span>
                </span>
              </span>
              <span className="mt-2 flex flex-wrap gap-4 text-xs text-ink-muted sm:hidden">
                {item.averageTime ? (
                  <Tip label={`Average fulfilment: ${item.averageTime}`}>
                    <Clock3 size={14} strokeWidth={1.5} aria-hidden />
                    <span>{item.averageTime}</span>
                  </Tip>
                ) : null}
                <Tip label={`Refill: ${item.refill ? "Yes" : "No"}`}>
                  <RefreshCw size={14} strokeWidth={1.5} aria-hidden />
                  <span>{item.refill ? "Yes" : "No"}</span>
                </Tip>
                <Tip label={`Cancel: ${item.cancel ? "Yes" : "No"}`}>
                  <CircleMinus size={14} strokeWidth={1.5} aria-hidden />
                  <span>{item.cancel ? "Yes" : "No"}</span>
                </Tip>
              </span>
            </button>
          );
        })}
      </div>
      {pages > 1 ? (
        <div className="mt-3 flex items-center justify-between gap-3">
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
    </>
  );
  return (
    <>
    <form action={formAction} className="grid min-w-0 max-w-full grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <input type="hidden" name="idempotencyKey" value={idempotencyKey} />
      <input type="hidden" name="serviceId" value={service.id} />
      <div className="hidden lg:block">{catalogue}</div>
      <div className="lg:hidden">
        <button type="button" onClick={() => setPicking(true)} className="flex w-full items-center gap-3 rounded-[16px] border border-accent bg-surface px-3 py-3 text-left">
          <PlatformIcon name={service.platform} />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium">{service.name}</span>
            <span className="block truncate text-xs text-ink-muted">#{service.providerServiceId} · {formatPence(service.ratePence)} per 1,000</span>
          </span>
          <span className="fx-btn fx-btn-outline fx-btn-sm pointer-events-none shrink-0 px-3">Change</span>
        </button>
      </div>
      <aside className="lg:sticky lg:top-6 lg:rounded-[16px] lg:border lg:border-line lg:bg-surface lg:p-4">
        <h2 className="hidden text-sm font-medium lg:block">Your order</h2>
        <div className="mt-4 hidden items-center justify-between gap-3 border-b border-line pb-4 lg:flex">
          <span className="flex min-w-0 items-center gap-2">
            <PlatformIcon name={service.platform} />
            <span className="min-w-0">
              <span className="block text-sm font-medium">{headings.get(service.id) ?? service.name}</span>
              <span className="text-xs text-ink-muted">#{service.providerServiceId}</span>
            </span>
          </span>
          <span className="text-right text-sm">
            <span className="block font-semibold">{formatPence(service.ratePence)}</span>
            <span className="text-xs text-ink-muted">per 1,000</span>
          </span>
        </div>
        <div className="mt-4">
          <Fields kind={service.kind} error={state.error} quantity={quantity} setQuantity={setQuantity} presets={presets} ratePence={service.ratePence} min={min} max={max} setMin={setMin} setMax={setMax} posts={posts} oldPosts={oldPosts} setPosts={setPosts} setOldPosts={setOldPosts} />
        </div>
        <div className="mt-4 rounded-[16px] border border-line p-4 lg:border-0 lg:p-0">
          {saved > 0 ? (
            <div className="grid gap-2 text-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="min-w-0 truncate">{headings.get(service.id) ?? service.name}</span>
                <span className="tabular-nums">{formatPence(listCharge)}</span>
              </div>
              <div className="flex items-center justify-between gap-3" style={{ color: loyalty?.color ?? "var(--accent-text)" }}>
                <span>{discountLabel || loyalty?.discountLabel || "Discount"}</span>
                <span className="tabular-nums">-{formatPence(saved)}</span>
              </div>
              <div className="flex items-center justify-between gap-3 border-t border-line pt-2 font-semibold">
                <span>Total</span>
                <span className="tabular-nums">{formatPence(charge)}</span>
              </div>
            </div>
          ) : (
            <p className="text-sm">
              {copy.charge} <span className="font-semibold">{formatPence(charge)}</span>
            </p>
          )}
          <p className="mt-1 text-sm text-ink-muted">Balance after {formatPence(Math.max(0, balancePence - charge))}</p>
        </div>
        {shortfall > 0 ? <p className="mt-3 text-sm text-danger">You need {formatPence(shortfall)} more to place this order.</p> : null}
        {state.error ? <p className="mt-3 text-sm text-danger">{errors[state.error] ?? errors.generic}</p> : null}
        <div className="mt-4">
          {shortfall > 0 ? (
            <button type="button" className="fx-btn fx-btn-primary w-full" onClick={() => topUp?.open((shortfall / 100).toFixed(2))}>
              Add funds
            </button>
          ) : (
            <Submit label={copy.submit} />
          )}
        </div>
        {state.notice === "placed" && state.number ? (
          <p className="mt-3 text-sm text-accent-text">Order {formatCount(state.number)} is placed.</p>
        ) : null}
      </aside>
    </form>
    {picking ? (
      <div className="fixed inset-0 z-[70] lg:hidden">
        <button type="button" className="absolute inset-0 bg-black/60" aria-label="Close" onClick={() => setPicking(false)} />
        <div className="absolute inset-x-0 bottom-0 flex max-h-[88dvh] flex-col rounded-t-[24px] border border-line bg-bg p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
          <div className="mx-auto mb-3 h-1 w-10 shrink-0 rounded-full bg-line-strong" />
          <div className="min-h-0 flex-1 overflow-y-auto">{catalogue}</div>
        </div>
      </div>
    ) : null}
    </>
  );
}

function billableQuantity(kind: OrderKind | undefined, quantity: number, max: number, posts: number, oldPosts: number) {
  if (kind === "subscription") {
    const count = posts + oldPosts;
    return max * (count > 0 ? count : 1);
  }
  return quantity;
}

function Fields(props: {
  error?: string;
  kind: OrderKind;
  quantity: number;
  setQuantity: (value: number) => void;
  presets: number[];
  ratePence: number;
  min: number;
  max: number;
  setMin: (value: number) => void;
  setMax: (value: number) => void;
  posts: number;
  oldPosts: number;
  setPosts: (value: number) => void;
  setOldPosts: (value: number) => void;
}) {
  if (props.kind === "subscription") {
    return (
      <div className="grid gap-4">
        <p className="body-sm text-ink-muted">{copy.subscriptionNote}</p>
        <Field label={copy.username}>
          <TextInput name="username" required autoComplete="off" invalid={props.error === "link"} aria-invalid={props.error === "link"} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={copy.min}>
            <QuantityInput name="min" value={props.min} min={1} max={1_000_000} onChange={props.setMin} />
          </Field>
          <Field label={copy.max}>
            <QuantityInput name="max" value={props.max} min={Math.max(1, props.min)} max={1_000_000} onChange={props.setMax} />
          </Field>
          <Field label={copy.posts}>
            <QuantityInput name="posts" value={props.posts} min={0} max={100_000} onChange={props.setPosts} />
          </Field>
          <Field label={copy.oldPosts}>
            <QuantityInput name="oldPosts" value={props.oldPosts} min={0} max={100_000} onChange={props.setOldPosts} />
          </Field>
        </div>
        <Field label={copy.delay}>
          <select name="delay" className="fx-input w-full" defaultValue="30">
            {[0, 5, 10, 15, 20, 30, 40, 50, 60, 90, 120, 150, 180, 210, 240, 270, 300, 360, 420, 480, 540, 600].map((minutes) => (
              <option key={minutes} value={minutes}>
                {minutes} {copy.minutes}
              </option>
            ))}
          </select>
        </Field>
        <Field label={copy.expiry} hint={copy.expiryHelp}>
          <TextInput name="expiry" placeholder="29/11/2026" />
        </Field>
      </div>
    );
  }

  return (
    <div className="grid gap-4">
      <Field label={copy.link} hint={copy.linkHelp}>
        <TextInput name="link" type="text" required placeholder="https://" autoComplete="off" invalid={props.error === "link"} aria-invalid={props.error === "link"} />
      </Field>
      {props.kind === "comments" ? (
        <Field label={copy.comments} hint={`${formatCount(props.quantity)} · ${copy.commentsHelp}`}>
          <TextArea name="comments" required onChange={(event) => props.setQuantity(linesOf(event.target.value).length)} />
        </Field>
      ) : null}
      {props.kind === "mentions" ? (
        <Field label={copy.usernames} hint={`${formatCount(props.quantity)} · ${copy.usernamesHelp}`}>
          <TextArea name="usernames" required onChange={(event) => props.setQuantity(linesOf(event.target.value).length)} />
        </Field>
      ) : null}
      {props.kind === "invites" ? (
        <Field label={copy.groups} hint={`${formatCount(props.quantity)} · ${copy.groupsHelp}`}>
          <TextArea name="groups" required onChange={(event) => props.setQuantity(linesOf(event.target.value).length)} />
        </Field>
      ) : null}
      {props.kind === "comment_likes" ? (
        <Field label={copy.username}>
          <TextInput name="username" required />
        </Field>
      ) : null}
      {props.kind === "poll" ? (
        <Field label={copy.answer}>
          <TextInput name="answerNumber" required inputMode="numeric" />
        </Field>
      ) : null}
      {props.kind !== "package" && props.kind !== "comments" && props.kind !== "mentions" && props.kind !== "invites" ? (
        <>
          <p className="text-sm font-medium lg:hidden">{copy.quantity}</p>
          <div className="flex flex-wrap gap-2">
            {props.presets.map((preset) => (
              <button key={preset} type="button" className={`h-9 rounded-full border px-3 text-sm ${props.quantity === preset ? "border-accent bg-accent text-accent-ink" : "border-line-strong"}`} onClick={() => props.setQuantity(preset)}>
                {formatCount(preset)}
              </button>
            ))}
          </div>
          <div className="[&_.fx-label]:max-lg:sr-only">
            <Field label={copy.custom} hint={`${formatCount(props.min)} to ${formatCount(props.max)}`}>
              <QuantityInput
                name="quantity"
                value={props.quantity}
                min={Math.max(props.min, 1)}
                max={Math.max(props.max, props.min, 1)}
                onChange={props.setQuantity}
                invalid={props.error === "quantity"}
              />
            </Field>
          </div>
          {props.kind === "default" ? (
            <details className="rounded-[16px] border border-line p-4">
              <summary className="cursor-pointer text-sm">{copy.drip}</summary>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <Field label={copy.runs}>
                  <TextInput name="runs" inputMode="numeric" />
                </Field>
                <Field label={copy.interval}>
                  <TextInput name="interval" inputMode="numeric" />
                </Field>
              </div>
            </details>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
