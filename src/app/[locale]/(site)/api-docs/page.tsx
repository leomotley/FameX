import { headers } from "next/headers";
import { ApiReference } from "@/components/api-reference";
import { PublicFrame } from "@/components/public-frame";

export const dynamic = "force-dynamic";

export default async function ApiDocsPage() {
  const headerStore = await headers();
  const host = headerStore.get("x-forwarded-host") ?? headerStore.get("host") ?? "localhost:3000";
  const proto = headerStore.get("x-forwarded-proto") ?? "http";
  return (
    <PublicFrame>
      <ApiReference origin={`${proto}://${host}`} />
    </PublicFrame>
  );
}
