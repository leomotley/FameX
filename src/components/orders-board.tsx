"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Check } from "lucide-react";
import { PlatformIcon } from "./platform-icon";
import { TextInput } from "./ui/field";

export type OrderRow = {
  id: string;
  number: number;
  name: string;
  platform: string;
  link: string;
  quantity: string;
  charge: string;
  status: string;
  bucket: "progress" | "completed" | "cancelled";
  date: string;
};

export function OrdersBoard({ orders, empty }: { orders: OrderRow[]; empty: string }) {
  const [bucket, setBucket] = useState<"all" | OrderRow["bucket"]>("all");
  const [query, setQuery] = useState("");
  const counts = useMemo(
    () => ({
      all: orders.length,
      progress: orders.filter((order) => order.bucket === "progress").length,
      completed: orders.filter((order) => order.bucket === "completed").length,
      cancelled: orders.filter((order) => order.bucket === "cancelled").length,
    }),
    [orders],
  );
  const visible = orders.filter((order) => {
    if (bucket !== "all" && order.bucket !== bucket) return false;
    const needle = query.trim().toLowerCase();
    return !needle || `${order.number} ${order.name} ${order.link} ${order.status}`.toLowerCase().includes(needle);
  });
  const filters = [
    ["all", "All", counts.all],
    ["progress", "In progress", counts.progress],
    ["completed", "Completed", counts.completed],
    ["cancelled", "Cancelled", counts.cancelled],
  ] as const;
  return (
    <div>
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div className="w-full md:order-2 md:w-64">
          <TextInput value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search orders" aria-label="Search orders" />
        </div>
        <div className="flex gap-2 overflow-x-auto md:order-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {filters.map(([id, label, count]) => (
            <button
              key={id}
              type="button"
              aria-pressed={bucket === id}
              className={`h-9 shrink-0 rounded-full px-3 text-sm ${bucket === id ? "bg-accent font-medium text-accent-ink" : "border border-line-strong text-ink"}`}
              onClick={() => setBucket(id)}
            >
              {label} {count}
            </button>
          ))}
        </div>
      </div>
      {visible.length === 0 ? <p className="mt-6 text-ink-muted">{empty}</p> : null}
      {visible.length > 0 ? (
        <ul className="mt-2 divide-y divide-line md:hidden">
          {visible.map((order) => (
            <li key={order.id} className="py-4">
              <Link href={`/orders?order=${order.number}`} className="block">
                <span className="flex items-center gap-2 text-sm font-medium">
                  <PlatformIcon name={order.platform} />
                  {order.name}
                </span>
                <span className="mt-1 block">
                  <StatusBadge status={order.status} bucket={order.bucket} />
                </span>
                <span className="mt-1 block text-xs text-ink-muted">
                  #{order.number}, {order.quantity} {order.charge} {order.date}
                </span>
              </Link>
              {order.link ? (
                <a
                  href={externalHref(order.link)}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-1 block truncate text-sm text-ink-muted underline decoration-line underline-offset-2 hover:text-ink"
                >
                  {order.link.replace(/^https?:\/\//, "")}
                </a>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
      {visible.length > 0 ? (
        <div className="mt-4 hidden overflow-x-auto rounded-[16px] border border-line md:block">
          <table className="w-full min-w-[44rem] text-left text-sm">
            <thead className="text-ink-muted">
              <tr className="border-b border-line">
                {["Order", "Service", "Link", "Quantity", "Charge", "Status", "Date"].map((heading) => (
                  <th key={heading} className="px-4 py-3 font-medium">
                    {heading}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {visible.map((order) => (
                <tr key={order.id} className="border-b border-line last:border-0">
                  <td className="px-4 py-3">
                    <Link href={`/orders?order=${order.number}`} className="text-ink-muted">
                      #{order.number}
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    <span className="flex items-center gap-2">
                      <PlatformIcon name={order.platform} />
                      <span>{order.name}</span>
                    </span>
                  </td>
                  <td className="max-w-48 px-4 py-3">
                    {order.link ? (
                      <a
                        href={externalHref(order.link)}
                        target="_blank"
                        rel="noreferrer"
                        className="block truncate text-ink-muted underline decoration-line underline-offset-2 hover:text-ink"
                        title={order.link}
                      >
                        {order.link.replace(/^https?:\/\//, "")}
                      </a>
                    ) : (
                      <span className="text-ink-muted">None</span>
                    )}
                  </td>
                  <td className="px-4 py-3 tabular-nums">{order.quantity}</td>
                  <td className="px-4 py-3 tabular-nums">{order.charge}</td>
                  <td className="px-4 py-3">
                    <StatusBadge status={order.status} bucket={order.bucket} />
                  </td>
                  <td className="px-4 py-3 text-ink-muted">{order.date}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}

function externalHref(link: string) {
  return /^https?:\/\//i.test(link) ? link : `https://${link}`;
}

function StatusBadge({ status, bucket }: { status: string; bucket: OrderRow["bucket"] }) {
  if (bucket === "progress") return <span className="rounded-full bg-accent px-2 py-0.5 text-xs font-medium text-accent-ink">{status}</span>;
  if (bucket === "cancelled") return <span className="rounded-full bg-danger px-2 py-0.5 text-xs font-medium text-white">{status}</span>;
  return (
    <span className="inline-flex items-center gap-1 text-xs text-ink-muted">
      <Check size={14} strokeWidth={1.5} aria-hidden />
      {status}
    </span>
  );
}
