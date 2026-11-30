import Link from "next/link";
import { headers } from "next/headers";
import { getTranslations } from "next-intl/server";
import { PageHeader } from "@/components/admin/page-header";
import { DiscordSettings } from "@/components/discord-settings";
import { SettingsForm, SettingsNav } from "@/components/settings-forms";
import { discordConfig } from "@/lib/discord";
import { bpsToPercent, formatFx } from "@/lib/format";
import { rewardLadder } from "@/lib/rewards";
import { getSettings } from "@/lib/settings";
import { requireOwner } from "@/lib/session";

export default async function SettingsPage() {
  await requireOwner();
  const headerStore = await headers();
  const host = headerStore.get("x-forwarded-host") ?? headerStore.get("host") ?? "localhost:3000";
  const proto = headerStore.get("x-forwarded-proto") ?? "http";
  const [settings, discord, t, nav, errors] = await Promise.all([
    getSettings(),
    discordConfig(),
    getTranslations("admin"),
    getTranslations("nav"),
    getTranslations("errors"),
  ]);
  return (
    <section>
      <PageHeader
        title={nav("settings")}
        actions={
          <Link className="fx-btn fx-btn-outline fx-btn-sm" href="/admin/content">
            {nav("content")}
          </Link>
        }
      />
      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[11rem_minmax(0,1fr)]">
        <SettingsNav />
        <div className="grid gap-6">
          <SettingsForm
            values={{
              supportEmail: settings.supportEmail,
              registrationOpen: settings.registrationOpen,
              maintenance: settings.maintenance,
              ordersOpen: settings.ordersOpen,
              maintenanceMessage: settings.maintenanceMessage,
              fx: formatFx(settings.usdToGbpMicros),
              markup: String(bpsToPercent(settings.markupBps)),
              referralEnabled: settings.referralEnabled,
              referral: String(bpsToPercent(settings.referralBps)),
              rewardsEnabled: settings.rewardsEnabled,
              rewardWelcome: (settings.rewardWelcomePence / 100).toFixed(2),
              rewardCap: (settings.rewardMonthlyCapPence / 100).toFixed(2),
              rewardDays: rewardLadder(settings.rewardLadder).map((pence) => (pence / 100).toFixed(2)),
            }}
            labels={{
              supportEmail: t("supportEmail"),
              fx: t("fx"),
              markup: t("markup"),
              markupHelp: t("markupHelp"),
              referral: t("referralPercent"),
              maintenance: t("maintenance"),
              registration: t("registration"),
              referralOn: t("referralOn"),
              save: t("save"),
              saved: t("saved"),
              invalid: errors("invalid"),
            }}
          />
          <DiscordSettings
            applicationId={discord.applicationId}
            publicKey={discord.publicKey}
            tokenSet={Boolean(discord.token)}
            endpoint={`${proto}://${host}/api/discord`}
          />
        </div>
      </div>
    </section>
  );
}
