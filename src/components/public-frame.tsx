import { getTranslations } from "next-intl/server";
import { MarketingFooter, MarketingHeader } from "./marketing";
import { getContent } from "@/lib/content";
import { isStaff } from "@/lib/roles";
import { getOptionalUser } from "@/lib/session";
import { MaintenanceNotice } from "./maintenance";
import { getSettings } from "@/lib/settings";

export async function PublicFrame({ children }: { children: React.ReactNode }) {
  const [t, legal, user, content, settings] = await Promise.all([
    getTranslations("nav"),
    getTranslations("legal"),
    getOptionalUser(),
    getContent(),
    getSettings(),
  ]);
  const staff = Boolean(user && isStaff(user.role));
  return (
    <div className="min-h-screen bg-bg">
      {settings.maintenance && staff ? <div className="bg-accent-subtle px-4 py-3 text-center text-sm">Maintenance is on. Customers see a closed site.</div> : null}
      {content.announcement && !(settings.maintenance && !staff) ? <div className="border-b border-line px-4 py-3 text-center text-sm text-ink-muted">{content.announcement}</div> : null}
      <MarketingHeader
        signedIn={Boolean(user)}
        labels={{
          services: t("services"),
          api: t("api"),
          signIn: t("signIn"),
          create: t("createAccount"),
          newOrder: t("newOrder"),
          dark: t("themeDark"),
          light: t("themeLight"),
        }}
      />
      <div id="content">{settings.maintenance && !staff ? <MaintenanceNotice message={settings.maintenanceMessage} /> : children}</div>
      <MarketingFooter terms={legal("terms")} privacy={legal("privacy")} refunds={legal("refunds")} use={legal("use")} cookies={legal("cookies")} />
    </div>
  );
}
