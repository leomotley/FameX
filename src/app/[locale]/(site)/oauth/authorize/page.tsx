import { redirect } from "next/navigation";
import { PublicFrame } from "@/components/public-frame";
import { approveOauthAction } from "@/lib/actions/oauth";
import { prisma } from "@/lib/db";
import { getRealUser } from "@/lib/session";

export default async function AuthorizePage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const params = await searchParams;
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) if (value) query.set(key, value);
  const user = await getRealUser();
  if (!user) redirect(`/sign-in?next=${encodeURIComponent(`/oauth/authorize?${query.toString()}`)}`);
  const client = params.client_id ? await prisma.oauthClient.findUnique({ where: { clientId: params.client_id } }) : null;
  const uris = client ? (JSON.parse(client.redirectUris) as string[]) : [];
  const valid = Boolean(client && params.redirect_uri && uris.includes(params.redirect_uri) && params.code_challenge && params.code_challenge_method === "S256" && params.state && params.response_type === "code");
  return (
    <PublicFrame>
      <main className="mx-auto max-w-md px-4 py-16">
        <h1 className="h1">Connect to FameX</h1>
        {valid && client ? (
          <>
            <p className="mt-4 text-ink-muted">{client.name} is asking to use your FameX account. It can place orders and read your balance.</p>
            <form action={approveOauthAction} className="mt-8">
              <input type="hidden" name="client_id" value={params.client_id} />
              <input type="hidden" name="redirect_uri" value={params.redirect_uri} />
              <input type="hidden" name="code_challenge" value={params.code_challenge} />
              <input type="hidden" name="state" value={params.state} />
              <button className="fx-btn fx-btn-primary">Allow</button>
            </form>
          </>
        ) : (
          <p className="mt-4 text-ink-muted">This connection request is not valid.</p>
        )}
      </main>
    </PublicFrame>
  );
}
