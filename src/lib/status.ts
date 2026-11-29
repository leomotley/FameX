export function statusLabel(status: string, t: (key: string) => string) {
  const map: Record<string, string> = {
    Pending: "pending",
    Queued: "queued",
    Sending: "queued",
    "In progress": "inProgress",
    Processing: "processing",
    Completed: "completed",
    Partial: "partial",
    Canceled: "cancelled",
    Cancelled: "cancelled",
    Refunded: "refunded",
    Failed: "failed",
  };
  const key = map[status];
  return key ? t(key) : status;
}
