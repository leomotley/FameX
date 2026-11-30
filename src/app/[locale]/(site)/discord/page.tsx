import { redirect } from "next/navigation";
import { DiscordCodeDialog } from "@/components/discord-code-dialog";
import { PublicFrame } from "@/components/public-frame";
import { getOptionalUser } from "@/lib/session";

export default async function DiscordConnectPage() {
  const user = await getOptionalUser();
  if (!user) redirect("/sign-in?next=/discord");
  return (
    <PublicFrame>
      <DiscordCodeDialog initialLinkedName={user.discordName || (user.discordId ? "Discord" : "")} />
    </PublicFrame>
  );
}
