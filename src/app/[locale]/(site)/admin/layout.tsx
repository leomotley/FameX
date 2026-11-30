import { getTranslations } from "next-intl/server";
import { Shell } from "@/components/shell";
import { SignOutButton } from "@/components/sign-out-button";
import { ensureAvatar } from "@/lib/avatars";
import { roleLabel } from "@/lib/roles";
import { requireStaff } from "@/lib/session";
import { getSettings } from "@/lib/settings";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const [owner, settings] = await Promise.all([requireStaff(), getSettings()]);
  const image = await ensureAvatar(owner.id, owner.image);
  const t = await getTranslations("nav");
  const label = roleLabel(owner.role);
  return (
    <Shell
      items={[
        { href: "/admin", label: t("overview") },
        { href: "/admin/orders", label: t("orders") },
        { href: "/admin/services", label: t("services") },
        { href: "/admin/payments", label: t("payments") },
        { href: "/admin/customers", label: t("customers") },
        { href: "/admin/tickets", label: t("support") },
        { href: "/admin/logs", label: t("logs") },
        ...(owner.role === "owner" ? [{ href: "/admin/settings", label: t("settings") }] : []),
      ]}
      labels={{ dark: t("themeDark"), light: t("themeLight") }}
      footer={<SignOutButton label={t("signOut")} />}
      account={{ name: owner.name, email: owner.email, image, role: label }}
      badge={label}
    >
      <div id="content">
        {settings.maintenance ? <p className="mb-6 rounded-[16px] border border-line bg-accent-subtle px-4 py-3 text-sm">Maintenance is on. Customers see a closed site.</p> : null}
        {!settings.ordersOpen ? <p className="mb-6 rounded-[16px] border border-line bg-surface px-4 py-3 text-sm">Ordering is paused.</p> : null}
        {children}
      </div>
    </Shell>
  );
}
