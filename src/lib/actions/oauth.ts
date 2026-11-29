"use server";

import { redirect } from "next/navigation";
import { prisma } from "../db";
import { hashToken, newToken } from "../oauth";
import { getRealUser } from "../session";

export async function approveOauthAction(formData: FormData) {
  const user = await getRealUser();
  if (!user) redirect("/sign-in");
  const clientId = String(formData.get("client_id") ?? "");
  const redirectUri = String(formData.get("redirect_uri") ?? "");
  const challenge = String(formData.get("code_challenge") ?? "");
  const state = String(formData.get("state") ?? "");
  const client = await prisma.oauthClient.findUnique({ where: { clientId } });
  const uris = client ? (JSON.parse(client.redirectUris) as string[]) : [];
  if (!client || !uris.includes(redirectUri) || challenge.length < 20 || state.length < 1) return;
  const code = newToken();
  await prisma.oauthGrant.create({
    data: {
      codeHash: hashToken(code),
      clientId,
      userId: user.id,
      redirectUri,
      challenge,
      expiresAt: new Date(Date.now() + 5 * 60 * 1000),
    },
  });
  const destination = new URL(redirectUri);
  destination.searchParams.set("code", code);
  destination.searchParams.set("state", state);
  redirect(destination.toString());
}
