import { redirect } from "next/navigation";
import { Toaster } from "@/components/toast";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const users = await prisma.user.count();
  if (users === 0) redirect("/setup");
  return (
    <>
      {children}
      <Toaster />
    </>
  );
}
