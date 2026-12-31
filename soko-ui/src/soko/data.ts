// Shared types, and the sample items shown (and labelled as samples) when the server cannot be reached.
export type Role = "buyer" | "retailer";
export type MarketplaceMode = "buyer" | "seller" | "admin";
export type Screen = "browse" | "listing" | "shop" | "chat" | "checkout" | "orders" | "seller";
export type OrderStatus = "Placed" | "Confirmed" | "Preparing" | "Out for delivery" | "Delivered" | "Cancelled" | "Refunded";

export interface Category {
  id: string;
  name: string;
  icon: string;
}

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string;
  read: boolean;
  createdAt?: string;
}
export type PaymentMethod = "M-Pesa" | "Card" | "Cash on delivery";
export type DeliveryMethod = "delivery" | "pickup";

export interface Shop {
  id: string; name: string; category: string; description: string; rating: number; reviews: number;
  address: string; verified: boolean; cover?: string; logo?: string;
  lat?: number; lng?: number; featuredUntil?: string;
}

export interface Listing {
  id: string; shopId: string; title: string; description: string; price: number; currency: string;
  category: string; categoryId?: string; condition: "New" | "Used"; image?: string; stock: number;
  sold: number; featured: boolean; status: string; lat?: number; lng?: number;
}

export interface Order {
  id: string; shopId: string; listingTitle: string; shopName: string; total: number; currency: string;
  status: OrderStatus; rawStatus: string; payment: PaymentMethod; date: string; createdAt?: string; image?: string; address?: string; rating?: number;
}

export interface Message { id: string; from: "me" | "them"; text: string; time: string; }

export const CURRENCY = "KSh";

export const categories = [
  { name: "Electronics", icon: "Smartphone" },
  { name: "Fashion", icon: "Shirt" },
  { name: "Home", icon: "Sofa" },
  { name: "Groceries", icon: "Apple" },
  { name: "Beauty", icon: "Sparkles" },
  { name: "Vehicles", icon: "Car" },
  { name: "Services", icon: "Wrench" },
  { name: "Kids", icon: "Baby" },
] as const;

export const sampleShops: Shop[] = [
  { id: "s1", name: "Mama Njeri Electronics", category: "Electronics", rating: 0, reviews: 0, address: "Biashara St, Nairobi CBD", verified: false, description: "" },
  { id: "s2", name: "Kilimani Fresh Grocers", category: "Groceries", rating: 0, reviews: 0, address: "Argwings Kodhek Rd", verified: false, description: "" },
  { id: "s3", name: "Threadline Fashion House", category: "Fashion", rating: 0, reviews: 0, address: "Westgate Mall, Westlands", verified: false, description: "" },
];

export const sampleListings: Listing[] = [
  { id: "l1", shopId: "s1", title: "Wireless Noise-Cancelling Headphones", price: 6800, currency: CURRENCY, category: "Electronics", condition: "New", image: "https://images.unsplash.com/photo-1583394838336-acd977736f90?w=600&h=600&q=75&auto=format&fit=crop", description: "", stock: 5, sold: 0, featured: false, status: "sample" },
  { id: "l2", shopId: "s3", title: "Statement Silk Scarf", price: 3500, currency: CURRENCY, category: "Fashion", condition: "New", image: "https://images.unsplash.com/photo-1523381210434-271e8be1f52b?w=600&h=600&q=75&auto=format&fit=crop", description: "", stock: 5, sold: 0, featured: false, status: "sample" },
  { id: "l3", shopId: "s2", title: "Fresh Produce Basket (Weekly)", price: 1200, currency: CURRENCY, category: "Groceries", condition: "New", image: "https://images.unsplash.com/photo-1542838132-92c53300491e?w=600&h=600&q=75&auto=format&fit=crop", description: "", stock: 5, sold: 0, featured: false, status: "sample" },
  { id: "l4", shopId: "s1", title: "Smart Fitness Watch", price: 28900, currency: CURRENCY, category: "Electronics", condition: "New", image: "https://images.unsplash.com/photo-1546868871-7041f2a55e12?w=600&h=600&q=75&auto=format&fit=crop", description: "", stock: 5, sold: 0, featured: false, status: "sample" },
  { id: "l5", shopId: "s3", title: "Denim Jacket", price: 4900, currency: CURRENCY, category: "Fashion", condition: "New", image: "https://images.unsplash.com/photo-1543163521-1bf539c55dd2?w=600&h=600&q=75&auto=format&fit=crop", description: "", stock: 5, sold: 0, featured: false, status: "sample" },
  { id: "l6", shopId: "s2", title: "Farm-Fresh Fruit Box", price: 1800, currency: CURRENCY, category: "Groceries", condition: "New", image: "https://images.unsplash.com/photo-1573246123716-6b1782bfc499?w=600&h=600&q=75&auto=format&fit=crop", description: "", stock: 5, sold: 0, featured: false, status: "sample" },
  { id: "l7", shopId: "s1", title: "Bluetooth Speaker", price: 5400, currency: CURRENCY, category: "Electronics", condition: "New", image: "https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?w=600&h=600&q=75&auto=format&fit=crop", description: "", stock: 5, sold: 0, featured: false, status: "sample" },
  { id: "l8", shopId: "s3", title: "Wool Blend Overcoat", price: 2600, currency: CURRENCY, category: "Fashion", condition: "New", image: "https://images.unsplash.com/photo-1483985988355-763728e1935b?w=600&h=600&q=75&auto=format&fit=crop", description: "", stock: 5, sold: 0, featured: false, status: "sample" },
];

export const money = (n: number, c = CURRENCY) => `${c} ${n.toLocaleString("en-KE")}`;
