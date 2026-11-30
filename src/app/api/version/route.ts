export const dynamic = "force-dynamic";

export function GET() {
  return new Response(process.env.NEXT_PUBLIC_BUILD_ID || "dev", {
    headers: { "cache-control": "no-store" },
  });
}
