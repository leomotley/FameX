"use server";

import { redirect } from "next/navigation";
import { prisma } from "../db";
import { loyaltyFor } from "../loyalty";
import { requireUser } from "../session";

export async function acknowledgeLoyaltyAction(formData: FormData) {
  const user = await requireUser();
  const current = await loyaltyFor(user.id);
  await prisma.user.update({ where: { id: user.id }, data: { loyaltySeen: current.id } });
  if (String(formData.get("next") ?? "") === "benefits") redirect("/loyalty#levels");
}
