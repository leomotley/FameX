import Link from "next/link";
import { Check, X } from "lucide-react";
import { notFound } from "next/navigation";
import { IconButton } from "@/components/icon-button";
import { decideTopUpAction } from "@/lib/actions/funds";
import { syncPaypalTopUp } from "@/lib/paypal-sync";
import { formatDateTime, formatPence } from "@/lib/format";
import { prisma } from "@/lib/db";

export default async function AdminTopUpPage({ params }: { params: Promise<{ topUpId: string }> }) {
  const { topUpId } = await params;
  const current = await prisma.topUp.findUnique({ where: { id: topUpId }, include: { method: true } });
  if (current) await syncPaypalTopUp(current);
  const topUp = await prisma.topUp.findUnique({ where: { id: topUpId }, include: { user: true, method: true } });
  if (!topUp) notFound();
  const rows = [
    ["Status", topUp.status],
    ["Customer", topUp.user.email],
    ["Method", topUp.method.name],
    ["Balance", formatPence(topUp.amountPence)],
    ["Fee", formatPence(topUp.feePence)],
    ["Customer pays", formatPence(topUp.amountPence + topUp.feePence)],
    ["Reference", topUp.reference],
    ["Requested", formatDateTime(topUp.createdAt)],
    ["Decided", topUp.decidedAt ? formatDateTime(topUp.decidedAt) : "None"],
    ["Rejection", topUp.rejectReason || "None"],
  ];
  return (
    <section>
      <Link href="/admin/payments" className="text-sm text-ink-muted">
        Payments
      </Link>
      <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="h1">{topUp.reference}</h1>
          <p className="mt-2 text-ink-muted">{topUp.user.name}</p>
        </div>
        {topUp.status === "pending" && topUp.method.provider !== "paypal" ? (
          <div className="flex items-center gap-2">
            <form action={decideTopUpAction}>
              <input type="hidden" name="id" value={topUp.id} />
              <input type="hidden" name="decision" value="approve" />
              <IconButton label="Approve">
                <Check size={16} strokeWidth={1.5} />
              </IconButton>
            </form>
            <form action={decideTopUpAction}>
              <input type="hidden" name="id" value={topUp.id} />
              <input type="hidden" name="decision" value="reject" />
              <input type="hidden" name="reason" value="Rejected" />
              <IconButton label="Reject">
                <X size={16} strokeWidth={1.5} />
              </IconButton>
            </form>
          </div>
        ) : null}
      </div>
      <dl className="mt-8 grid gap-3">
        {rows.map(([label, value]) => (
          <div key={label} className="grid gap-1 border-b border-line py-3 sm:grid-cols-[10rem_1fr]">
            <dt className="text-sm text-ink-muted">{label}</dt>
            <dd className="break-all">
              {label === "Customer" ? <Link href={`/admin/customers/${topUp.userId}`}>{value}</Link> : value}
            </dd>
          </div>
        ))}
      </dl>
      {topUp.method.instructions ? <p className="mt-6 whitespace-pre-wrap text-sm text-ink-muted">{topUp.method.instructions}</p> : null}
    </section>
  );
}
