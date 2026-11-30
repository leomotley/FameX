import { cache } from "react";
import type { Setting } from "@prisma/client";
import { prisma } from "./db";

const TTL_MS = 30_000;
let memory: { at: number; value: Setting } | null = null;

export function invalidateSettings() {
  memory = null;
}

export const getSettings = cache(async () => {
  if (memory && Date.now() - memory.at < TTL_MS) return memory.value;
  const value = await prisma.setting.upsert({
    where: { id: "default" },
    update: {},
    create: { id: "default" },
  });
  memory = { at: Date.now(), value };
  return value;
});
