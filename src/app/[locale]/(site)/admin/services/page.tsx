import { Eye, EyeOff, RefreshCw } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { getTranslations } from "next-intl/server";
import { ListToolbar } from "@/components/admin/list-toolbar";
import { RowActions } from "@/components/admin/row-actions";
import { IconButton } from "@/components/icon-button";
import { setServiceEnabledAction, syncServicesAction, updateServiceAction } from "@/lib/actions/admin";
import { PAGE_SIZE, listState } from "@/lib/admin-list";
import { catalogueCopy } from "@/lib/catalogue-name";
import { formatPence } from "@/lib/format";
import { listRatePence } from "@/lib/money";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";

const sorts = [
  { value: "providerServiceId", label: "Number" },
  { value: "providerName", label: "Name" },
  { value: "providerCategory", label: "Category" },
];

export default async function AdminServicesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string; sort?: string; dir?: string; filter?: string }>;
}) {
  const state = listState(await searchParams, "providerServiceId");
  const sort = sorts.some((item) => item.value === state.sort) ? state.sort : "providerServiceId";
  const where = {
    ...(state.q ? { OR: [{ providerName: { contains: state.q } }, { nameOverride: { contains: state.q } }, { providerCategory: { contains: state.q } }] } : {}),
    ...(state.filter === "on" ? { enabled: true } : {}),
    ...(state.filter === "off" ? { enabled: false } : {}),
    ...(state.filter === "unavailable" ? { available: false } : {}),
  };
  const [services, total, settings, categories, t] = await Promise.all([
    prisma.service.findMany({ where, orderBy: { [sort]: state.dir }, skip: (state.page - 1) * PAGE_SIZE, take: PAGE_SIZE }),
    prisma.service.count({ where }),
    getSettings(),
    prisma.categoryOverride.findMany(),
    getTranslations("admin"),
  ]);
  const categoryName = new Map(categories.map((item) => [item.providerName, item.displayName]));
  const servicesT = await getTranslations("services");
  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="h1">{servicesT("title")}</h1>
        <form action={syncServicesAction}>
          <IconButton label={servicesT("sync")}>
            <RefreshCw size={16} strokeWidth={1.5} />
          </IconButton>
        </form>
      </div>
      <ListToolbar
        path="/admin/services"
        state={{ ...state, sort }}
        total={total}
        sorts={sorts}
        filters={[
          { value: "", label: "All services" },
          { value: "on", label: "Visible" },
          { value: "off", label: "Hidden" },
          { value: "unavailable", label: "Unavailable" },
        ]}
        searchLabel={t("search")}
      />
      <div className="mt-4 grid gap-2">
        {services.map((service) => {
          const name = service.nameOverride?.trim() || catalogueCopy(service.providerName).name;
          return (
            <details key={service.id} className="rounded-[16px] border border-line bg-surface">
              <summary className="cursor-pointer list-none">
                <RowActions
                  plain
                  label={`Actions for ${name}`}
                  items={[
                    {
                      label: service.enabled ? "Hide" : "Show",
                      icon: service.enabled ? <EyeOff size={16} strokeWidth={1.5} /> : <Eye size={16} strokeWidth={1.5} />,
                      action: setServiceEnabledAction,
                      fields: { id: service.id, enabled: service.enabled ? "0" : "1" },
                    },
                  ]}
                >
                  <div className="flex items-baseline justify-between gap-3 py-3 pl-4">
                    <span className="truncate">{name}</span>
                    <span className="figure shrink-0 text-ink-muted">{formatPence(listRatePence(service, settings, 0))}</span>
                  </div>
                  <p className="pb-3 pl-4 text-sm text-ink-muted">
                    <span className="inline-flex items-center gap-2">
                      {service.providerServiceId} · {service.providerCategory}
                      {service.enabled ? null : <EyeOff size={16} strokeWidth={1.5} aria-label="Hidden" />}
                      {service.available ? null : <span>Unavailable</span>}
                    </span>
                  </p>
                </RowActions>
              </summary>
              <form action={updateServiceAction} className="grid gap-3 border-t border-line px-4 py-3">
                <input type="hidden" name="id" value={service.id} />
                <label className="fx-field">
                  <span className="fx-label">{t("displayName")}</span>
                  <input className="fx-input" name="name" defaultValue={service.nameOverride ?? ""} placeholder={catalogueCopy(service.providerName).name} />
                </label>
                <label className="fx-field">
                  <span className="fx-label">{t("description")}</span>
                  <textarea className="fx-input h-auto min-h-20 py-3" name="description" defaultValue={service.description} />
                </label>
                <label className="fx-field">
                  <span className="fx-label">Category label</span>
                  <input className="fx-input" name="categoryLabel" defaultValue={categoryName.get(service.providerCategory) ?? service.providerCategory} />
                </label>
                <label className="fx-field">
                  <span className="fx-label">{t("customRate")}</span>
                  <input className="fx-input" name="rate" placeholder={t("customRateHelp")} defaultValue={service.rateOverridePence != null ? (service.rateOverridePence / 100).toFixed(2) : ""} />
                </label>
                <label className="flex items-center gap-2 text-sm">
                  <Checkbox name="enabled" label={t("enabled")} defaultChecked={service.enabled} />
                </label>
                <button className="fx-btn fx-btn-outline w-fit">{t("save")}</button>
              </form>
            </details>
          );
        })}
      </div>
    </section>
  );
}
