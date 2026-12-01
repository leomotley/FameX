import { RefreshCw } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { FilterTabs } from "@/components/admin/filter-tabs";
import { ListControls } from "@/components/admin/list-controls";
import { AdminPagination } from "@/components/admin/pagination";
import { PageHeader } from "@/components/admin/page-header";
import { ServicesBoard } from "@/components/admin/service-edit-drawer";
import { syncServicesAction } from "@/lib/actions/admin";
import { listHref, listState } from "@/lib/admin-list";
import { catalogueCopy } from "@/lib/catalogue-name";
import { averageFulfilmentByService } from "@/lib/services";
import { listRatePence } from "@/lib/money";
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import type { Prisma } from "@prisma/client";

const sortOptions = [
  { value: "providerServiceId", dir: "asc" as const, label: "Number, low to high" },
  { value: "providerServiceId", dir: "desc" as const, label: "Number, high to low" },
  { value: "providerName", dir: "asc" as const, label: "Name, A to Z" },
  { value: "providerName", dir: "desc" as const, label: "Name, Z to A" },
  { value: "providerCategory", dir: "asc" as const, label: "Category, A to Z" },
  { value: "providerCategory", dir: "desc" as const, label: "Category, Z to A" },
  { value: "providerRateUsdMicros", dir: "desc" as const, label: "Rate, high to low" },
  { value: "providerRateUsdMicros", dir: "asc" as const, label: "Rate, low to high" },
  { value: "providerMin", dir: "asc" as const, label: "Min, low to high" },
  { value: "providerMax", dir: "desc" as const, label: "Max, high to low" },
  { value: "enabled", dir: "desc" as const, label: "Visible first" },
  { value: "available", dir: "desc" as const, label: "Available first" },
  { value: "updatedAt", dir: "desc" as const, label: "Updated, newest" },
  { value: "updatedAt", dir: "asc" as const, label: "Updated, oldest" },
];

function tabWhere(tab: string): Prisma.ServiceWhereInput {
  if (tab === "famex") return { featured: true };
  if (tab === "on") return { enabled: true };
  if (tab === "off") return { enabled: false };
  if (tab === "unavailable") return { available: false };
  return {};
}

export default async function AdminServicesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string; sort?: string; dir?: string; filter?: string; size?: string; tab?: string }>;
}) {
  const params = await searchParams;
  const rawTab = params.tab ?? "";
  const state = listState({ ...params, tab: rawTab }, "providerServiceId");
  const sort = sortOptions.some((item) => item.value === state.sort) ? state.sort : "providerServiceId";
  const tab = ["", "famex", "on", "off", "unavailable"].includes(state.tab) ? state.tab : "";
  const q = state.q;
  const asNumber = Number(q);
  const where: Prisma.ServiceWhereInput = {
    ...tabWhere(tab),
    ...(state.filter ? { providerCategory: state.filter } : {}),
    ...(q
      ? {
          OR: [
            { providerName: { contains: q, mode: "insensitive" } },
            { nameOverride: { contains: q, mode: "insensitive" } },
            { providerCategory: { contains: q, mode: "insensitive" } },
            ...(Number.isInteger(asNumber) ? [{ providerServiceId: asNumber }] : []),
          ],
        }
      : {}),
  };
  const listStateValue = { ...state, sort, tab };
  const path = "/admin/services";
  const [services, total, counts, settings, categories, categoryOptions, t] = await Promise.all([
    prisma.service.findMany({
      where,
      orderBy: { [sort]: state.dir },
      skip: (state.page - 1) * state.size,
      take: state.size,
    }),
    prisma.service.count({ where }),
    Promise.all([
      prisma.service.count(),
      prisma.service.count({ where: tabWhere("famex") }),
      prisma.service.count({ where: tabWhere("on") }),
      prisma.service.count({ where: tabWhere("off") }),
      prisma.service.count({ where: tabWhere("unavailable") }),
    ]),
    getSettings(),
    prisma.categoryOverride.findMany(),
    prisma.service.findMany({
      select: { providerCategory: true },
      distinct: ["providerCategory"],
      orderBy: { providerCategory: "asc" },
    }),
    getTranslations("admin"),
  ]);
  const categoryName = new Map(categories.map((item) => [item.providerName, item.displayName]));
  const averages = await averageFulfilmentByService(services.map((service) => service.id));
  const servicesT = await getTranslations("services");
  const categoryFilters = [
    { value: "", label: "All categories" },
    ...categoryOptions.map((item) => ({
      value: item.providerCategory,
      label: categoryName.get(item.providerCategory) ?? item.providerCategory,
    })),
  ];

  return (
    <section>
      <PageHeader
        title={servicesT("title")}
        count={counts[0]}
        actions={
          <form action={syncServicesAction}>
            <button className="fx-btn fx-btn-outline fx-btn-sm" type="submit">
              <RefreshCw size={16} strokeWidth={1.5} />
              {servicesT("sync")}
            </button>
          </form>
        }
      />
      <FilterTabs
        current={tab}
        items={[
          { value: "", label: "All", count: counts[0], href: listHref(path, listStateValue, { tab: "", page: 1 }) },
          { value: "famex", label: "On FameX", count: counts[1], href: listHref(path, listStateValue, { tab: "famex", page: 1 }) },
          { value: "on", label: "Enabled", count: counts[2], href: listHref(path, listStateValue, { tab: "on", page: 1 }) },
          { value: "off", label: "Disabled", count: counts[3], href: listHref(path, listStateValue, { tab: "off", page: 1 }) },
          { value: "unavailable", label: "Unavailable", count: counts[4], href: listHref(path, listStateValue, { tab: "unavailable", page: 1 }) },
        ]}
      />
      <ListControls
        path={path}
        state={listStateValue}
        sortOptions={sortOptions}
        searchLabel="Search name, number or category"
        filters={categoryFilters}
      />
      <ServicesBoard
        pricing={{ usdToGbpMicros: settings.usdToGbpMicros, markupBps: settings.markupBps }}
        labels={{
          displayName: t("displayName"),
          description: t("description"),
          customRate: t("customRate"),
          customRateHelp: t("customRateHelp"),
          enabled: t("enabled"),
          save: t("save"),
        }}
        services={services.map((service) => {
          const copy = catalogueCopy(service.providerName);
          const name = service.nameOverride?.trim() || copy.name;
          return {
            id: service.id,
            providerServiceId: service.providerServiceId,
            name,
            nameOverride: service.nameOverride ?? "",
            placeholderName: copy.name,
            platformOverride: service.platformOverride ?? "",
            offeringOverride: service.offeringOverride ?? "",
            placeholderPlatform: copy.platform,
            placeholderOffering: copy.offering,
            category: service.providerCategory,
            categoryLabel: categoryName.get(service.providerCategory) ?? service.providerCategory,
            description: service.description,
            providerMin: service.providerMin,
            providerMax: service.providerMax,
            providerRateUsdMicros: service.providerRateUsdMicros,
            ratePence: listRatePence(service, settings, 0),
            rateOverride: service.rateOverridePence != null ? (service.rateOverridePence / 100).toFixed(2) : "",
            enabled: service.enabled,
            available: service.available,
            featured: service.featured,
            featuredSort: service.featuredSort,
            averageTime: averages.get(service.id)?.label ?? null,
          };
        })}
      />
      <AdminPagination path={path} state={listStateValue} total={total} />
    </section>
  );
}
