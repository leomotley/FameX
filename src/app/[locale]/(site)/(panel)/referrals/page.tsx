import { getTranslations } from "next-intl/server";
import { CopyLink } from "@/components/copy-link";
import { PageHead } from "@/components/page-head";
import { bpsToPercent, formatCount, formatPence } from "@/lib/format";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { requireUser } from "@/lib/session";
import { headers } from "next/headers";

export default async function ReferralsPage() {
  const user = await requireUser();
  const [settings, invited, people, earned, t] = await Promise.all([
    getSettings(),
    prisma.user.count({ where: { referredById: user.id } }),
    prisma.user.findMany({ where: { referredById: user.id }, orderBy: { createdAt: "desc" }, take: 20, select: { id: true, email: true, createdAt: true } }),
    prisma.ledgerEntry.aggregate({ where: { userId: user.id, reason: "referral" }, _sum: { amountPence: true } }),
    getTranslations("referrals"),
  ]);
  const headerStore = await headers();
  const host = headerStore.get("x-forwarded-host") ?? headerStore.get("host") ?? "localhost:3000";
  const proto = headerStore.get("x-forwarded-proto") ?? "http";
  const link = `${proto}://${host}/sign-up?ref=${user.referralCode}`;
  return (
    <section>
      <PageHead title={t("title")} balancePence={user.balancePence} />
      <article className="mt-6 rounded-[16px] border border-line bg-surface p-5">
        <p className="text-sm font-medium">{t("link")}</p>
        <div className="mt-3">
          <CopyLink value={link} copy={t("copy")} copied={t("copied")} />
        </div>
        <p className="mt-3 text-sm text-ink-muted">{settings.referralEnabled ? t("body", { percent: bpsToPercent(settings.referralBps) }) : t("off")}</p>
      </article>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <article className="rounded-[16px] border border-line bg-surface p-6">
          <p className="caption text-ink-muted">{t("invited")}</p>
          <p className="stat mt-2">{formatCount(invited)}</p>
        </article>
        <article className="rounded-[16px] border border-line bg-surface p-6">
          <p className="caption text-ink-muted">{t("earned")}</p>
          <p className="stat mt-2">{formatPence(earned._sum.amountPence ?? 0)}</p>
        </article>
      </div>
      {people.length > 0 ? (
        <article className="mt-4 rounded-[16px] border border-line bg-surface p-5">
          <h2 className="text-sm font-medium">People you invited</h2>
          <div className="mt-2">
            {people.map((person) => (
              <div key={person.id} className="border-t border-line py-3">
                <p className="text-sm">{maskEmail(person.email)}</p>
                <p className="text-sm text-ink-muted">{new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short" }).format(person.createdAt)}</p>
              </div>
            ))}
          </div>
        </article>
      ) : null}
    </section>
  );
}

function maskEmail(email: string) {
  const [name, domain] = email.split("@");
  if (!domain) return email;
  return `${name.slice(0, 1)}***@${domain}`;
}
