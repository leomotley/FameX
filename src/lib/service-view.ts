import type { OrderKind } from "./order-kind";

export type ServiceView = {
  id: string;
  providerServiceId: number;
  name: string;
  detail: string;
  category: string;
  platform: string;
  offering: string;
  kind: OrderKind;
  min: number;
  max: number;
  refill: boolean;
  cancel: boolean;
  averageTime: string | null;
  averageMs: number | null;
  ratePence: number;
  fullRatePence: number;
  description: string;
  featuredSort?: number | null;
};
