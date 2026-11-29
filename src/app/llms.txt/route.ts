export function GET() {
  const base = process.env.BETTER_AUTH_URL || "http://localhost:3000";
  const body = `# FameX

FameX sells delivery of followers, likes, views, and comments. You see the charge before you place an order, and it comes off your balance.

## Pages

- [Home](${base}/)
- [Services](${base}/services)
- [API](${base}/api-docs)
- [Terms](${base}/terms)
- [Privacy](${base}/privacy)
- [Cookies](${base}/cookies)
- [Refunds](${base}/refunds)
- [Acceptable use](${base}/acceptable-use)

## API

POST ${base}/api/v2 with your API key.
Actions: services, add, status, orders, balance, refill, refill_status, cancel, payment_methods, topup, referrals, tickets, ticket, ticket_reply.

MCP clients connect to ${base}/api/mcp and send the same key as Authorization: Bearer.
`;
  return new Response(body, { headers: { "content-type": "text/plain; charset=utf-8" } });
}
