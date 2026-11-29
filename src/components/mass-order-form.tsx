"use client";

import { useActionState, useState } from "react";
import { massOrderAction, type MassState } from "@/lib/actions/orders";
import { formatPence } from "@/lib/format";
import { useFormTone } from "./claim-fx";
import { Field, TextArea } from "./ui/field";

export function MassOrderForm({
  labels,
  errors,
}: {
  labels: { help: string; example: string; preview: string; place: string; stopped: string };
  errors: Record<string, string>;
}) {
  const [state, action] = useActionState(massOrderAction, {} as MassState);
  const [batch] = useState(() => crypto.randomUUID().replace(/-/g, ""));
  const failed = state.lines?.some((line) => !line.ok) ? "invalid" : undefined;
  useFormTone(failed);
  const rows = state.lines ?? [];
  const total = rows.reduce((sum, line) => {
    const charge = Number(line.text.split("|")[2]);
    return line.ok && line.text.includes("|preview|") ? sum + charge : sum;
  }, 0);
  return (
    <form action={action} className="grid min-w-0 max-w-full grid-cols-1 items-start gap-4 lg:grid-cols-2">
      <input type="hidden" name="batch" value={batch} />
      <article className="rounded-[16px] border border-line bg-surface p-5">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-sm font-medium">Orders</h2>
          <span className="rounded-full border border-line px-2 py-1 text-xs text-ink-muted">service id | link | quantity</span>
        </div>
        <div className="mt-4">
          <Field label={labels.help}>
            <TextArea name="lines" required placeholder={labels.example} invalid={Boolean(failed)} aria-invalid={Boolean(failed)} className="font-mono" />
          </Field>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3">
          <button className="fx-btn fx-btn-outline w-full" name="intent" value="preview">
            {labels.preview}
          </button>
          <button className="fx-btn fx-btn-primary w-full" name="intent" value="place">
            {labels.place}
          </button>
        </div>
      </article>
      <article className="rounded-[16px] border border-line bg-surface p-5">
        <h2 className="text-sm font-medium">Preview</h2>
        {rows.length === 0 ? <p className="mt-4 text-sm text-ink-muted">Preview charges to see each line.</p> : null}
        {rows.length > 0 ? (
          <>
          <div className="mt-4 divide-y divide-line md:hidden">
            {rows.map((line) => {
              const [number, kind, extra] = line.text.split("|");
              return (
                <div key={line.text} className="py-3 text-sm">
                  <p className="font-medium">
                    {number} {line.ok ? "Ready" : <span className="text-danger">{describe(line.text, errors, labels.stopped)}</span>}
                  </p>
                  <p className="text-ink-muted">{kind === "preview" ? formatPence(Number(extra)) : "–"}</p>
                </div>
              );
            })}
          </div>
          <table className="mt-4 hidden w-full text-left text-sm md:table">
            <thead className="text-ink-muted">
              <tr>
                <th className="py-2 font-medium">Line</th>
                <th className="py-2 font-medium">Result</th>
                <th className="py-2 text-right font-medium">Charge</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((line) => {
                const [number, kind, extra] = line.text.split("|");
                return (
                  <tr key={line.text} className="border-t border-line">
                    <td className="py-2">{number}</td>
                    <td className={`py-2 ${line.ok ? "" : "text-danger"}`}>{line.ok ? "Ready" : describe(line.text, errors, labels.stopped)}</td>
                    <td className="py-2 text-right tabular-nums">{kind === "preview" ? formatPence(Number(extra)) : "–"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          </>
        ) : null}
        {total > 0 ? <p className="mt-4 text-sm font-semibold">Total {formatPence(total)}</p> : null}
      </article>
    </form>
  );
}

function describe(text: string, errors: Record<string, string>, stopped: string) {
  const [line, kind, extra] = text.split("|");
  if (kind === "insufficient") return `Line ${line}: ${errors.insufficient ?? ""} ${stopped}`;
  if (kind && errors[kind]) return `Line ${line}: ${errors[kind]}`;
  if (kind === "preview") return `Line ${line}: ${formatPence(Number(extra))}`;
  if (kind && !Number.isNaN(Number(kind))) return `Line ${line}: order ${kind}`;
  return `Line ${line}`;
}
