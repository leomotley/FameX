import { headers } from "next/headers";
import { LogOut } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { signOutAction } from "@/lib/actions/auth";
import { ApiKeyForm, PasswordForm, TwoFactorForm } from "@/components/account-forms";
import { LoyaltyCard } from "@/components/loyalty";
import { LoyaltyTable } from "@/components/loyalty-table";
import { FilterTabs } from "@/components/admin/filter-tabs";
import { PageHead } from "@/components/page-head";
import { loyaltyFor } from "@/lib/loyalty";
import { AvatarPicker } from "@/components/avatar-picker";
import { CopyUrl } from "@/components/copy-url";
import { DiscordConnect } from "@/components/discord-connect";
import { DiscordRoleList } from "@/components/discord-role-list";
import { syncDiscordRolesForUser } from "@/lib/discord-roles";
import { AVATARS, ensureAvatar, isAvatar } from "@/lib/avatars";
import { FxImg } from "@/components/fx-img";
import { discordOAuthEnabled } from "@/lib/auth";
import { isStaff } from "@/lib/roles";
import { discordConfig } from "@/lib/discord";
import { discordAvatarUrl, discordProfileFromBot } from "@/lib/discord-profile";
import { placeholderName } from "@/lib/email-key";
import { prisma } from "@/lib/db";
import { getRealUser, requireUser } from "@/lib/session";

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const tab = (await searchParams).tab === "loyalty" ? "loyalty" : "general";
  const [user, real] = await Promise.all([requireUser(), getRealUser()]);
  const ownAccount = real?.id === user.id;
  const staff = Boolean(ownAccount && real && isStaff(real.role));
  const headerStore = await headers();
  const host = headerStore.get("x-forwarded-host") ?? headerStore.get("host") ?? "localhost:3000";
  const proto = headerStore.get("x-forwarded-proto") ?? "http";
  const mcp = `${proto}://${host}/api/mcp`;
  const [t, account, errors, key, discord, credential] = await Promise.all([
    getTranslations("account"),
    getTranslations("account"),
    getTranslations("errors"),
    prisma.apiKey.findFirst({ where: { userId: user.id } }),
    discordConfig(),
    prisma.account.findFirst({
      where: { userId: user.id, providerId: "credential", AND: [{ password: { not: null } }, { password: { not: "" } }] },
      select: { id: true },
    }),
  ]);
  void account;
  if (user.discordId) await syncDiscordRolesForUser(user.id).catch(() => undefined);
  const [picture, loyalty, discordState] = await Promise.all([
    ensureAvatar(user.id, user.image),
    loyaltyFor(user.id),
    prisma.user.findUnique({ where: { id: user.id }, select: { discordBoosting: true, discordRoles: true } }),
  ]);
  let discordAvatar = user.discordAvatar;
  let discordName = user.discordName;
  let displayName = user.name;
  if (user.discordId && !discordAvatar) {
    const lookedUp = discord.token ? await discordProfileFromBot(user.discordId, discord.token).catch(() => null) : null;
    discordAvatar = lookedUp?.avatarUrl || discordAvatarUrl(user.discordId, null);
    if (lookedUp?.name) discordName = lookedUp.name;
  }
  if (discordName && discordName !== "Discord" && placeholderName(displayName, user.email)) displayName = discordName;
  if ((user.discordId && !user.discordAvatar) || displayName !== user.name) {
    await prisma.user.update({
      where: { id: user.id },
      data: {
        ...(user.discordId && !user.discordAvatar ? { discordAvatar, ...(discordName ? { discordName } : {}) } : {}),
        ...(displayName !== user.name ? { name: displayName } : {}),
        ...(!picture || isAvatar(picture) ? { image: discordAvatar || picture } : {}),
      },
    });
  }
  return (
    <section>
      <PageHead title={t("title")} balancePence={user.balancePence} />
      {staff && !user.twoFactorEnabled ? (
        <p className="mt-4 rounded-[16px] border border-line bg-accent-subtle px-4 py-3 text-sm">
          Turn on two-factor authentication below to open the admin area. The admin panel stays closed until that is on.
        </p>
      ) : null}
      <FilterTabs
        current={tab}
        items={[
          { value: "general", label: "General", href: "/account" },
          { value: "loyalty", label: "Loyalty", href: "/account?tab=loyalty" },
        ]}
      />
      {tab === "loyalty" ? (
      <div className="mt-6 grid gap-4">
        <LoyaltyCard loyalty={loyalty} balancePence={user.balancePence} discordLinked={Boolean(user.discordId)} />
        <LoyaltyTable currentId={loyalty.id} />
      </div>
      ) : (
      <div className="mt-6 grid min-w-0 grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
      <div className="grid gap-4">
      <article className="flex items-center justify-between gap-4 rounded-[16px] border border-line bg-surface p-4">
        <span className="flex min-w-0 items-center gap-3">
          <FxImg src={!picture || isAvatar(picture) ? discordAvatar || picture : picture} alt="" width={48} height={48} className="size-12 rounded-full" />
          <span className="min-w-0">
            <span className="block truncate font-medium">{displayName}</span>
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
        <AvatarPicker current={!picture || isAvatar(picture) ? discordAvatar || picture : picture} avatars={AVATARS} />
      </article>
      <article className="rounded-[16px] border border-line bg-surface p-5">
        <h2 className="text-sm font-medium">{t("password")}</h2>
        <p className="mt-1 text-sm text-ink-muted">{credential ? "Use at least 8 characters." : "Set a password so you can sign in without Discord. Use at least 8 characters."}</p>
        <div className="mt-4">
          <PasswordForm
            hasPassword={Boolean(credential)}
            labels={{ current: t("current"), password: credential ? "New password" : "Password", submit: credential ? t("updatePassword") : "Set password", done: t("passwordUpdated") }}
            errors={{ credentials: errors("credentials"), invalid: errors("invalid") }}
          />
        </div>
        {discordOAuthEnabled() ? (
          <div className="mt-8">
            <h2 className="text-sm font-medium">Discord</h2>
            <p className="mt-1 text-sm text-ink-muted">Connect Discord to sign in faster and use FameX commands in Discord. A verified Discord email is saved on this account.</p>
            {user.discordId ? (
              <div className="mt-3">
                <DiscordRoleList roles={discordState?.discordRoles ?? ""} boosting={Boolean(discordState?.discordBoosting)} />
              </div>
            ) : null}
            <DiscordConnect linkedName={discordName} avatarUrl={discordAvatar} oauthEnabled canDisconnect={Boolean(credential)} />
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
        <article id="security" className="scroll-mt-6 rounded-[16px] border border-line bg-surface p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-medium">{t("twoFactor")}</h2>
            <span className="text-xs text-ink-muted">{user.twoFactorEnabled ? "On" : "Off"}</span>
          </div>
          {staff && !user.twoFactorEnabled ? <p className="mt-2 text-sm text-ink-muted">Set a password first if you sign in with Discord only.</p> : null}
          <div className="mt-4">
            <TwoFactorForm
              enabled={Boolean(user.twoFactorEnabled)}
              required={staff && Boolean(user.twoFactorEnabled)}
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
      )}
    </section>
  );
}
