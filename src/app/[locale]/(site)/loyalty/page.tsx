import { LoyaltyShowcase } from "@/components/loyalty-showcase";
import { PublicFrame } from "@/components/public-frame";
import { getOptionalUser } from "@/lib/session";

export const metadata = {
  title: "Loyalty",
  description: "Six FameX levels. Lifetime top-ups set your discount, daily rewards, and Discord role.",
};

export default async function LoyaltyPage() {
  const user = await getOptionalUser();
  return (
    <PublicFrame>
      <LoyaltyShowcase signedIn={Boolean(user)} />
    </PublicFrame>
  );
}
