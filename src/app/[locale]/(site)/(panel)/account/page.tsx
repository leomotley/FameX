import { headers } from "next/headers";
import { LogOut } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { signOutAction } from "@/lib/actions/auth";
import { ApiKeyForm, PasswordForm, TwoFactorForm } from "@/components/account-forms";
import { PageHead } from "@/components/page-head";
import { AvatarPicker } from "@/components/avatar-picker";
import { CopyUrl } from "@/components/copy-url";
import { DiscordConnect } from "@/components/discord-connect";
import { AVATARS, ensureAvatar } from "@/lib/avatars";
import { discordConfig } from "@/lib/discord";
import { prisma } from "@/lib/db";
import { requireUser } from "@/lib/session";

export default async function AccountPage() {
  const user = await requireUser();
  const headerStore = await headers();
  const host = headerStore.get("x-forwarded-host") ?? headerStore.get("host") ?? "localhost:3000";
  const proto = headerStore.get("x-forwarded-proto") ?? "http";
  const mcp = `${proto}://${host}/api/mcp`;
  const [t, account, errors, key, discord] = await Promise.all([
    getTranslations("account"),
    getTranslations("account"),
    getTranslations("errors"),
    prisma.apiKey.findFirst({ where: { userId: user.id } }),
    discordConfig(),
  ]);
  void account;
  const picture = await ensureAvatar(user.id, user.image);
  return (
    <section>
      <PageHead title={t("title")} balancePence={user.balancePence} />
      <div className="mt-6 grid min-w-0 grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
      <div className="grid gap-4">
      <article className="flex items-center justify-between gap-4 rounded-[16px] border border-line bg-surface p-4">
        <span className="flex min-w-0 items-center gap-3">
          <img src={picture} alt="" className="size-12 rounded-full" />
          <span className="min-w-0">
            <span className="block truncate font-medium">{user.name}</span>
            <span className="block truncate text-sm text-ink-muted">{user.email}</span>
          </span>
        </span>
        <form action={signOutAction}>
          <button className="fx-btn fx-btn-outline fx-btn-sm">
            <LogOut size={16} strokeWidth={1.5} />
            Sign out
          </button>
        </form>
      </article>
      <article className="rounded-[16px] border border-line bg-surface p-5">
        <h2 className="text-sm font-medium">Picture</h2>
        <AvatarPicker current={picture} avatars={AVATARS} />
      </article>
      <article className="rounded-[16px] border border-line bg-surface p-5">
        <h2 className="text-sm font-medium">{t("password")}</h2>
        <p className="mt-1 text-sm text-ink-muted">Use at least 8 characters.</p>
        <div className="mt-4">
          <PasswordForm
            labels={{ current: t("current"), password: "New password", submit: t("updatePassword"), done: t("passwordUpdated") }}
            errors={{ credentials: errors("credentials"), invalid: errors("invalid") }}
          />
        </div>
        {discord.applicationId && discord.publicKey ? (
          <div className="mt-8">
            <h2 className="text-sm font-medium">Discord</h2>
            <DiscordConnect linkedName={user.discordName} />
          </div>
        ) : null}
      </article>
      </div>
      <div className="grid gap-4">
        <article className="rounded-[16px] border border-line bg-surface p-5">
          <h2 className="text-sm font-medium">MCP</h2>
          <div className="mt-3">
            <CopyUrl value={mcp} label="Copy" />
          </div>
        </article>
        <article className="rounded-[16px] border border-line bg-surface p-5">
          <h2 className="text-sm font-medium">{t("api")}</h2>
          {key ? <p className="mt-2 text-sm text-ink-muted">{key.prefix}…</p> : null}
          <div className="mt-3">
            <ApiKeyForm label={key ? t("replaceKey") : t("createKey")} once={t("keyOnce")} />
          </div>
        </article>
        <article className="rounded-[16px] border border-line bg-surface p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-medium">{t("twoFactor")}</h2>
            <span className="text-xs text-ink-muted">{user.twoFactorEnabled ? "On" : "Off"}</span>
          </div>
          <div className="mt-4">
            <TwoFactorForm
              enabled={Boolean(user.twoFactorEnabled)}
              labels={{
                password: t("current"),
                turnOn: t("turnOn"),
                turnOff: t("turnOff"),
                code: t("twoFactor"),
                confirm: t("confirmCode"),
                backup: t("backup"),
                backupHelp: t("backupHelp"),
                enabled: t("enabled"),
                disabled: t("disabled"),
              }}
              errors={{ credentials: errors("credentials"), generic: errors("generic") }}
            />
          </div>
        </article>
      </div>
      </div>
    </section>
  );
}
