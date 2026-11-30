import { cache } from "react";
import type { PaymentMethod } from "@prisma/client";
import { prisma } from "./db";

const TTL_MS = 30_000;
let memory: { at: number; rows: PaymentMethod[] } | null = null;

export function invalidatePaymentMethods() {
  memory = null;
}

export const enabledPaymentMethods = cache(async () => {
  if (memory && Date.now() - memory.at < TTL_MS) return memory.rows;
  const rows = await prisma.paymentMethod.findMany({ where: { enabled: true }, orderBy: { sortOrder: "asc" } });
  memory = { at: Date.now(), rows };
  return rows;
});
