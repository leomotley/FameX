"use server";

import { cookies } from "next/headers";

export async function dismissDiscordPromptAction() {
  const jar = await cookies();
  jar.delete("fx_discord_prompt");
}
