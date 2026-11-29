import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ListToolbar } from "@/components/admin/list-toolbar";
import { LedgerList } from "@/components/ledger-list";
import { ledgerViews } from "@/lib/ledger-copy";
import { Tip } from "@/components/tip";
import { PAGE_SIZE, listState } from "@/lib/admin-list";
import { prisma } from "@/lib/db";
import { formatPence } from "@/lib/format";
import { requireUser } from "@/lib/session";
import type { Prisma } from "@prisma/client";

const sorts = [
  { value: "createdAt", label: "Date" },
  { value: "amountPence", label: "Amount" },
];

const filters = [
  { value: "", label: "All" },
  { value: "in", label: "Money in" },
  { value: "out", label: "Money out" },
  { value: "welcome", label: "Welcome credit" },
  { value: "reward", label: "Daily reward" },
  { value: "topup", label: "Top-up" },
  { value: "referral", label: "Referral" },
  { value: "adjustment", label: "Adjustment" },
  { value: "order", label: "Order" },
  { value: "refund", label: "Refund" },
];

const reasons = new Set(["reward", "topup", "referral", "adjustment", "order", "refund"]);

function filterClause(filter: string): Prisma.LedgerEntryWhereInput | null {
  if (filter === "in") return { amountPence: { gt: 0 } };
  if (filter === "out") return { amountPence: { lt: 0 } };
  if (filter === "welcome") return { reason: "reward", note: "welcome" };
  if (filter === "reward") return { reason: "reward", NOT: { note: "welcome" } };
  if (reasons.has(filter)) return { reason: filter };
  return null;
}

function ledgerWhere(userId: string, filter: string, q: string): Prisma.LedgerEntryWhereInput {
  const and: Prisma.LedgerEntryWhereInput[] = [{ userId }];
  const selected = filterClause(filter);
  if (selected) and.push(selected);
  if (q) {
    const needle = q.toLowerCase();
    const or: Prisma.LedgerEntryWhereInput[] = [{ note: { contains: q } }];
    for (const item of filters) {
      if (!item.value || !item.label.toLowerCase().includes(needle)) continue;
      const clause = filterClause(item.value);
      if (clause) or.push(clause);
    }
    and.push({ OR: or });
  }
  return { AND: and };
}

export default async function BalancePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string; sort?: string; dir?: string; filter?: string }>;
}) {
  const user = await requireUser();
  const state = listState(await searchParams, "createdAt");
  const sort = sorts.some((item) => item.value === state.sort) ? state.sort : "createdAt";
  const filter = filters.some((item) => item.value === state.filter) ? state.filter : "";
  const where = ledgerWhere(user.id, filter, state.q);
  const [entries, total] = await Promise.all([
    prisma.ledgerEntry.findMany({
      where,
      orderBy: { [sort]: state.dir },
      skip: (state.page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    prisma.ledgerEntry.count({ where }),
  ]);
  return (
    <section>
      <div className="flex items-center gap-3">
        <Tip label="Account">
          <Link href="/account" className="fx-icon-btn" aria-label="Account">
            <ArrowLeft size={16} strokeWidth={1.5} />
          </Link>
        </Tip>
        <h1 className="h1">Balance</h1>
      </div>
      <p className="stat mt-6">{formatPence(user.balancePence)}</p>
      <ListToolbar
        path="/account/balance"
        state={{ ...state, sort, filter }}
        total={total}
        sorts={sorts}
        filters={filters}
        searchLabel="Search notes"
      />
      <LedgerList entries={await ledgerViews(entries, "customer")} empty={state.q || filter ? "Nothing matches." : "No balance activity yet."} />
    </section>
  );
}
