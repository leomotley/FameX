"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { playSuccess, useFormTone } from "./claim-fx";
import { toast } from "./toast";
import * as Dialog from "@radix-ui/react-dialog";
import { requestTopUpAction, startPaypalAction, type FundState } from "@/lib/actions/funds";
import { placeOrderAction, type OrderState } from "@/lib/actions/orders";
import { formatCount, formatPence, parsePoundsToPence } from "@/lib/format";
import { chargeForQuantity, depositFeePence } from "@/lib/money";
import { linesOf, quantityPresets } from "@/lib/order-kind";
import type { ServiceView } from "@/lib/service-view";
import { useLoyalty } from "./loyalty-context";
import { PlatformIcon } from "./platform-icon";
import { Field, TextArea, TextInput } from "./ui/field";

function isLineQuantity(kind: ServiceView["kind"]) {
  return kind === "comments" || kind === "mentions" || kind === "invites";
}

export function OrderDialog({
  service,
  balancePence,
  errors,
  methods = [],
  links = [],
  onClose,
}: {
  service: ServiceView;
  balancePence: number;
  errors: Record<string, string>;
  methods?: { id: string; name: string; instructions?: string; provider?: string; minPence: number; maxPence: number; feeFixedPence?: number; feeVariableBps?: number }[];
  links?: string[];
  onClose: () => void;
}) {
  const router = useRouter();
  const presets = quantityPresets(Math.max(service.min, 1), Math.max(service.max, service.min), service.ratePence);
  const [state, action] = useActionState(placeOrderAction, {} as OrderState);
  const minimum = Math.max(service.min, 1);
  const maximum = Math.max(service.max, minimum);
  const lineBased = isLineQuantity(service.kind);
  const [quantity, setQuantity] = useState(lineBased ? 0 : (presets[0] ?? minimum));
  const [quantityDraft, setQuantityDraft] = useState<string | null>(null);
  const [linkOpen, setLinkOpen] = useState(false);
  const [savedLinks, setSavedLinks] = useState(() => (typeof window === "undefined" ? links : uniqueLinks([...readLinks(), ...links])));
  const [link, setLink] = useState(() => {
    if (typeof window === "undefined") return "";
    const merged = uniqueLinks([...readLinks(), ...links]);
    return merged.find((item) => linkMatches(service.platform, item)) ?? "";
  });
  const [linksKey, setLinksKey] = useState(() => `${service.platform}:${links.join("|")}`);
  const nextLinksKey = `${service.platform}:${links.join("|")}`;
  if (nextLinksKey !== linksKey) {
    const stored = typeof window !== "undefined" ? readLinks() : [];
    const merged = uniqueLinks([...stored, ...links]);
    setLinksKey(nextLinksKey);
    setSavedLinks(merged);
    const match = merged.find((item) => linkMatches(service.platform, item));
    if (match) setLink(match);
  }
  const [idempotencyKey] = useState(() => crypto.randomUUID().replace(/-/g, ""));
  const loyalty = useLoyalty();
  const charge = chargeForQuantity(quantity, service.ratePence);
  const listCharge = chargeForQuantity(quantity, service.fullRatePence ?? service.ratePence);
  const saved = service.kind === "subscription" ? 0 : Math.max(0, listCharge - charge);
  const balance = state.balancePence ?? balancePence;
  const shortfall = Math.max(0, charge - balance);
  const needsTopUp = shortfall > 0 || state.error === "insufficient";
  const topUpAmount = shortfall > 0 ? shortfall : charge;
  const linkError = state.error === "link" ? errors.link : undefined;
  const quantityError = state.error === "quantity" ? errors.quantity : undefined;
  const fieldError = state.error === "link" || state.error === "quantity" || state.error === "insufficient" ? undefined : state.error ? errors[state.error] ?? errors.generic : undefined;
  const announced = useRef(false);
  useFormTone(state.error);
  useEffect(() => {
    if (announced.current || state.notice !== "placed" || !state.number) return;
    announced.current = true;
    playSuccess();
    toast(`Order ${formatCount(state.number)} is placed. Your balance is ${formatPence(state.balancePence ?? balancePence)}.`);
    router.refresh();
    onClose();
  }, [balancePence, onClose, router, state.balancePence, state.notice, state.number]);
  function keepLink(value: string) {
    const trimmed = value.trim();
    if (!/^https?:\/\//i.test(trimmed)) return;
    const next = uniqueLinks([trimmed, ...savedLinks]);
    setSavedLinks(next);
    localStorage.setItem(LINK_KEY, JSON.stringify(next));
  }
  return (
    <Dialog.Root open onOpenChange={(open) => { if (!open) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="fx-overlay fixed inset-0 z-[80] bg-black/60 backdrop-blur-md" />
        <Dialog.Content className="fx-dialog fixed z-[90] flex max-h-[92dvh] w-full flex-col overflow-y-auto rounded-t-[24px] border border-line bg-bg max-md:inset-x-0 max-md:bottom-0 max-md:top-auto md:left-1/2 md:top-1/2 md:max-h-[calc(100%-1rem)] md:w-[min(36rem,calc(100%-2rem))] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-[16px]">
          <div className="mx-auto mt-2 h-1 w-10 rounded-full bg-line-strong md:hidden" />
          <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <PlatformIcon name={service.platform} />
                <Dialog.Title className="h3">{service.name}</Dialog.Title>
                <span className="figure text-ink-muted">#{service.providerServiceId}</span>
              </div>
              <Dialog.Description className="figure mt-1 text-ink-muted">{formatPence(service.ratePence)} per 1,000</Dialog.Description>
            </div>
            <Dialog.Close className="grid size-9 place-items-center rounded-full text-ink-muted hover:bg-surface" aria-label="Close">
              <span aria-hidden="true">×</span>
            </Dialog.Close>
          </div>
          <form
            action={action}
            className="flex flex-col"
            onSubmit={(event) => {
              const input = event.currentTarget.elements.namedItem("quantity");
              if (input instanceof HTMLInputElement) {
                const next = clampQuantity(input.value, minimum, maximum);
                input.value = String(next);
                setQuantity(next);
                setQuantityDraft(null);
              }
              const data = new FormData(event.currentTarget);
              keepLink(String(data.get("link") ?? ""));
            }}
          >
            <input type="hidden" name="idempotencyKey" value={idempotencyKey} />
            <input type="hidden" name="serviceId" value={service.id} />
            <div className="grid gap-3 px-5 py-3">
              {service.kind !== "subscription" ? (
                <>
                  <Field label="Link" hint={linkError ? undefined : "Paste the full link, starting with https://"} error={linkError}>
                    <span className="relative block">
                      <TextInput
                        name="link"
                        required
                        placeholder="https://"
                        autoComplete="url"
                        value={link}
                        onFocus={() => setLinkOpen(true)}
                        onBlur={() => setLinkOpen(false)}
                        onChange={(event) => {
                          setLink(event.target.value);
                          setLinkOpen(true);
                        }}
                        invalid={Boolean(linkError)}
                        aria-invalid={Boolean(linkError)}
                        aria-expanded={linkOpen && linkSuggestions(link, savedLinks).length > 0}
                        aria-controls="famex-link-suggestions"
                      />
                      {linkOpen && linkSuggestions(link, savedLinks).length > 0 ? (
                        <ul id="famex-link-suggestions" className="absolute left-0 right-0 top-[calc(100%+4px)] z-10 overflow-hidden rounded-[12px] border border-line bg-surface shadow-[0_12px_40px_rgba(0,0,0,0.28)]">
                          {linkSuggestions(link, savedLinks).map((item) => (
                            <li key={item}>
                              <button
                                type="button"
                                className="block w-full cursor-pointer truncate px-3 py-2 text-left text-sm text-ink hover:bg-surface-raised"
                                onMouseDown={(event) => {
                                  event.preventDefault();
                                  setLink(item);
                                  setLinkOpen(false);
                                }}
                              >
                                {item.replace(/^https?:\/\//, "")}
                              </button>
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </span>
                  </Field>
                </>
              ) : (
                <Field label="Username" error={linkError}>
                  <TextInput name="username" required autoComplete="off" invalid={Boolean(linkError)} aria-invalid={Boolean(linkError)} />
                </Field>
              )}
              {service.kind === "comments" ? (
                <Field
                  label="Comments"
                  hint={quantityError ? undefined : `${formatCount(quantity)} · one comment on each line. Minimum ${formatCount(minimum)}.`}
                  error={quantityError}
                >
                  <TextArea
                    name="comments"
                    required
                    invalid={Boolean(quantityError)}
                    onChange={(event) => setQuantity(linesOf(event.target.value).length)}
                  />
                </Field>
              ) : null}
              {service.kind === "mentions" ? (
                <Field
                  label="Usernames"
                  hint={quantityError ? undefined : `${formatCount(quantity)} · one username on each line. Minimum ${formatCount(minimum)}.`}
                  error={quantityError}
                >
                  <TextArea
                    name="usernames"
                    required
                    invalid={Boolean(quantityError)}
                    onChange={(event) => setQuantity(linesOf(event.target.value).length)}
                  />
                </Field>
              ) : null}
              {service.kind === "invites" ? (
                <Field
                  label="Groups"
                  hint={quantityError ? undefined : `${formatCount(quantity)} · one group on each line. Minimum ${formatCount(minimum)}.`}
                  error={quantityError}
                >
                  <TextArea
                    name="groups"
                    required
                    invalid={Boolean(quantityError)}
                    onChange={(event) => setQuantity(linesOf(event.target.value).length)}
                  />
                </Field>
              ) : null}
              {service.kind === "comment_likes" ? (
                <Field label="Username">
                  <TextInput name="username" required />
                </Field>
              ) : null}
              {service.kind === "poll" ? (
                <Field label="Answer number">
                  <TextInput name="answerNumber" required inputMode="numeric" />
                </Field>
              ) : null}
              {service.kind === "subscription" ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Minimum">
                    <TextInput name="min" inputMode="numeric" defaultValue={service.min} />
                  </Field>
                  <Field label="Maximum">
                    <TextInput name="max" inputMode="numeric" defaultValue={service.max} />
                  </Field>
                  <Field label="New posts">
                    <TextInput name="posts" inputMode="numeric" defaultValue={0} />
                  </Field>
                  <Field label="Existing posts">
                    <TextInput name="oldPosts" inputMode="numeric" defaultValue={0} />
                  </Field>
                  <Field label="Delay">
                    <TextInput name="delay" inputMode="numeric" defaultValue={30} />
                  </Field>
                </div>
              ) : null}
              {service.kind !== "package" && service.kind !== "comments" && service.kind !== "mentions" && service.kind !== "invites" && service.kind !== "subscription" ? (
                <div className="grid grid-cols-3 gap-2">
                  {presets.map((preset) => {
                    const selected = quantity === preset;
                    return (
                      <button
                        key={preset}
                        type="button"
                        aria-pressed={selected}
                        className={`rounded-[12px] border px-2 py-2 text-left ${selected ? "border-accent bg-accent text-accent-ink" : "border-line bg-surface"}`}
                        onClick={() => {
                          setQuantity(preset);
                          setQuantityDraft(null);
                        }}
                      >
                        <span className={`block text-lg ${selected ? "text-accent-ink" : "text-ink"}`}>{formatCount(preset)}</span>
                        <span className={`block text-sm ${selected ? "text-accent-ink" : "text-ink-muted"}`}>{formatPence(chargeForQuantity(preset, service.ratePence))}</span>
                      </button>
                    );
                  })}
                </div>
              ) : null}
              {fieldError ? <p className="text-sm text-danger">{fieldError}</p> : null}
            </div>
            {service.kind !== "package" && service.kind !== "comments" && service.kind !== "mentions" && service.kind !== "invites" && service.kind !== "subscription" ? (
              <div className="border-t border-line px-5 py-3">
                <Field label="Custom quantity" hint={`Minimum ${formatCount(minimum)}`} error={state.error === "quantity" ? `The minimum is ${formatCount(minimum)}.` : undefined}>
                  <TextInput
                    name="quantity"
                    inputMode="numeric"
                    value={quantityDraft ?? String(quantity)}
                    onFocus={() => setQuantityDraft(String(quantity))}
                    onChange={(event) => {
                      const raw = event.target.value.replace(/\D/g, "");
                      if (!canTypeQuantity(raw, minimum, maximum)) return;
                      setQuantityDraft(raw);
                      if (raw !== "" && Number(raw) >= minimum && Number(raw) <= maximum) setQuantity(Number(raw));
                    }}
                    onBlur={() => {
                      const next = clampQuantity(quantityDraft ?? String(quantity), minimum, maximum);
                      setQuantity(next);
                      setQuantityDraft(null);
                    }}
                    invalid={state.error === "quantity"}
                    aria-invalid={state.error === "quantity"}
                  />
                </Field>
              </div>
            ) : null}
            <div className="flex items-center justify-between gap-3 border-t border-line px-5 py-4">
              <div>
                <div className="caption text-ink-muted">{saved > 0 ? "Total" : "Charge"}</div>
                <div className="text-lg text-ink">{formatPence(service.kind === "subscription" ? service.ratePence : charge)}</div>
                {saved > 0 ? <div className="text-sm" style={{ color: loyalty?.color }}>{loyalty?.discountLabel || "Discount"} -{formatPence(saved)}</div> : null}
                <div className="figure text-ink-muted">Balance {formatPence(balance)}</div>
              </div>
              {needsTopUp ? (
                <TopUp shortfall={topUpAmount} methods={methods} />
              ) : (
                <button className="fx-btn fx-btn-primary" type="submit">
                  Place order
                </button>
              )}
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function canTypeQuantity(raw: string, minimum: number, maximum: number) {
  if (raw === "") return true;
  if (!/^\d+$/.test(raw)) return false;
  const prefix = Number(raw);
  if (!Number.isSafeInteger(prefix) || prefix > maximum) return false;
  if (prefix >= minimum) return true;
  let scale = 10;
  while (prefix * scale <= maximum && scale < 1e15) {
    const low = prefix * scale;
    if (low + scale - 1 >= minimum) return true;
    scale *= 10;
  }
  return false;
}

function clampQuantity(raw: string, minimum: number, maximum: number) {
  const typed = Number(raw);
  if (!Number.isInteger(typed) || typed < minimum) return minimum;
  return Math.min(typed, maximum);
}

const LINK_KEY = "famex.links";

function readLinks() {
  try {
    const parsed = JSON.parse(localStorage.getItem(LINK_KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((item) => typeof item === "string") : [];
  } catch {
    return [];
  }
}

function linkSuggestions(value: string, saved: string[]) {
  const needle = value.trim().toLowerCase().replace(/^https?:\/\//, "");
  if (needle.length < 1) return [];
  return saved.filter((item) => item !== value && item.replace(/^https?:\/\//, "").toLowerCase().includes(needle)).slice(0, 5);
}

function uniqueLinks(values: string[]) {
  return [...new Set(values.map((item) => item.trim()).filter(Boolean))].slice(0, 8);
}

function linkMatches(platform: string, value: string) {
  let host = "";
  try {
    host = new URL(value).hostname.replace(/^www\./, "");
  } catch {
    return false;
  }
  const names: Record<string, string[]> = {
    Instagram: ["instagram.com"],
    YouTube: ["youtube.com", "youtu.be"],
    TikTok: ["tiktok.com"],
    Facebook: ["facebook.com", "fb.com", "fb.watch"],
    Telegram: ["t.me", "telegram.me"],
    Twitter: ["x.com", "twitter.com"],
    WhatsApp: ["wa.me", "whatsapp.com"],
    Threads: ["threads.net"],
    Spotify: ["spotify.com"],
  };
  return (names[platform] ?? []).some((item) => host === item || host.endsWith(`.${item}`));
}

function TopUp({
  shortfall,
  methods,
}: {
  shortfall: number;
  methods: { id: string; name: string; instructions?: string; provider?: string; minPence: number; maxPence: number; feeFixedPence?: number; feeVariableBps?: number }[];
}) {
  const [open, setOpen] = useState(false);
  const [methodId, setMethodId] = useState(methods[0]?.id ?? "");
  const [state, action] = useActionState(requestTopUpAction, {} as FundState);
  const [paypalState, paypalAction] = useActionState(startPaypalAction, {} as FundState);
  const method = methods.find((item) => item.id === methodId) ?? methods[0];
  const depositPence = Math.max(shortfall, method?.minPence ?? shortfall);
  const [amount, setAmount] = useState((depositPence / 100).toFixed(2));
  const active = method?.provider === "paypal" ? paypalState : state;
  useFormTone(active.error === "paypal" ? active.notice : active.error);
  const typed = parsePoundsToPence(amount);
  const deposit = typed ?? depositPence;
  const fee = method ? depositFeePence(deposit, method.feeFixedPence ?? 0, method.feeVariableBps ?? 0) : 0;
  const amountError = active.error === "amount" || active.error === "invalid";
  const referenceError = active.error === "reference" || active.error === "invalid";
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <button type="button" className="fx-btn fx-btn-primary">
          Add {formatPence(shortfall)}
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fx-overlay fixed inset-0 z-[100] bg-black/60 backdrop-blur-md" />
        <Dialog.Content className="fx-dialog fixed left-1/2 top-1/2 z-[110] grid max-h-[calc(100%-2rem)] w-[min(28rem,calc(100%-2rem))] -translate-x-1/2 -translate-y-1/2 gap-4 overflow-y-auto rounded-[16px] border border-line bg-bg p-5">
          <div className="flex items-start justify-between gap-3">
            <Dialog.Title className="h3">Add funds</Dialog.Title>
            <Dialog.Close className="grid size-9 shrink-0 place-items-center rounded-full text-ink-muted hover:bg-surface" aria-label="Close">
              <span aria-hidden="true">×</span>
            </Dialog.Close>
          </div>
          {method ? (
            <form action={method.provider === "paypal" ? paypalAction : action} className="grid gap-3">
              {methods.length > 1 ? (
                <div className="grid gap-2">
                  {methods.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      aria-pressed={item.id === method.id}
                      className={`rounded-[12px] border px-3 py-2 text-left text-sm ${item.id === method.id ? "border-accent bg-accent-subtle text-ink" : "border-line text-ink-muted"}`}
                      onClick={() => setMethodId(item.id)}
                    >
                      {item.name}
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-sm">{method.name}</p>
              )}
              {method.instructions ? <p className="plain-text text-sm text-ink-muted">{method.instructions}</p> : null}
              <input type="hidden" name="methodId" value={method.id} />
              <Field label="Amount" hint={fee > 0 ? `Fee ${formatPence(fee)}` : `Minimum ${formatPence(method.minPence)}`} error={amountError ? "Enter an amount inside the minimum and maximum." : undefined}>
                <TextInput name="amount" inputMode="decimal" required value={amount} onChange={(event) => setAmount(event.target.value)} invalid={amountError} aria-invalid={amountError} />
              </Field>
              {method.provider === "paypal" ? null : (
                <Field label="Payment reference" error={referenceError ? "Add the payment reference." : undefined}>
                  <TextInput name="reference" required placeholder="From your payment" invalid={referenceError} aria-invalid={referenceError} />
                </Field>
              )}
              {active.error === "paypal" && active.notice ? <p className="text-sm text-danger">{active.notice}</p> : null}
              {state.notice && method.provider !== "paypal" ? <p className="text-sm text-accent-text">Submitted. It is added to your balance after approval.</p> : null}
              <button className="fx-btn fx-btn-primary w-fit">{method.provider === "paypal" ? "Pay with PayPal" : fee > 0 ? `Pay ${formatPence(deposit + fee)}` : "Add funds"}</button>
            </form>
          ) : (
            <p className="text-sm text-ink-muted">Add funds is not available yet.</p>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
