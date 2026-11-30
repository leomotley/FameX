"use client";

import { useActionState, useMemo, useRef, useState } from "react";
import { Toggle } from "@/components/ui/toggle";
import { saveContentAction, saveSettingsAction, type AdminState } from "@/lib/actions/admin";
import { formatPence } from "@/lib/format";

type SettingsValues = {
  supportEmail: string;
  registrationOpen: boolean;
  maintenance: boolean;
  ordersOpen: boolean;
  maintenanceMessage: string;
  fx: string;
  markup: string;
  referralEnabled: boolean;
  referral: string;
  rewardsEnabled: boolean;
  rewardWelcome: string;
  rewardCap: string;
  rewardDays: string[];
};

const sections = [
  { id: "pricing", label: "Pricing" },
  { id: "store", label: "Store" },
  { id: "rewards", label: "Rewards" },
  { id: "discord", label: "Discord" },
] as const;

export function SettingsForm({
  values,
  labels,
}: {
  values: SettingsValues;
  labels: Record<string, string>;
}) {
  const formRef = useRef<HTMLFormElement>(null);
  const [draft, setDraft] = useState(values);
  const [dirty, setDirty] = useState(false);
  const valuesKey = JSON.stringify(values);
  const [syncedValues, setSyncedValues] = useState(valuesKey);
  if (valuesKey !== syncedValues) {
    setSyncedValues(valuesKey);
    setDraft(values);
    setDirty(false);
  }
  const [state, action] = useActionState(async (prev: AdminState, formData: FormData) => {
    const result = await saveSettingsAction(prev, formData);
    if (result.notice) setDirty(false);
    return result;
  }, {} as AdminState);

  function patch<K extends keyof SettingsValues>(key: K, value: SettingsValues[K]) {
    setDraft((current) => {
      const next = { ...current, [key]: value };
      setDirty(isDirty(next, values));
      return next;
    });
  }

  function patchDay(index: number, value: string) {
    setDraft((current) => {
      const rewardDays = current.rewardDays.map((day, i) => (i === index ? value : day));
      const next = { ...current, rewardDays };
      setDirty(isDirty(next, values));
      return next;
    });
  }

  function discard() {
    setDraft(values);
    setDirty(false);
  }

  const example = useMemo(() => priceExample(draft.fx, draft.markup), [draft.fx, draft.markup]);

  return (
    <>
      <form ref={formRef} action={action} className="grid gap-6">
        <SettingsCard id="pricing" title="Pricing" body="Exchange rate, markup and referral share.">
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="fx-field">
              <span className="fx-label">{labels.fx}</span>
              <input
                className="fx-input"
                name="fx"
                value={draft.fx}
                onChange={(event) => patch("fx", event.target.value)}
                required
              />
            </label>
            <label className="fx-field">
              <span className="fx-label">{labels.markup}</span>
              <span className="fx-help">{labels.markupHelp}</span>
              <input
                className="fx-input"
                name="markup"
                value={draft.markup}
                onChange={(event) => patch("markup", event.target.value)}
                inputMode="decimal"
                required
              />
            </label>
            <label className="fx-field">
              <span className="fx-label">{labels.referral}</span>
              <input
                className="fx-input"
                name="referral"
                value={draft.referral}
                onChange={(event) => patch("referral", event.target.value)}
                required
              />
            </label>
          </div>
          <div className="rounded-[16px] border border-line bg-bg px-4 py-3 text-sm">
            <p className="font-medium text-ink">Example</p>
            <p className="mt-1 text-ink-muted">
              A provider rate of $1.00 per 1,000 converts to{" "}
              <span className="figure text-ink">{example.converted}</span>
              {example.markupLabel ? (
                <>
                  {" "}
                  and with {example.markupLabel} markup becomes{" "}
                  <span className="figure text-ink">{example.listed}</span>
                </>
              ) : null}
              .
            </p>
          </div>
        </SettingsCard>

        <SettingsCard id="store" title="Store" body="Support contact and what customers can do.">
          <label className="fx-field">
            <span className="fx-label">{labels.supportEmail}</span>
            <input
              className="fx-input"
              name="supportEmail"
              type="email"
              value={draft.supportEmail}
              onChange={(event) => patch("supportEmail", event.target.value)}
            />
          </label>
          <div className="grid gap-3">
            <Toggle
              name="maintenance"
              label="Maintenance mode"
              detail="Show the maintenance message and block the storefront."
              checked={draft.maintenance}
              onChange={(checked) => patch("maintenance", checked)}
            />
            <label className="fx-field">
              <span className="fx-label">{labels.maintenance}</span>
              <input
                className="fx-input"
                name="maintenanceMessage"
                value={draft.maintenanceMessage}
                onChange={(event) => patch("maintenanceMessage", event.target.value)}
              />
            </label>
            <Toggle
              name="ordersOpen"
              label="Accept orders"
              detail="When off, customers cannot place new orders."
              checked={draft.ordersOpen}
              onChange={(checked) => patch("ordersOpen", checked)}
            />
            <Toggle
              name="registrationOpen"
              label={labels.registration}
              detail="Allow new accounts to sign up."
              checked={draft.registrationOpen}
              onChange={(checked) => patch("registrationOpen", checked)}
            />
            <Toggle
              name="referralEnabled"
              label={labels.referralOn}
              detail="Pay referral credit on qualifying top-ups."
              checked={draft.referralEnabled}
              onChange={(checked) => patch("referralEnabled", checked)}
            />
          </div>
        </SettingsCard>

        <SettingsCard id="rewards" title="Rewards" body="Welcome credit and the seven-day ladder.">
          <Toggle
            name="rewardsEnabled"
            label="Rewards on"
            detail="Daily rewards for customers, and welcome credit when they connect Discord."
            checked={draft.rewardsEnabled}
            onChange={(checked) => patch("rewardsEnabled", checked)}
          />
          <label className="fx-field">
            <span className="fx-label">Welcome credit (Discord)</span>
            <input
              className="fx-input"
              name="rewardWelcome"
              value={draft.rewardWelcome}
              onChange={(event) => patch("rewardWelcome", event.target.value)}
              inputMode="decimal"
              required
            />
          </label>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {draft.rewardDays.map((day, index) => (
              <label key={index} className="fx-field">
                <span className="fx-label">Day {index + 1}</span>
                <input
                  className="fx-input"
                  name={`rewardDay${index + 1}`}
                  value={day}
                  onChange={(event) => patchDay(index, event.target.value)}
                  inputMode="decimal"
                  required
                />
              </label>
            ))}
          </div>
          <label className="fx-field">
            <span className="fx-label">Monthly cap</span>
            <input
              className="fx-input"
              name="rewardCap"
              value={draft.rewardCap}
              onChange={(event) => patch("rewardCap", event.target.value)}
              inputMode="decimal"
              required
            />
          </label>
        </SettingsCard>

        {state.error ? <p className="text-sm text-danger">{labels.invalid}</p> : null}
        {state.notice && !dirty ? <p className="text-sm text-accent-text">{labels.saved}</p> : null}
      </form>

      {dirty ? (
        <div className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] left-1/2 z-40 flex w-[min(36rem,calc(100%-2rem))] -translate-x-1/2 items-center justify-between gap-3 rounded-[16px] border border-line bg-bg px-4 py-3 shadow-[0_12px_40px_rgba(0,0,0,0.18)] md:bottom-6">
          <p className="text-sm text-ink">You have unsaved changes.</p>
          <div className="flex shrink-0 gap-2">
            <button type="button" className="fx-btn fx-btn-outline fx-btn-sm" onClick={discard}>
              Discard
            </button>
            <button type="button" className="fx-btn fx-btn-primary fx-btn-sm" onClick={() => formRef.current?.requestSubmit()}>
              Save changes
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}

export function SettingsNav() {
  return (
    <nav className="flex gap-2 overflow-x-auto lg:sticky lg:top-6 lg:flex-col lg:overflow-visible" aria-label="Settings sections">
      {sections.map((section) => (
        <a
          key={section.id}
          href={`#${section.id}`}
          className="shrink-0 rounded-[10px] px-3 py-2 text-sm text-ink-muted hover:bg-surface hover:text-ink"
        >
          {section.label}
        </a>
      ))}
    </nav>
  );
}

function SettingsCard({
  id,
  title,
  body,
  children,
}: {
  id: string;
  title: string;
  body: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-6 rounded-[16px] border border-line bg-surface p-5">
      <h2 className="h3">{title}</h2>
      <p className="mt-1 text-sm text-ink-muted">{body}</p>
      <div className="mt-4 grid gap-4">{children}</div>
    </section>
  );
}

function isDirty(draft: SettingsValues, initial: SettingsValues) {
  if (
    draft.supportEmail !== initial.supportEmail ||
    draft.registrationOpen !== initial.registrationOpen ||
    draft.maintenance !== initial.maintenance ||
    draft.ordersOpen !== initial.ordersOpen ||
    draft.maintenanceMessage !== initial.maintenanceMessage ||
    draft.fx !== initial.fx ||
    draft.markup !== initial.markup ||
    draft.referralEnabled !== initial.referralEnabled ||
    draft.referral !== initial.referral ||
    draft.rewardsEnabled !== initial.rewardsEnabled ||
    draft.rewardWelcome !== initial.rewardWelcome ||
    draft.rewardCap !== initial.rewardCap
  ) {
    return true;
  }
  return draft.rewardDays.some((day, index) => day !== initial.rewardDays[index]);
}

function priceExample(fxRaw: string, markupRaw: string) {
  const fx = Number(fxRaw);
  const markup = Number(markupRaw);
  if (!Number.isFinite(fx) || fx <= 0) {
    return { converted: "n/a", listed: "n/a", markupLabel: "" };
  }
  const convertedPence = Math.round(fx * 100);
  const converted = formatPence(convertedPence);
  if (!Number.isFinite(markup) || markup < 0) {
    return { converted, listed: converted, markupLabel: "" };
  }
  const listedPence = Math.round((convertedPence * (100 + markup)) / 100);
  return {
    converted,
    listed: formatPence(listedPence),
    markupLabel: `${markup}%`,
  };
}

export function ContentForm({
  values,
  labels,
}: {
  values: { announcement: string; heroTitle: string; heroBody: string; faq: string; terms: string; privacy: string };
  labels: Record<string, string>;
}) {
  const [state, action] = useActionState(saveContentAction, {} as AdminState);
  return (
    <form action={action} className="grid gap-4">
      <label className="fx-field">
        <span className="fx-label">{labels.announcement}</span>
        <input className="fx-input" name="announcement" defaultValue={values.announcement} />
      </label>
      <label className="fx-field">
        <span className="fx-label">{labels.heroTitle}</span>
        <input className="fx-input" name="heroTitle" defaultValue={values.heroTitle} required />
      </label>
      <label className="fx-field">
        <span className="fx-label">{labels.heroBody}</span>
        <textarea className="fx-input h-auto min-h-24 py-3" name="heroBody" defaultValue={values.heroBody} required />
      </label>
      <label className="fx-field">
        <span className="fx-label">{labels.faq}</span>
        <span className="fx-help">{labels.faqHelp}</span>
        <textarea className="fx-input h-auto min-h-40 py-3" name="faq" defaultValue={values.faq} />
      </label>
      <label className="fx-field">
        <span className="fx-label">{labels.terms}</span>
        <textarea className="fx-input h-auto min-h-40 py-3" name="terms" defaultValue={values.terms} />
      </label>
      <label className="fx-field">
        <span className="fx-label">{labels.privacy}</span>
        <textarea className="fx-input h-auto min-h-40 py-3" name="privacy" defaultValue={values.privacy} />
      </label>
      {state.notice ? <p className="text-sm text-accent-text">{labels.saved}</p> : null}
      <button className="fx-btn fx-btn-primary w-fit">{labels.save}</button>
    </form>
  );
}
