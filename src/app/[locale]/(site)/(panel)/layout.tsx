import { getTranslations } from "next-intl/server";
import { ImpersonationBar } from "@/components/impersonation-bar";
import { RewardMoments } from "@/components/reward-moments";
import { Shell } from "@/components/shell";
import { SignOutButton } from "@/components/sign-out-button";
import { catalogueCopy } from "@/lib/catalogue-name";
import { prisma } from "@/lib/db";
import { ensureAvatar } from "@/lib/avatars";
import { ensureWelcome, rewardState } from "@/lib/rewards";
import { MaintenanceNotice } from "@/components/maintenance";
import { TopUpProvider } from "@/components/top-up";
import { isStaff } from "@/lib/roles";
import { impersonation, requireUser } from "@/lib/session";
import { getSettings } from "@/lib/settings";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const [user, viewing, settings] = await Promise.all([requireUser(), impersonation(), getSettings()]);
  const closed = settings.maintenance && !isStaff(user.role);
  const image = await ensureAvatar(user.id, user.image);
  const [welcome, reward, finished] = await Promise.all([
    ensureWelcome(user.id),
    rewardState(user.id),
    prisma.order.findMany({
      where: { userId: user.id, status: { in: ["Completed", "Partial"] } },
      orderBy: { updatedAt: "desc" },
      take: 5,
      include: { service: true },
    }),
  ]);
  const [t, order, funds, errors, methods] = await Promise.all([
    getTranslations("nav"),
    getTranslations("order"),
    getTranslations("funds"),
    getTranslations("errors"),
    prisma.paymentMethod.findMany({ where: { enabled: true }, orderBy: { sortOrder: "asc" } }),
  ]);
  const items = [
    { href: "/dashboard", label: t("dashboard") },
    { href: "/new-order", label: t("newOrder") },
    { href: "/mass-order", label: order("massTitle") },
    { href: "/orders", label: t("orders") },
    { href: "/services", label: t("services") },
    { href: "/funds", label: t("funds") },
    { href: "/referrals", label: t("referrals") },
    { href: "/support", label: t("support") },
    { href: "/account", label: t("account") },
  ];
  return (
    <Shell
      items={items}
      labels={{ dark: t("themeDark"), light: t("themeLight") }}
      footer={<SignOutButton label={t("signOut")} />}
      reward={reward.line}
      account={{ name: user.name, email: user.email, image }}
    >
      <div id="content">
        <RewardMoments
          welcomePence={welcome.granted ? welcome.amountPence : 0}
          finished={finished.map((order) => ({
            number: order.number,
            name: catalogueCopy(order.service.nameOverride || order.service.providerName).name,
            updatedAt: order.updatedAt.toISOString(),
          }))}
        />
        {viewing ? <ImpersonationBar name={viewing.target.name} /> : null}
        {!closed && !settings.ordersOpen && !isStaff(user.role) ? <p className="mb-6 text-sm text-ink-muted">Ordering is paused.</p> : null}
        <TopUpProvider
          balancePence={user.balancePence}
          methods={methods.map((method) => ({ id: method.id, name: method.name, instructions: method.instructions, provider: method.provider, minPence: method.minPence, maxPence: method.maxPence, feeFixedPence: method.feeFixedPence, feeVariableBps: method.feeVariableBps }))}
          labels={{ amount: funds("amount"), reference: funds("reference"), referenceHelp: funds("referenceHelp"), submit: funds("submit"), sent: funds("sent"), min: funds("min", { amount: "" }), max: funds("max", { amount: "" }) }}
          errors={{ amount: errors("amount"), reference: errors("reference"), invalid: errors("invalid"), paused: errors("paused") }}
        >
          {closed ? <MaintenanceNotice message={settings.maintenanceMessage} /> : children}
        </TopUpProvider>
      </div>
    </Shell>
  );
}
