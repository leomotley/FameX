import { getTranslations } from "next-intl/server";
import { PageHead } from "@/components/page-head";
import { TopUpProvider } from "@/components/top-up";
import { PublicFrame } from "@/components/public-frame";
import { ServiceBrowser } from "@/components/service-browser";
import { Shell } from "@/components/shell";
import { SignOutButton } from "@/components/sign-out-button";
import { prisma } from "@/lib/db";
import { ensureAvatar } from "@/lib/avatars";
import { rewardState } from "@/lib/rewards";
import { getOptionalUser } from "@/lib/session";
import { LevelUp } from "@/components/loyalty";
import { LoyaltyProvider } from "@/components/loyalty-context";
import { loyaltyFor } from "@/lib/loyalty";
import { recentLinks, visibleServices } from "@/lib/services";

export const metadata = {
  title: "Services",
  description: "Followers, likes, views, and comments, with the price per 1,000.",
};

export default async function ServicesPage({ searchParams }: { searchParams: Promise<{ type?: string }> }) {
  const user = await getOptionalUser();
  const type = (await searchParams).type;
  const loyalty = user ? await loyaltyFor(user.id) : null;
  const [services, methods, links, t, nav, order, errors, funds, reward] = await Promise.all([
    visibleServices(loyalty?.appliedBps ?? 0),
    prisma.paymentMethod.findMany({ where: { enabled: true }, orderBy: { sortOrder: "asc" } }),
    user ? recentLinks(user.id) : Promise.resolve([]),
    getTranslations("services"),
    getTranslations("nav"),
    getTranslations("order"),
    getTranslations("errors"),
    getTranslations("funds"),
    user ? rewardState(user.id) : Promise.resolve(null),
  ]);
  const browser = (
    <section>
      {user ? <PageHead title={t("title")} balancePence={user.balancePence} /> : <h1 className="h1">{t("title")}</h1>}
      <div className="mt-6">
        <ServiceBrowser
          services={services}
          labels={{
            search: t("search"),
            all: t("all"),
            platform: t("platform"),
            type: t("type"),
            allPlatforms: t("allPlatforms"),
            allTypes: t("allTypes"),
            category: t("category"),
            empty: t("empty"),
            perThousand: t("perThousand"),
            min: t("min"),
            max: t("max"),
            refill: t("refill"),
            cancel: t("cancel"),
            yes: t("yes"),
            no: t("no"),
            order: t("order"),
          }}
          initialType={type}
          signedIn={Boolean(user)}
          balancePence={user?.balancePence ?? 0}
          methods={methods.map((method) => ({ id: method.id, name: method.name, instructions: method.instructions, provider: method.provider, minPence: method.minPence, maxPence: method.maxPence, feeFixedPence: method.feeFixedPence, feeVariableBps: method.feeVariableBps }))}
          links={links}
          errors={{
            invalid: errors("invalid"),
            link: errors("link"),
            quantity: errors("quantity"),
            insufficient: errors("insufficient"),
            unavailable: errors("unavailable"),
            paused: errors("paused"),
            provider: errors("provider"),
            generic: errors("generic"),
          }}
        />
      </div>
    </section>
  );
  if (!user) {
    return (
      <PublicFrame>
        <div className="mx-auto max-w-6xl px-4 py-10">{browser}</div>
      </PublicFrame>
    );
  }
  return (
    <Shell
      items={[
        { href: "/dashboard", label: nav("dashboard") },
        { href: "/new-order", label: nav("newOrder") },
        { href: "/mass-order", label: order("massTitle") },
        { href: "/orders", label: nav("orders") },
        { href: "/services", label: nav("services") },
        { href: "/funds", label: nav("funds") },
        { href: "/referrals", label: nav("referrals") },
        { href: "/support", label: nav("support") },
        { href: "/account", label: nav("account") },
      ]}
      labels={{ dark: nav("themeDark"), light: nav("themeLight") }}
      footer={<SignOutButton label={nav("signOut")} />}
      reward={reward?.line}
      account={{ name: user.name, email: user.email, image: await ensureAvatar(user.id, user.image) }}
    >
      <LoyaltyProvider value={loyalty!}>
      {loyalty?.celebrate ? <LevelUp level={loyalty.celebrate} /> : null}
      <TopUpProvider
        balancePence={user.balancePence}
        methods={methods.map((method) => ({ id: method.id, name: method.name, instructions: method.instructions, provider: method.provider, minPence: method.minPence, maxPence: method.maxPence, feeFixedPence: method.feeFixedPence, feeVariableBps: method.feeVariableBps }))}
        labels={{ amount: funds("amount"), reference: funds("reference"), referenceHelp: funds("referenceHelp"), submit: funds("submit"), sent: funds("sent"), min: funds("min", { amount: "" }), max: funds("max", { amount: "" }) }}
        errors={{ amount: errors("amount"), reference: errors("reference"), invalid: errors("invalid"), paused: errors("paused") }}
      >
        <div id="content">{browser}</div>
      </TopUpProvider>
      </LoyaltyProvider>
    </Shell>
  );
}
