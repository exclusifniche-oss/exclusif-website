import type { OrderStatus } from "@/services/orders/order.service";

/** An order's status as a shopper reads it. */
const STATUS_WORDS: Record<OrderStatus, string> = {
  new: "Received",
  confirmed: "Confirmed",
  processing: "Being prepared",
  ready_for_delivery: "Ready for delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
  refunded: "Refunded",
};

export const orderStatusLabel = (status: string): string =>
  STATUS_WORDS[status as OrderStatus] ?? status.replace(/_/g, " ");

/** "21 Dec 2026" — the same on every device, whatever its region. */
export const orderDate = (iso: string | null | undefined): string => {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`;
};
