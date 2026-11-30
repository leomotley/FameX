import { cache } from "react";
import { prisma } from "./db";

export const CONTENT_DEFAULTS = {
  heroTitle: "Followers, likes, and views",
  heroBody: "Pick a service, see the charge, and place the order from your balance.",
  announcement: "",
  faq: JSON.stringify([
    {
      q: "How does an order start?",
      a: "Add funds, choose a service, and paste the link. Delivery starts after the order is accepted.",
    },
    {
      q: "Can you refill an order?",
      a: "Refill is available when the service includes it. You'll see it on a completed order.",
    },
    {
      q: "Who can see my link?",
      a: "We store the link so the order can be delivered. The fulfilment provider receives the link and the quantity. We don't sell your details.",
    },
  ]),
  terms:
    "FameX sells social media services. An order is a request to deliver the quantity you choose to the link you provide. Delivery time, refill, and cancellation depend on the service you select, and those terms are shown before you pay.\n\nThe price you see is taken from your balance when the order is placed. If the order is rejected, the charge returns to your balance. A partial delivery may use part of the charge. Balance corrections are recorded with a reason.\n\nYou are responsible for the link you submit and for having the right to promote that account. FameX can refuse an order or close an account that is used to abuse the service.\n\nThese terms are the rules of the website. They are not a substitute for advice about the platform rules of the social network you use.",
  privacy:
    "We collect the details FameX needs to run your account: your name, email address, password hash, balance, orders, the links you submit, support messages, and referral relationships. Sign-in sessions also store an IP address and browser details so we can keep the account secure.\n\nWhen you place an order, we send the link, quantity, and service to our fulfilment provider. Your password, balance, and API key are not sent. Our provider key stays on the server.\n\nWe use this information to take payment requests, place and track orders, pay referral commission, and reply to support. We don't sell personal information.\n\nYou can ask the account owner to correct or close your account. Closing an account does not remove order records we need to keep for the ledger.",
} as const;

export type ContentKey = keyof typeof CONTENT_DEFAULTS;

const CONTENT_TTL_MS = 30_000;
let contentMemory: { at: number; value: Record<ContentKey, string> } | null = null;

export function invalidateContent() {
  contentMemory = null;
}

export const getContent = cache(async () => {
  if (contentMemory && Date.now() - contentMemory.at < CONTENT_TTL_MS) return contentMemory.value;
  const rows = await prisma.contentBlock.findMany();
  const stored = new Map(rows.map((row) => [row.key, row.value]));
  const content: Record<ContentKey, string> = { ...CONTENT_DEFAULTS };
  for (const key of Object.keys(CONTENT_DEFAULTS) as ContentKey[]) {
    const value = stored.get(key);
    if (value === undefined) continue;
    if (key === "heroTitle" && value === "Buy followers with the price in front of you.") continue;
    if (key === "heroBody" && /pounds/i.test(value)) continue;
    if (key === "heroBody" && value === "Choose a service, paste your link, and track delivery from one balance.") continue;
    content[key] = value;
  }
  contentMemory = { at: Date.now(), value: content };
  return content;
});

export function parseFaq(value: string) {
  try {
    const parsed = JSON.parse(value) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((item) => {
      if (!item || typeof item !== "object") return [];
      const question = "q" in item && typeof item.q === "string" ? item.q.trim() : "";
      const answer = "a" in item && typeof item.a === "string" ? item.a.trim() : "";
      if (!question || !answer) return [];
      return [{ q: question, a: answer }];
    });
  } catch {
    return [];
  }
}
