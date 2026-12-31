import { mediaUrl, type ApiCategory, type ApiListing, type ApiMessage, type ApiNotification, type ApiOrder, type ApiShop } from "@/services/api";

import { categories as knownCategories, CURRENCY, type Category, type Listing, type Message, type NotificationItem, type Order, type OrderStatus, type Shop } from "./data";

// Nothing here may invent a value. What the server does not say stays empty, and the screens leave it out.

export function flattenCategories(tree: ApiCategory[]): ApiCategory[] {
  return tree.flatMap((category) => [category, ...flattenCategories(category.children ?? [])]);
}

export function normalizeCategoryOptions(tree: ApiCategory[]): Category[] {
  return flattenCategories(tree).map((category) => ({
    id: category.id,
    name: category.name,
    icon: category.icon ?? knownCategories.find((known) => known.name === category.name)?.icon ?? "Sparkles",
  }));
}

export const displayCurrency = (currency?: string) => (!currency || currency === "KES" ? CURRENCY : currency);

export function normalizeShop(raw: ApiShop): Shop {
  return {
    id: raw.id,
    name: raw.name,
    category: raw.category,
    description: raw.description ?? "",
    rating: raw.rating_avg ?? 0,
    reviews: raw.rating_count ?? 0,
    address: raw.address ?? "",
    verified: raw.status === "approved",
    logo: mediaUrl(raw.logo_url),
    cover: mediaUrl(raw.cover_url),
    lat: raw.lat ?? undefined,
    lng: raw.lng ?? undefined,
    featuredUntil: raw.featured ? (raw.featured_until ?? undefined) : undefined,
  };
}

export function normalizeListing(raw: ApiListing, categoryNames: Map<string, string>): Listing {
  return {
    id: raw.id,
    shopId: raw.shop_id,
    title: raw.title,
    description: raw.description ?? "",
    price: raw.price,
    currency: displayCurrency(raw.currency),
    category: categoryNames.get(raw.category_id ?? "") ?? "Other",
    categoryId: raw.category_id ?? undefined,
    condition: raw.condition === "used" ? "Used" : "New",
    image: mediaUrl(raw.image_url),
    stock: raw.stock ?? 0,
    sold: raw.sold ?? 0,
    featured: raw.featured ?? false,
    status: raw.status ?? "active",
    lat: raw.lat ?? undefined,
    lng: raw.lng ?? undefined,
  };
}

const STATUSES: Record<string, OrderStatus> = {
  pending: "Placed",
  confirmed: "Confirmed",
  paid: "Confirmed",
  preparing: "Preparing",
  out_for_delivery: "Out for delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
  refunded: "Refunded",
};

function displayPayment(provider?: string): Order["payment"] {
  if (provider === "cash") return "Cash on delivery";
  return provider === "stripe" ? "Card" : "M-Pesa";
}

/** The server writes times in UTC but leaves the zone out. Without it a browser would read them as local. */
export function serverDate(value?: string): Date | undefined {
  if (!value) return undefined;
  const date = new Date(/(Z|[+-]\d\d:?\d\d)$/.test(value) ? value : `${value}Z`);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

const displayDate = (value?: string) =>
  serverDate(value)?.toLocaleString("en-KE", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) ?? "";

export function normalizeOrder(raw: ApiOrder, shopNames: Map<string, string>): Order {
  return {
    id: raw.id,
    shopId: raw.shop_id,
    listingTitle: raw.listing_title ?? "Order",
    image: mediaUrl(raw.listing_image),
    shopName: shopNames.get(raw.shop_id) ?? "",
    total: raw.total,
    currency: displayCurrency(raw.currency),
    status: STATUSES[raw.status] ?? "Placed",
    rawStatus: raw.status,
    payment: displayPayment(raw.payment_method),
    date: displayDate(raw.created_at),
    createdAt: raw.created_at,
    address: raw.delivery_method === "delivery" ? (raw.delivery_address ?? "") : undefined,
    rating: raw.rating,
  };
}

export function normalizeNotification(raw: ApiNotification): NotificationItem {
  return { id: raw.id, type: raw.type, title: raw.title ?? "Soko", body: raw.body ?? "", read: raw.read, createdAt: raw.created_at };
}

export function normalizeMessage(raw: ApiMessage, currentUserId?: string): Message {
  return { id: raw.id, from: currentUserId && raw.sender_id === currentUserId ? "me" : "them", text: raw.body, time: displayDate(raw.created_at) };
}
