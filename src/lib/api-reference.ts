export type ApiParam = {
  name: string;
  type: string;
  required?: boolean;
  description: string;
};

export type ApiEndpoint = {
  id: string;
  title: string;
  description: string;
  params: ApiParam[];
  body: Record<string, string>;
  response: unknown;
};

export const apiEndpoints: ApiEndpoint[] = [
  {
    id: "services",
    title: "List services",
    description: "Returns every service you can order. rate is the price in pounds per 1,000.",
    params: [],
    body: { action: "services" },
    response: [
      {
        service: 1024,
        name: "Instagram likes in Brazil",
        detail: "Up to 10,000 a day",
        type: "Default",
        category: "Instagram",
        rate: "1.23",
        min: "50",
        max: "100000",
        refill: true,
        cancel: false,
        average_time: "42 min",
      },
    ],
  },
  {
    id: "add",
    title: "Place an order",
    description: "Charges the balance and sends the order. Use the service number from services. Send only the fields that service type needs.",
    params: [
      { name: "service", type: "number", required: true, description: "Service number from services." },
      { name: "link", type: "string", description: "Full link, starting with https://. Required except for subscriptions." },
      { name: "quantity", type: "number", description: "Quantity for a default order, comment likes, or a poll." },
      { name: "comments", type: "string", description: "One comment on each line." },
      { name: "usernames", type: "string", description: "One username on each line, for mentions." },
      { name: "username", type: "string", description: "Username for a subscription or comment likes." },
      { name: "answer_number", type: "string", description: "Poll answer number." },
      { name: "groups", type: "string", description: "One group on each line, for invites." },
      { name: "min", type: "number", description: "Subscription minimum." },
      { name: "max", type: "number", description: "Subscription maximum." },
      { name: "posts", type: "number", description: "New posts for a subscription. Use 0 for no limit." },
      { name: "old_posts", type: "number", description: "Existing posts for a subscription." },
      { name: "delay", type: "number", description: "Minutes between subscription posts." },
      { name: "expiry", type: "string", description: "Subscription end date, d/m/Y." },
      { name: "runs", type: "number", description: "Drip-feed runs." },
      { name: "interval", type: "number", description: "Minutes between drip-feed runs." },
    ],
    body: { action: "add", service: "1024", link: "https://instagram.com/p/example", quantity: "200" },
    response: { order: 1001, balance: "12.40", currency: "GBP" },
  },
  {
    id: "status",
    title: "Order status",
    description: "One order, or up to 100 order numbers separated by commas. Omit both to list the latest 50.",
    params: [
      { name: "order", type: "number", description: "One order number." },
      { name: "orders", type: "string", description: "Several order numbers, separated by commas." },
    ],
    body: { action: "status", order: "1001" },
    response: { charge: "0.32000", start_count: "0", status: "Pending", remains: "200", currency: "GBP" },
  },
  {
    id: "orders",
    title: "Recent orders",
    description: "The latest 50 orders on the account.",
    params: [],
    body: { action: "orders" },
    response: [
      {
        order: 1001,
        service: 1024,
        name: "Instagram likes in Brazil",
        link: "https://instagram.com/p/example",
        quantity: 200,
        charge: "0.32000",
        start_count: "0",
        status: "Pending",
        remains: "200",
        currency: "GBP",
      },
    ],
  },
  {
    id: "balance",
    title: "Balance",
    description: "The spendable balance in pounds.",
    params: [],
    body: { action: "balance" },
    response: { balance: "12.40", currency: "GBP" },
  },
  {
    id: "refill",
    title: "Request a refill",
    description: "Asks for a refill when the service includes one and the order is completed.",
    params: [{ name: "order", type: "number", required: true, description: "Order number." }],
    body: { action: "refill", order: "1001" },
    response: { refill: "1" },
  },
  {
    id: "refill_status",
    title: "Refill status",
    description: "Reads the status of a refill returned by refill.",
    params: [{ name: "refill", type: "string", required: true, description: "Refill id from refill." }],
    body: { action: "refill_status", refill: "1" },
    response: { status: "Completed" },
  },
  {
    id: "cancel",
    title: "Cancel orders",
    description: "Cancels up to 100 orders when the service allows cancellation.",
    params: [
      { name: "orders", type: "string", required: true, description: "Order numbers, separated by commas. order is also accepted." },
    ],
    body: { action: "cancel", orders: "1001,1002" },
    response: [
      { order: 1001, cancel: 1 },
      { order: 1002, cancel: { error: "Incorrect order ID" } },
    ],
  },
  {
    id: "payment_methods",
    title: "Payment methods",
    description: "Ways to add funds. fee_fixed and fee_percent are added on top of the deposit. Only the deposit is credited after approval.",
    params: [],
    body: { action: "payment_methods" },
    response: [
      {
        id: "method_id",
        name: "Bank transfer",
        instructions: "Pay the payable amount and use the reference.",
        min: "5",
        max: "500",
        fee_fixed: "0.3",
        fee_percent: 2.9,
        currency: "GBP",
      },
    ],
  },
  {
    id: "topup",
    title: "Request a top-up",
    description: "Submits a top-up for approval. The balance does not change until an admin approves it.",
    params: [
      { name: "method", type: "string", required: true, description: "Payment method id or name." },
      { name: "amount", type: "string", required: true, description: "Deposit in pounds, within the method minimum and maximum." },
      { name: "reference", type: "string", required: true, description: "Payment reference, 2 to 120 characters." },
    ],
    body: { action: "topup", method: "Bank transfer", amount: "20", reference: "FX-2041" },
    response: { topup: "topup_id", status: "pending", amount: "20", fee: "0.88", payable: "20.88", currency: "GBP" },
  },
  {
    id: "referrals",
    title: "Referrals",
    description: "The referral link and commission earned from approved top-ups.",
    params: [],
    body: { action: "referrals" },
    response: {
      enabled: true,
      percent: 5,
      code: "yourcode",
      link: "https://famex.example/sign-up?ref=yourcode",
      invited: 2,
      earned: "1.5",
      currency: "GBP",
    },
  },
  {
    id: "tickets",
    title: "List tickets",
    description: "The latest 50 support tickets, with every message.",
    params: [],
    body: { action: "tickets" },
    response: [{ id: "ticket_id", subject: "Order 1001", status: "open", messages: [{ body: "It has not started.", at: "2026-11-29T12:00:00.000Z" }] }],
  },
  {
    id: "ticket",
    title: "Open a ticket",
    description: "Opens a support ticket.",
    params: [
      { name: "subject", type: "string", required: true, description: "3 to 120 characters." },
      { name: "message", type: "string", required: true, description: "2 to 4,000 characters. body is also accepted." },
    ],
    body: { action: "ticket", subject: "Order 1001", message: "It has not started." },
    response: { ticket: "ticket_id", status: "open" },
  },
  {
    id: "ticket_reply",
    title: "Reply to a ticket",
    description: "Adds a reply to one of your open tickets.",
    params: [
      { name: "ticket", type: "string", required: true, description: "Ticket id." },
      { name: "message", type: "string", required: true, description: "1 to 4,000 characters. body is also accepted." },
    ],
    body: { action: "ticket_reply", ticket: "ticket_id", message: "Any update?" },
    response: { ticket: "ticket_id", status: "open" },
  },
];

export const mcpTools = [
  ["services", "services"],
  ["add", "add_order"],
  ["status", "status"],
  ["orders", "orders"],
  ["balance", "balance"],
  ["refill", "refill"],
  ["refill_status", "refill_status"],
  ["cancel", "cancel_order"],
  ["payment_methods", "payment_methods"],
  ["topup", "request_topup"],
  ["referrals", "referrals"],
  ["tickets", "tickets"],
  ["ticket", "open_ticket"],
  ["ticket_reply", "reply_ticket"],
] as const;
