import Link from "next/link";
import { Check, ChevronLeft, ExternalLink, RotateCcw, X } from "lucide-react";
import { notFound } from "next/navigation";
import { CopyValue } from "@/components/admin/copy-value";
import { StatusPill } from "@/components/admin/status-pill";
import { avatarFor } from "@/lib/avatars";
import { FxImg } from "@/components/fx-img";
import { decideTopUpAction, reopenTopUpAction } from "@/lib/actions/funds";
import { syncPaypalTopUp } from "@/lib/paypal-sync";
import { formatDateTime, formatPence } from "@/lib/format";
import { prisma } from "@/lib/db";

export default async function AdminTopUpPage({ params }: { params: Promise<{ topUpId: string }> }) {
  const { topUpId } = await params;
  const current = await prisma.topUp.findUnique({ where: { id: topUpId }, include: { method: true } });
  if (current) await syncPaypalTopUp(current);
  const topUp = await prisma.topUp.findUnique({ where: { id: topUpId }, include: { user: true, method: true } });
  if (!topUp) notFound();
  const waiting = topUp.status === "pending";
  const rejected = topUp.status === "rejected";
  const paypal = topUp.method.provider === "paypal";
  const paypalUrl = paypal
    ? topUp.method.sandbox
      ? `https://www.sandbox.paypal.com/activity/payment/${encodeURIComponent(topUp.reference)}`
      : `https://www.paypal.com/activity/payment/${encodeURIComponent(topUp.reference)}`
    : null;

  return (
    <section>
      <Link href="/admin/payments" className="inline-flex items-center gap-1 text-sm text-ink-muted hover:text-ink">
        <ChevronLeft size={16} strokeWidth={1.5} />
        Payments
      </Link>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="stat text-3xl">{formatPence(topUp.amountPence)}</h1>
            {waiting ? <StatusPill tone="warn">{paypal ? "Waiting" : "Needs review"}</StatusPill> : null}
            {rejected ? <StatusPill tone="danger">Rejected</StatusPill> : null}
            {topUp.status === "approved" ? <StatusPill tone="success">Approved</StatusPill> : null}
          </div>
          <div className="mt-2">
            <CopyValue value={topUp.reference} label="Copy reference" />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {rejected ? (
            <form action={reopenTopUpAction}>
              <input type="hidden" name="id" value={topUp.id} />
              <button className="fx-btn fx-btn-outline">
                <RotateCcw size={16} strokeWidth={1.5} />
                Reopen
              </button>
            </form>
          ) : null}
          {waiting && !paypal ? (
            <>
              <form action={decideTopUpAction}>
                <input type="hidden" name="id" value={topUp.id} />
                <input type="hidden" name="decision" value="approve" />
                <button className="fx-btn fx-btn-primary">
                  <Check size={16} strokeWidth={1.5} />
                  Approve
                </button>
              </form>
              <form action={decideTopUpAction}>
                <input type="hidden" name="id" value={topUp.id} />
                <input type="hidden" name="decision" value="reject" />
                <input type="hidden" name="reason" value="Rejected by admin" />
                <button className="fx-btn fx-btn-outline">
                  <X size={16} strokeWidth={1.5} />
                  Reject
                </button>
              </form>
            </>
          ) : null}
          {paypalUrl ? (
            <a className="fx-btn fx-btn-outline" href={paypalUrl} target="_blank" rel="noreferrer">
              <ExternalLink size={16} strokeWidth={1.5} />
              Open in PayPal
            </a>
          ) : null}
        </div>
      </div>

      {rejected && topUp.rejectReason ? (
        <p className="mt-6 flex items-start gap-2 rounded-[16px] border border-[color-mix(in_srgb,var(--danger)_35%,var(--line))] bg-[color-mix(in_srgb,var(--danger)_10%,transparent)] px-4 py-3 text-sm text-danger">
          Rejected: {topUp.rejectReason}
        </p>
      ) : null}

      <div className="mt-6 grid items-start gap-4 lg:grid-cols-[minmax(0,1.3fr)_minmax(16rem,0.7fr)]">
        <div className="rounded-[16px] border border-line bg-surface p-4">
          <h2 className="h3">Details</h2>
          <dl className="mt-3 grid gap-0">
            <DetailRow
              label="Customer"
              value={
                <Link href={`/admin/customers/${topUp.userId}`} className="inline-flex items-center gap-2 text-ink">
                  <FxImg src={topUp.user.image || avatarFor(topUp.user.id)} alt="" width={24} height={24} className="size-6 rounded-full" />
                  {topUp.user.email}
                </Link>
              }
            />
            <DetailRow label="Method" value={topUp.method.name} />
            <DetailRow label="Added to balance" value={<span className="figure">{formatPence(topUp.amountPence)}</span>} />
            <DetailRow label="Fee" value={<span className="figure">{formatPence(topUp.feePence)}</span>} />
            <DetailRow label="Customer pays" value={<span className="figure">{formatPence(topUp.amountPence + topUp.feePence)}</span>} />
            <DetailRow label="Reference" value={<CopyValue value={topUp.reference} label="Copy reference" />} />
          </dl>
        </div>
        <div className="rounded-[16px] border border-line bg-surface p-4">
          <h2 className="h3">Timeline</h2>
          <ol className="mt-4 grid gap-4">
            <li className="flex gap-3">
              <span className="mt-1.5 size-2.5 shrink-0 rounded-full bg-line-strong" />
              <div>
                <p className="text-sm font-medium">Requested</p>
                <p className="mt-0.5 text-sm text-ink-muted">{formatDateTime(topUp.createdAt)}</p>
              </div>
            </li>
            {topUp.decidedAt ? (
              <li className="flex gap-3">
                <span className={`mt-1.5 size-2.5 shrink-0 rounded-full ${rejected ? "bg-danger" : "bg-accent"}`} />
                <div>
                  <p className="text-sm font-medium">{rejected ? "Rejected" : "Approved"}</p>
                  <p className="mt-0.5 text-sm text-ink-muted">{formatDateTime(topUp.decidedAt)}</p>
                </div>
              </li>
            ) : null}
          </ol>
          {paypal ? <p className="mt-4 text-xs text-ink-muted">The amount is added to the balance only after PayPal confirms it.</p> : null}
        </div>
      </div>
    </section>
  );
}

function DetailRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="grid gap-1 border-b border-line py-3 last:border-0 sm:grid-cols-[9rem_1fr]">
      <dt className="text-sm text-ink-muted">{label}</dt>
      <dd className="break-all text-sm">{value}</dd>
    </div>
  );
}
