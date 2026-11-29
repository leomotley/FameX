"use client";

import { useActionState } from "react";
import { Checkbox } from "./ui/checkbox";
import { saveContentAction, saveSettingsAction, type AdminState } from "@/lib/actions/admin";

export function SettingsForm({
  values,
  labels,
}: {
  values: {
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
  labels: Record<string, string>;
}) {
  const [state, action] = useActionState(saveSettingsAction, {} as AdminState);
  return (
    <form action={action} className="grid gap-4">
      <label className="fx-field">
        <span className="fx-label">{labels.supportEmail}</span>
        <input className="fx-input" name="supportEmail" type="email" defaultValue={values.supportEmail} />
      </label>
      <label className="fx-field">
        <span className="fx-label">{labels.fx}</span>
        <input className="fx-input" name="fx" defaultValue={values.fx} required />
      </label>
      <label className="fx-field">
        <span className="fx-label">{labels.markup}</span>
        <span className="fx-help">{labels.markupHelp}</span>
        <input className="fx-input" name="markup" defaultValue={values.markup} inputMode="decimal" required />
      </label>
      <label className="fx-field">
        <span className="fx-label">{labels.referral}</span>
        <input className="fx-input" name="referral" defaultValue={values.referral} required />
      </label>
      <h2 className="h3">Site</h2>
      <Checkbox name="maintenance" label="Maintenance mode" defaultChecked={values.maintenance} />
      <label className="fx-field">
        <span className="fx-label">{labels.maintenance}</span>
        <input className="fx-input" name="maintenanceMessage" defaultValue={values.maintenanceMessage} />
      </label>
      <Checkbox name="ordersOpen" label="Accept orders" defaultChecked={values.ordersOpen} />
      <Checkbox name="registrationOpen" label={labels.registration} defaultChecked={values.registrationOpen} />
      <Checkbox name="referralEnabled" label={labels.referralOn} defaultChecked={values.referralEnabled} />
      <h2 className="h3 pt-2">Rewards</h2>
      <Checkbox name="rewardsEnabled" label="Rewards on" defaultChecked={values.rewardsEnabled} />
      <label className="fx-field">
        <span className="fx-label">Welcome credit</span>
        <input className="fx-input" name="rewardWelcome" defaultValue={values.rewardWelcome} inputMode="decimal" required />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        {values.rewardDays.map((day, index) => (
          <label key={index} className="fx-field">
            <span className="fx-label">Day {index + 1}</span>
            <input className="fx-input" name={`rewardDay${index + 1}`} defaultValue={day} inputMode="decimal" required />
          </label>
        ))}
      </div>
      <label className="fx-field">
        <span className="fx-label">Monthly cap</span>
        <input className="fx-input" name="rewardCap" defaultValue={values.rewardCap} inputMode="decimal" required />
      </label>
      {state.error ? <p className="text-sm text-danger">{labels.invalid}</p> : null}
      {state.notice ? <p className="text-sm text-accent-text">{labels.saved}</p> : null}
      <button className="fx-btn fx-btn-primary w-fit">{labels.save}</button>
    </form>
  );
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
