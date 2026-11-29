"use server";

import { revalidatePath } from "next/cache";
import { claimReward } from "../rewards";
import { requireUser } from "../session";

export async function claimRewardAction() {
  const user = await requireUser();
  const result = await claimReward(user.id);
  revalidatePath("/dashboard");
  revalidatePath("/new-order");
  return result;
}
