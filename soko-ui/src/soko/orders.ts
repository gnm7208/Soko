import type { Listing, Order } from "./data";
import { serverDate } from "./normalizers";

/** What the seller does next with an order, following the server's own order of steps. */
const NEXT: Record<string, { status: string; label: string }> = {
  pending: { status: "confirmed", label: "Accept order" },
  confirmed: { status: "paid", label: "Payment received" },
  paid: { status: "preparing", label: "Start preparing" },
  preparing: { status: "out_for_delivery", label: "Send it out" },
  out_for_delivery: { status: "delivered", label: "Mark as delivered" },
};

export const nextStep = (order: Order) => NEXT[order.rawStatus];
export const canCancel = (order: Order) => ["pending", "confirmed"].includes(order.rawStatus);
export const isClosed = (order: Order) => ["Delivered", "Cancelled", "Refunded"].includes(order.status);

export function deliveredSince(orders: Order[], now: Date, days = 7) {
  const from = now.getTime() - days * 86_400_000;
  return orders
    .filter((order) => order.status === "Delivered" && (serverDate(order.createdAt)?.getTime() ?? 0) >= from)
    .reduce((sum, order) => sum + order.total, 0);
}

export const shortId = (id: string) => (id.length > 12 ? id.slice(0, 8).toUpperCase() : id);

export const canBuy = (listing: Listing) => listing.status === "active" && listing.stock > 0;
export const buyLabel = (listing: Listing) => (listing.status === "sample" ? "Sample item" : canBuy(listing) ? "Buy now" : "Out of stock");
