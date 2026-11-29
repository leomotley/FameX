import { redirect } from "next/navigation";
import { DiscordCodeDialog } from "@/components/discord-code-dialog";
import { PublicFrame } from "@/components/public-frame";
import { getOptionalUser } from "@/lib/session";

export default async function DiscordConnectPage() {
  if (!(await getOptionalUser())) redirect("/sign-in?next=/discord");
  return (
    <PublicFrame>
      <DiscordCodeDialog />
    </PublicFrame>
  );
}
