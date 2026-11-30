"use client";

import { useActionState, useState } from "react";
import { deletePaymentMethodAction, savePaymentMethodAction, setPaymentMethodEnabledAction, testPaypalAction } from "@/lib/actions/admin";
import { Checkbox } from "@/components/ui/checkbox";

export function MethodForm({
  t,
  method,
  drawer = false,
}: {
  t: { name: string; instructions: string; feeHelp: string; minimum: string; maximum: string; fixedFee: string; variableFee: string; sort: string; methodOn: string; save: string; add: string };
  method?: { id: string; name: string; instructions: string; min: string; max: string; fixed: string; variable: string; sort: number; enabled: boolean; provider: string; clientId: string; secretSet: boolean; sandbox: boolean };
  drawer?: boolean;
}) {
  const [provider, setProvider] = useState(method?.provider ?? "manual");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [removed, remove] = useActionState(deletePaymentMethodAction, {});
  const [checked, check] = useActionState(testPaypalAction, {});
  const paypal = provider === "paypal";
  return (
    <div className={drawer ? "grid gap-3" : "mt-4 grid gap-3 rounded-[16px] border border-line p-4"}>
    <form action={savePaymentMethodAction} className="grid gap-3">
      {drawer ? null : <h2 className="h3">{method ? `Edit ${method.name}` : "Add method"}</h2>}
      {method ? <input type="hidden" name="id" value={method.id} /> : null}
      <input type="hidden" name="provider" value={provider} />
      <label className="fx-field">
        <span className="fx-label">Type</span>
        <select className="fx-input" value={provider} onChange={(event) => setProvider(event.target.value)}>
          <option value="manual">Manual</option>
          <option value="paypal">PayPal</option>
        </select>
      </label>
      <label className="fx-field">
        <span className="fx-label">{t.name}</span>
        <input className="fx-input" name="name" defaultValue={method?.name ?? ""} required />
      </label>
      <label className="fx-field">
        <span className="fx-label">{t.instructions}</span>
        <textarea className="fx-input h-auto min-h-24 py-3" name="instructions" defaultValue={method?.instructions} required={!paypal} />
      </label>
      {paypal ? (
        <>
          <label className="fx-field">
            <span className="fx-label">PayPal client ID</span>
            <input className="fx-input" name="clientId" defaultValue={method?.clientId ?? ""} autoComplete="off" required />
          </label>
          <label className="fx-field">
            <span className="fx-label">PayPal secret</span>
            <input className="fx-input" name="clientSecret" placeholder={method?.secretSet ? "Saved. Enter a new secret to replace it." : "From the PayPal REST app"} autoComplete="off" required={!method?.secretSet} />
          </label>
          <Checkbox name="sandbox" label="Sandbox" defaultChecked={method?.sandbox ?? true} />
        </>
      ) : null}
      <p className="text-sm text-ink-muted">{t.feeHelp}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="fx-field">
          <span className="fx-label">{t.minimum}</span>
          <input className="fx-input" name="min" defaultValue={method?.min ?? "5"} inputMode="decimal" required />
        </label>
        <label className="fx-field">
          <span className="fx-label">{t.maximum}</span>
          <input className="fx-input" name="max" defaultValue={method?.max ?? "500"} inputMode="decimal" required />
        </label>
        <label className="fx-field">
          <span className="fx-label">{t.fixedFee}</span>
          <input className="fx-input" name="fixed" defaultValue={method?.fixed ?? "0"} inputMode="decimal" />
        </label>
        <label className="fx-field">
          <span className="fx-label">{t.variableFee}</span>
          <input className="fx-input" name="variable" defaultValue={method?.variable ?? "0"} inputMode="decimal" />
        </label>
      </div>
      <label className="fx-field">
        <span className="fx-label">{t.sort}</span>
        <input className="fx-input" name="sort" defaultValue={method?.sort ?? 0} required />
      </label>
      <Checkbox name="enabled" label={t.methodOn} defaultChecked={method?.enabled ?? true} />
      <div className="flex flex-wrap items-center gap-2">
        <button className={drawer ? "fx-btn fx-btn-primary w-full" : "fx-btn fx-btn-outline w-fit"}>{method ? "Save changes" : t.add}</button>
      </div>
    </form>
      {method ? (
        <div className="flex flex-wrap items-center gap-2">
          <form action={setPaymentMethodEnabledAction}>
            <input type="hidden" name="id" value={method.id} />
            <input type="hidden" name="enabled" value={method.enabled ? "0" : "1"} />
            <button className="fx-btn fx-btn-outline">{method.enabled ? "Turn off" : "Turn on"}</button>
          </form>
          <button type="button" className="fx-btn fx-btn-danger" onClick={() => setConfirmDelete(true)}>
            Delete
          </button>
          {paypal ? (
            <form action={check}>
              <input type="hidden" name="id" value={method.id} />
              <button className="fx-btn fx-btn-outline">Check PayPal</button>
            </form>
          ) : null}
        </div>
      ) : null}
      {checked.error ? <p className="text-sm text-danger">{checked.error}</p> : null}
      {checked.notice ? <p className="text-sm text-accent-text">{checked.notice}</p> : null}
      {method && confirmDelete ? (
        <div className="fx-overlay fixed inset-0 z-[80] grid place-items-center bg-black/60 p-4 backdrop-blur-md" onClick={() => setConfirmDelete(false)}>
          <div className="grid w-[min(24rem,100%)] gap-3 rounded-[16px] border border-line bg-bg p-5" onClick={(event) => event.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="delete-method-title">
            <h2 id="delete-method-title" className="h3">Delete {method.name}?</h2>
            <p className="text-sm text-ink-muted">This removes the method. If it already has payments, use Turn off. Customers will no longer see it.</p>
            {removed.error ? <p className="text-sm text-danger">{removed.error}</p> : null}
            <div className="flex flex-wrap gap-2">
              <button type="button" className="fx-btn fx-btn-outline" onClick={() => setConfirmDelete(false)}>
                Cancel
              </button>
              {method.enabled ? (
                <form action={setPaymentMethodEnabledAction}>
                  <input type="hidden" name="id" value={method.id} />
                  <input type="hidden" name="enabled" value="0" />
                  <button className="fx-btn fx-btn-outline">Turn off</button>
                </form>
              ) : null}
              <form action={remove}>
                <input type="hidden" name="id" value={method.id} />
                <button className="fx-btn fx-btn-danger">Delete</button>
              </form>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
