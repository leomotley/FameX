import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { User } from "@prisma/client";
import { z } from "zod";
import { runCustomerAction } from "./customer-api";

type Kind = "read" | "write" | "docs";

const text = (value: unknown) => ({ content: [{ type: "text" as const, text: JSON.stringify(value, null, 2) }] });

function marks(kind: Kind, destructive = false) {
  return {
    readOnlyHint: kind !== "write",
    destructiveHint: destructive,
    idempotentHint: kind !== "write",
    openWorldHint: kind === "write",
  };
}

export function createFamexMcp(user: User, origin: string) {
  const icon = `${origin}/icon.svg`;
  const server = new McpServer({
    name: "FameX",
    title: "FameX",
    version: "0.1.0",
    description: "Order followers, likes, and views. You see the charge before you pay.",
    websiteUrl: origin,
    icons: [{ src: icon, mimeType: "image/svg+xml", sizes: ["48x48"] }],
  });

  const call = (action: string, args: Record<string, unknown>) => {
    const params = Object.fromEntries(Object.entries({ action, ...args }).map(([key, value]) => [key, value == null ? "" : String(value)]));
    return runCustomerAction(user, params, origin).then(text);
  };

  server.registerTool(
    "docs",
    {
      title: "API documentation",
      description: "List the FameX actions and what each one does. This does not change an account.",
      annotations: { title: "Documentation", ...marks("docs") },
      _meta: { "famex/kind": "docs" },
    },
    async () =>
      text({
        endpoint: `${origin}/api/v2`,
        mcp: `${origin}/api/mcp`,
        auth: "Send the account API key as Authorization: Bearer, or as key on /api/v2.",
        actions: [
          "services",
          "add",
          "status",
          "orders",
          "balance",
          "refill",
          "refill_status",
          "cancel",
          "payment_methods",
          "topup",
          "referrals",
          "tickets",
          "ticket",
          "ticket_reply",
        ],
      }),
  );

  server.registerTool(
    "services",
    {
      title: "List services",
      description: "List services you can order, with the price per 1,000.",
      annotations: { title: "List services", ...marks("read") },
      _meta: { "famex/kind": "read" },
    },
    async () => call("services", {}),
  );

  server.registerTool(
    "balance",
    {
      title: "Balance",
      description: "Read the account balance.",
      annotations: { title: "Balance", ...marks("read") },
      _meta: { "famex/kind": "read" },
    },
    async () => call("balance", {}),
  );

  server.registerTool(
    "orders",
    {
      title: "List orders",
      description: "List recent orders for this account.",
      annotations: { title: "List orders", ...marks("read") },
      _meta: { "famex/kind": "read" },
    },
    async () => call("orders", {}),
  );

  server.registerTool(
    "status",
    {
      title: "Order status",
      description: "Read the status of one order, or several order numbers separated by commas.",
      annotations: { title: "Order status", ...marks("read") },
      inputSchema: { order: z.string().optional(), orders: z.string().optional() },
      _meta: { "famex/kind": "read" },
    },
    async (args) => call("status", args),
  );

  server.registerTool(
    "add_order",
    {
      title: "Place order",
      description: "Place an order. The charge comes off the balance. A service the provider has withdrawn is refused.",
      annotations: { title: "Place order", ...marks("write") },
      inputSchema: {
        service: z.string(),
        link: z.string().optional(),
        quantity: z.string().optional(),
        comments: z.string().optional(),
        usernames: z.string().optional(),
        username: z.string().optional(),
        answer_number: z.string().optional(),
        groups: z.string().optional(),
        min: z.string().optional(),
        max: z.string().optional(),
        posts: z.string().optional(),
        old_posts: z.string().optional(),
        delay: z.string().optional(),
        expiry: z.string().optional(),
        runs: z.string().optional(),
        interval: z.string().optional(),
      },
      _meta: { "famex/kind": "write" },
    },
    async (args) => call("add", args),
  );

  server.registerTool(
    "refill",
    {
      title: "Request refill",
      description: "Ask for a refill on a completed order when the service includes refill.",
      annotations: { title: "Request refill", ...marks("write") },
      inputSchema: { order: z.string() },
      _meta: { "famex/kind": "write" },
    },
    async (args) => call("refill", args),
  );

  server.registerTool(
    "refill_status",
    {
      title: "Refill status",
      description: "Read the status of a refill.",
      annotations: { title: "Refill status", ...marks("read") },
      inputSchema: { refill: z.string() },
      _meta: { "famex/kind": "read" },
    },
    async (args) => call("refill_status", args),
  );

  server.registerTool(
    "cancel_order",
    {
      title: "Cancel order",
      description: "Cancel an order when the service allows cancellation.",
      annotations: { title: "Cancel order", ...marks("write", true) },
      inputSchema: { orders: z.string() },
      _meta: { "famex/kind": "write" },
    },
    async (args) => call("cancel", args),
  );

  server.registerTool(
    "payment_methods",
    {
      title: "Payment methods",
      description: "List the ways you can add funds.",
      annotations: { title: "Payment methods", ...marks("read") },
      _meta: { "famex/kind": "read" },
    },
    async () => call("payment_methods", {}),
  );

  server.registerTool(
    "request_topup",
    {
      title: "Request top-up",
      description: "Submit a top-up for approval. Money is not added until it is approved.",
      annotations: { title: "Request top-up", ...marks("write") },
      inputSchema: { method: z.string(), amount: z.string(), reference: z.string() },
      _meta: { "famex/kind": "write" },
    },
    async (args) => call("topup", args),
  );

  server.registerTool(
    "referrals",
    {
      title: "Referrals",
      description: "Read the referral link, invited people, and commission earned.",
      annotations: { title: "Referrals", ...marks("read") },
      _meta: { "famex/kind": "read" },
    },
    async () => call("referrals", {}),
  );

  server.registerTool(
    "tickets",
    {
      title: "Support tickets",
      description: "List support tickets on this account.",
      annotations: { title: "Support tickets", ...marks("read") },
      _meta: { "famex/kind": "read" },
    },
    async () => call("tickets", {}),
  );

  server.registerTool(
    "open_ticket",
    {
      title: "Open ticket",
      description: "Open a support ticket.",
      annotations: { title: "Open ticket", ...marks("write") },
      inputSchema: { subject: z.string(), message: z.string() },
      _meta: { "famex/kind": "write" },
    },
    async (args) => call("ticket", args),
  );

  server.registerTool(
    "reply_ticket",
    {
      title: "Reply to ticket",
      description: "Add a reply to one of your open tickets.",
      annotations: { title: "Reply to ticket", ...marks("write") },
      inputSchema: { ticket: z.string(), message: z.string() },
      _meta: { "famex/kind": "write" },
    },
    async (args) => call("ticket_reply", args),
  );

  return server;
}
