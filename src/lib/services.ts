import type { Service } from "@prisma/client";
import { Prisma } from "@prisma/client";
import { prisma } from "./db";
import { catalogueCategory, serviceDisplay } from "./catalogue-name";
import { formatDuration } from "./format";
import { listRatePence, type PriceSettings } from "./money";
import { orderKind } from "./order-kind";
import type { ServiceView } from "./service-view";
import { smm } from "./smm";
import { getSettings } from "./settings";

export type { ServiceView };

type ProviderService = {
  service: number;
  name: string;
  type: string;
  category: string;
  rate: string;
  min: string;
  max: string;
  refill?: boolean;
  cancel?: boolean;
};

function asProviderService(value: unknown): ProviderService | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  const service = Number(row.service);
  if (!Number.isInteger(service)) return null;
  if (typeof row.name !== "string" || typeof row.category !== "string" || typeof row.type !== "string") return null;
  return {
    service,
    name: row.name,
    type: row.type,
    category: row.category,
    rate: String(row.rate ?? "0"),
    min: String(row.min ?? "0"),
    max: String(row.max ?? "0"),
    refill: Boolean(row.refill),
    cancel: Boolean(row.cancel),
  };
}

function rateToMicros(rate: string) {
  const amount = Number(rate);
  if (!Number.isFinite(amount) || amount < 0) return 0;
  return Math.round(amount * 1_000_000);
}

export async function syncServices() {
  const data = await smm({ action: "services" });
  if (!Array.isArray(data)) throw new Error("The provider service list was not a list.");
  const rows = data.map(asProviderService).filter((row): row is ProviderService => row !== null);

  await prisma.service.updateMany({ data: { available: false } });

  for (let index = 0; index < rows.length; index += 40) {
    const chunk = rows.slice(index, index + 40);
    await prisma.$transaction(
      chunk.map((row) =>
        prisma.service.upsert({
          where: { providerServiceId: row.service },
          create: {
            providerServiceId: row.service,
            providerName: row.name,
            providerCategory: row.category,
            providerType: row.type,
            providerRateUsdMicros: rateToMicros(row.rate),
            providerMin: Math.max(0, Math.trunc(Number(row.min) || 0)),
            providerMax: Math.max(0, Math.trunc(Number(row.max) || 0)),
            refill: Boolean(row.refill),
            cancel: Boolean(row.cancel),
            available: true,
          },
          update: {
            providerName: row.name,
            providerCategory: row.category,
            providerType: row.type,
            providerRateUsdMicros: rateToMicros(row.rate),
            providerMin: Math.max(0, Math.trunc(Number(row.min) || 0)),
            providerMax: Math.max(0, Math.trunc(Number(row.max) || 0)),
            refill: Boolean(row.refill),
            cancel: Boolean(row.cancel),
            available: true,
          },
        }),
      ),
    );
  }

  return rows.length;
}

export async function categoryNames() {
  const overrides = await prisma.categoryOverride.findMany();
  return new Map(overrides.map((row) => [row.providerName, row.displayName]));
}

export async function unlistService(serviceId: string) {
  await prisma.service.update({ where: { id: serviceId }, data: { available: false } }).catch(() => undefined);
}

export type ServiceAverage = { ms: number; label: string };

export async function averageFulfilmentByService(serviceIds: string[]) {
  const averages = new Map<string, ServiceAverage>();
  if (serviceIds.length === 0) return averages;
  const rows = await prisma.$queryRaw<Array<{ serviceId: string; averageMs: number }>>(Prisma.sql`
    SELECT "serviceId",
           AVG(EXTRACT(EPOCH FROM ("completedAt" - "createdAt")) * 1000)::float8 AS "averageMs"
    FROM "Order"
    WHERE "completedAt" IS NOT NULL
      AND "status" IN ('Completed', 'Partial')
      AND "serviceId" IN (${Prisma.join(serviceIds)})
    GROUP BY "serviceId"
  `);
  for (const row of rows) {
    if (!Number.isFinite(row.averageMs) || row.averageMs < 0) continue;
    averages.set(row.serviceId, { ms: row.averageMs, label: formatDuration(row.averageMs) });
  }
  return averages;
}

export function toServiceView(
  service: Service,
  categories: Map<string, string>,
  settings: PriceSettings,
  discountBps: number,
  average: ServiceAverage | null = null,
): ServiceView {
  const copy = serviceDisplay(service);
  const adminDetail = service.description.trim();
  return {
    id: service.id,
    providerServiceId: service.providerServiceId,
    name: copy.name,
    detail: adminDetail || copy.detail,
    category: catalogueCategory(categories.get(service.providerCategory) || service.providerCategory),
    platform: copy.platform,
    offering: copy.offering,
    kind: orderKind(service.providerType),
    min: service.providerMin,
    max: service.providerMax,
    refill: service.refill,
    cancel: service.cancel,
    averageTime: average?.label ?? null,
    averageMs: average?.ms ?? null,
    ratePence: listRatePence(service, settings, discountBps),
    fullRatePence: listRatePence(service, settings, 0),
    description: service.description,
    featuredSort: service.featured ? service.featuredSort : null,
  };
}

export async function visibleServices(discountBps = 0) {
  const [services, categories, settings] = await Promise.all([
    prisma.service.findMany({
      where: { featured: true, enabled: true, available: true },
      orderBy: [{ featuredSort: "asc" }, { providerName: "asc" }],
    }),
    categoryNames(),
    getSettings(),
  ]);
  const averages = await averageFulfilmentByService(services.map((service) => service.id));
  return services.map((service) => toServiceView(service, categories, settings, discountBps, averages.get(service.id) ?? null));
}

export async function recentLinks(userId: string) {
  const rows = await prisma.order.findMany({
    where: { userId, link: { not: "" } },
    orderBy: { createdAt: "desc" },
    select: { link: true },
    take: 40,
  });
  return [...new Set(rows.map((row) => row.link))].slice(0, 8);
}

export async function providerBalance() {
  const data = await smm({ action: "balance" });
  if (!data || typeof data !== "object" || !("balance" in data)) return null;
  const record = data as { balance?: unknown; currency?: unknown };
  return {
    balance: String(record.balance ?? ""),
    currency: String(record.currency ?? "USD"),
  };
}
