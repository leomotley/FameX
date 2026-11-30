"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import { GripVertical, MoreHorizontal, Plus, X } from "lucide-react";
import { MethodForm } from "@/components/admin/method-form";
import { reorderPaymentMethodsAction, setPaymentMethodEnabledAction } from "@/lib/actions/admin";
import { formatPence } from "@/lib/format";

export type MethodRow = {
  id: string;
  name: string;
  instructions: string;
  min: string;
  max: string;
  fixed: string;
  variable: string;
  sort: number;
  enabled: boolean;
  provider: string;
  clientId: string;
  secretSet: boolean;
  sandbox: boolean;
  minPence: number;
  maxPence: number;
  feeFixedPence: number;
  feeVariableBps: number;
};

function feeLabel(method: MethodRow) {
  const parts = [];
  if (method.feeFixedPence > 0) parts.push(formatPence(method.feeFixedPence));
  if (method.feeVariableBps > 0) parts.push(`${(method.feeVariableBps / 100).toFixed(2)}%`);
  return parts.length ? parts.join(" + ") : "No fee";
}

export function MethodsBoard({
  methods,
  labels,
}: {
  methods: MethodRow[];
  labels: {
    name: string;
    instructions: string;
    feeHelp: string;
    minimum: string;
    maximum: string;
    fixedFee: string;
    variableFee: string;
    sort: string;
    methodOn: string;
    save: string;
    add: string;
  };
}) {
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [rows, setRows] = useState(methods);
  const [baseline, setBaseline] = useState(methods);
  const [dragging, setDragging] = useState<string | null>(null);
  const [, startReorder] = useTransition();
  const dragId = useRef<string | null>(null);
  if (baseline !== methods) {
    setBaseline(methods);
    setRows(methods);
  }
  const current = useMemo(() => rows.find((method) => method.id === editing) ?? null, [editing, rows]);

  function dropOn(overId: string) {
    const fromId = dragId.current;
    if (!fromId || fromId === overId) return;
    setRows((currentRows) => {
      const from = currentRows.findIndex((row) => row.id === fromId);
      const to = currentRows.findIndex((row) => row.id === overId);
      if (from < 0 || to < 0) return currentRows;
      const next = currentRows.slice();
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });
  }

  function finishDrag() {
    const fromId = dragId.current;
    dragId.current = null;
    setDragging(null);
    if (!fromId) return;
    setRows((currentRows) => {
      const nextIds = currentRows.map((row) => row.id);
      const unchanged = nextIds.length === methods.length && nextIds.every((id, index) => id === methods[index]?.id);
      if (!unchanged) {
        startReorder(() => {
          void reorderPaymentMethodsAction(nextIds);
        });
      }
      return currentRows;
    });
  }

  return (
    <>
      <div className="mt-2 flex flex-wrap items-center justify-end gap-3">
        <button type="button" className="fx-btn fx-btn-primary fx-btn-sm" onClick={() => setEditing("new")}>
          <Plus size={16} strokeWidth={1.5} />
          Add method
        </button>
      </div>
      <div className="mt-4 overflow-x-auto rounded-[16px] border border-line">
        <table className="w-full min-w-[48rem] text-left text-sm">
          <thead className="border-b border-line bg-surface text-ink-muted">
            <tr>
              <th className="w-10 px-3 py-3" />
              <th className="px-3 py-3 font-medium">Method</th>
              <th className="px-3 py-3 font-medium">Type</th>
              <th className="px-3 py-3 font-medium">Deposit</th>
              <th className="px-3 py-3 font-medium">Fee</th>
              <th className="px-3 py-3 font-medium">Available</th>
              <th className="px-3 py-3 font-medium text-right">Actions</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((method) => (
              <tr
                key={method.id}
                className={`border-b border-line last:border-0 hover:bg-surface/70 ${dragging === method.id ? "opacity-50" : ""}`}
                onDragOver={(event) => {
                  event.preventDefault();
                  event.dataTransfer.dropEffect = "move";
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  dropOn(method.id);
                }}
              >
                <td className="px-3 py-3 text-ink-muted">
                  <button
                    type="button"
                    draggable
                    aria-label={`Reorder ${method.name}`}
                    className="cursor-grab text-ink-muted active:cursor-grabbing"
                    onDragStart={(event) => {
                      dragId.current = method.id;
                      setDragging(method.id);
                      event.dataTransfer.effectAllowed = "move";
                      event.dataTransfer.setData("text/plain", method.id);
                    }}
                    onDragEnd={finishDrag}
                  >
                    <GripVertical size={16} strokeWidth={1.5} aria-hidden />
                  </button>
                </td>
                <td className="px-3 py-3 font-medium">{method.name}</td>
                <td className="px-3 py-3 capitalize text-ink-muted">{method.provider === "paypal" ? "PayPal" : "Manual"}</td>
                <td className="px-3 py-3 text-ink-muted">
                  {formatPence(method.minPence)} – {formatPence(method.maxPence)}
                </td>
                <td className="px-3 py-3 text-ink-muted">{feeLabel(method)}</td>
                <td className="px-3 py-3">
                  <form action={setPaymentMethodEnabledAction}>
                    <input type="hidden" name="id" value={method.id} />
                    <input type="hidden" name="enabled" value={method.enabled ? "0" : "1"} />
                    <button
                      type="submit"
                      className={`relative h-6 w-11 rounded-full transition-colors ${method.enabled ? "bg-accent" : "bg-line-strong"}`}
                      aria-label={method.enabled ? "Turn off" : "Turn on"}
                    >
                      <span className={`absolute top-0.5 size-5 rounded-full bg-bg transition-transform ${method.enabled ? "left-5" : "left-0.5"}`} />
                    </button>
                  </form>
                </td>
                <td className="px-3 py-3">
                  <div className="flex justify-end">
                    <button type="button" className="fx-icon-btn" aria-label={`Edit ${method.name}`} onClick={() => setEditing(method.id)}>
                      <MoreHorizontal size={16} strokeWidth={1.5} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {editing ? (
        <div className="fixed inset-0 z-[80]">
          <button type="button" className="absolute inset-0 bg-black/50" aria-label="Close" onClick={() => setEditing(null)} />
          <div className="absolute inset-y-0 right-0 w-full max-w-md overflow-y-auto border-l border-line bg-bg p-5 shadow-[0_12px_40px_rgba(0,0,0,0.18)]">
            <div className="mb-4 flex items-center justify-between gap-3">
              <h2 className="h2">{editing === "new" ? "Add method" : `Edit ${current?.name ?? "method"}`}</h2>
              <button type="button" className="fx-icon-btn" aria-label="Close" onClick={() => setEditing(null)}>
                <X size={16} strokeWidth={1.5} />
              </button>
            </div>
            <MethodForm t={labels} method={editing === "new" ? undefined : current ?? undefined} drawer />
          </div>
        </div>
      ) : null}
    </>
  );
}
