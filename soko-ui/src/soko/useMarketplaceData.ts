import { useEffect, useState } from "react";

import { api, COLD_START_TIMEOUT_MS } from "@/services/api";

import { categories as knownCategories, sampleListings, sampleShops, type Category, type Listing, type NotificationItem, type Order, type Shop } from "./data";
import { normalizeCategoryOptions, normalizeListing, normalizeNotification, normalizeOrder, normalizeShop } from "./normalizers";

/**
 * loading: nothing yet. waking: the free server is taking its time, so samples fill the page meanwhile.
 * live: everything shown is real. down: the server did not answer, and the page shows samples.
 */
export type Source = "loading" | "waking" | "live" | "down";
const WAKING_AFTER_MS = 6_000;

interface Market { shops: Shop[]; categories: Category[]; categoryNames: Map<string, string> }

const sampleCategories: Category[] = knownCategories.map((category) => ({ ...category, id: `sample-${category.name}` }));

export function useMarketplaceData(searchQuery = "", profileId?: string) {
  const [refreshToken, setRefreshToken] = useState(0);
  const [source, setSource] = useState<Source>("loading");
  const [market, setMarket] = useState<Market>();
  const [listings, setListings] = useState<Listing[]>();
  const [orders, setOrders] = useState<Order[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);

  useEffect(() => {
    let active = true;
    // Only the first load waits for a sleeping server to wake. Later ones keep the shorter limit.
    const timeoutMs = refreshToken === 0 ? COLD_START_TIMEOUT_MS : undefined;
    const timer = window.setTimeout(() => setSource((now) => (now === "loading" ? "waking" : now)), WAKING_AFTER_MS);
    Promise.all([api.getShops({ page: 1, per_page: 100 }, { timeoutMs }), api.getCategories({ timeoutMs })])
      .then(([shops, tree]) => {
        if (!active) return;
        const categories = normalizeCategoryOptions(tree);
        setMarket({ shops: shops.items.map(normalizeShop), categories, categoryNames: new Map(categories.map(({ id, name }) => [id, name])) });
      })
      .catch(() => { if (active) setSource((now) => (now === "live" ? now : "down")); })
      .finally(() => window.clearTimeout(timer));
    return () => { active = false; window.clearTimeout(timer); };
  }, [refreshToken]);

  useEffect(() => {
    if (!market) return;
    let active = true;
    const query = searchQuery.trim();
    const timer = window.setTimeout(() => {
      api.searchListings({ q: query || undefined, page: 1, per_page: 100, sort: "relevance" })
        .then(({ items }) => {
          if (!active) return;
          setListings(items.map((item) => normalizeListing(item, market.categoryNames)));
          setSource("live");
        })
        .catch(() => { if (active) setSource((now) => (now === "live" ? now : "down")); });
    }, query ? 250 : 0);
    return () => { active = false; window.clearTimeout(timer); };
  }, [market, searchQuery]);

  useEffect(() => {
    if (!profileId) { setOrders([]); setNotifications([]); return; }
    let active = true;
    const shopNames = new Map(market?.shops.map(({ id, name }) => [id, name]));
    api.getOrders({ page: 1, per_page: 100 }).then(({ items }) => { if (active) setOrders(items.map((item) => normalizeOrder(item, shopNames))); }).catch(() => undefined);
    api.getNotifications({ page: 1, per_page: 50 }).then(({ items }) => { if (active) setNotifications(items.map(normalizeNotification)); }).catch(() => undefined);
    return () => { active = false; };
  }, [profileId, market]);

  const samples = source === "waking" || source === "down";
  return {
    source,
    samples,
    shops: samples ? sampleShops : (market?.shops ?? []),
    categories: samples ? sampleCategories : (market?.categories ?? []),
    listings: samples ? sampleListings : (listings ?? []),
    orders,
    notifications,
    refresh: () => setRefreshToken((value) => value + 1),
  };
}
