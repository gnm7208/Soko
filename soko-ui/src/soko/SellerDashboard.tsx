import { Loader2, Package, Plus, Settings, Star, Store, TrendingUp } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

import { ApiError, api, type ApiListing, type ApiProfile, type ApiShop, type ApiWallet } from "@/services/api";

import { money, type Category, type Listing, type Order } from "./data";
import { IncomingOrders } from "./IncomingOrders";
import { ListingDialog } from "./ListingDialog";
import { ListingsTable } from "./ListingsTable";
import { normalizeListing, normalizeShop, serverDate } from "./normalizers";
import { deliveredSince, isClosed } from "./orders";
import { ShopSettingsDialog } from "./ShopSettingsDialog";
import { ShopReviews } from "./ShopReviews";
import { StatCard } from "./StatCard";
import { WalletGrowthCard } from "./WalletGrowthCard";

interface SellerDashboardProps {
  searchQuery: string;
  profile: ApiProfile | null;
  categories: Category[];
  orders: Order[];
  /** False while the server cannot be reached: a shop cannot be opened then. */
  online: boolean;
  onRequireAuth: () => void;
  onBecameSeller: () => void;
  onChanged: () => void;
}

export function SellerDashboard({ searchQuery, profile, categories, orders, online, onRequireAuth, onBecameSeller, onChanged }: SellerDashboardProps) {
  const isRetailer = profile?.role === "retailer";
  const [rawShop, setRawShop] = useState<ApiShop | null>();
  const [rawListings, setRawListings] = useState<ApiListing[]>([]);
  const [wallet, setWallet] = useState<ApiWallet>();
  const [failed, setFailed] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [itemOpen, setItemOpen] = useState(false);
  const [editing, setEditing] = useState<Listing>();
  const [removing, setRemoving] = useState<Listing>();

  const load = useCallback(async () => {
    setFailed(false);
    try {
      const [shop, items] = await Promise.all([api.getMyShop(), api.getMyListings()]);
      setRawShop(shop);
      setRawListings(items);
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) setRawShop(null);
      else setFailed(true);
    }
    api.getWallet().then(setWallet).catch(() => undefined);
  }, []);
  useEffect(() => { if (isRetailer) void load(); }, [isRetailer, profile?.id, load]);

  const shop = useMemo(() => (rawShop ? normalizeShop(rawShop) : undefined), [rawShop]);
  const listings = useMemo(() => {
    const names = new Map(categories.map(({ id, name }) => [id, name]));
    return rawListings.map((item) => normalizeListing(item, names));
  }, [rawListings, categories]);

  const changed = () => { void load(); onChanged(); };
  const settings = <ShopSettingsDialog open={settingsOpen} shop={shop} categories={categories} isBuyer={!isRetailer} onOpenChange={setSettingsOpen} onSaved={() => { if (!isRetailer) onBecameSeller(); changed(); }} />;

  if (!isRetailer || rawShop === null) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center sm:px-6">
        <Store className="mx-auto h-9 w-9 text-primary" aria-hidden="true" />
        <h1 className="mt-4 font-heading text-[32px] font-bold leading-tight tracking-[-.035em]">Open your shop on Soko</h1>
        <p className="mx-auto mt-3 max-w-md font-body text-base text-muted-foreground">Add what you sell with a photo and a price. Buyers order from you, and pay you when they get it.</p>
        {profile?.role === "admin" ? <p className="mt-6 font-body text-sm">Admin accounts cannot have a shop. Use another account to sell.</p> : <Button type="button" className="mt-6 h-11 rounded-lg px-6 font-heading text-sm" disabled={!online} onClick={profile ? () => setSettingsOpen(true) : onRequireAuth}>{profile ? "Open a shop" : "Sign in to start"}</Button>}
        {!online && <p className="mt-3 font-body text-sm text-muted-foreground">Soko cannot be reached right now, so shops cannot be opened yet.</p>}
        {settings}
      </div>
    );
  }
  if (failed && !shop) {
    return <div className="mx-auto max-w-xl px-4 py-20 text-center"><p className="font-body text-sm">Your shop could not be loaded.</p><Button type="button" variant="outline" className="mt-4 h-11 rounded-lg font-heading text-xs" onClick={() => void load()}>Try again</Button></div>;
  }
  if (!shop || !rawShop) return <div className="flex justify-center py-24" role="status" aria-label="Loading your shop"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" aria-hidden="true" /></div>;

  const remove = async () => {
    if (!removing) return;
    try {
      await api.deleteListing(removing.id);
      toast.success(`${removing.title} removed`);
      setRemoving(undefined);
      changed();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Couldn’t remove that. Please try again.");
    }
  };
  const featuredUntil = serverDate(shop.featuredUntil)?.toLocaleDateString("en-KE", { day: "numeric", month: "long" });

  return (
    <div className="mx-auto max-w-[1180px] space-y-6 px-4 py-7 sm:px-6 sm:py-8">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0"><h1 className="break-words font-heading text-3xl font-bold leading-tight tracking-[-.035em]">{shop.name}</h1>{featuredUntil && <p className="mt-1 font-body text-sm text-muted-foreground">Featured on the front page until {featuredUntil}</p>}</div>
        <div className="flex flex-wrap gap-2"><Button type="button" variant="outline" className="h-11 gap-2 rounded-lg font-heading text-sm" onClick={() => setSettingsOpen(true)}><Settings className="h-4 w-4" aria-hidden="true" /> Shop details</Button><Button type="button" className="h-11 gap-2 rounded-lg font-heading text-sm" onClick={() => { setEditing(undefined); setItemOpen(true); }}><Plus className="h-4 w-4" aria-hidden="true" /> New item</Button></div>
      </section>

      {rawShop.status !== "approved" && <p role="status" className="rounded-xl bg-primary/10 px-4 py-3 font-body text-sm">{rawShop.status === "suspended" ? "Your shop is closed by an admin. Buyers cannot see it." : "An admin has to approve your shop before buyers see it. You can add your items now."}</p>}

      <section aria-label="Your shop in numbers" className="grid gap-3 sm:grid-cols-3">
        <StatCard icon={Package} label="Orders waiting" value={String(orders.filter((order) => !isClosed(order)).length)} tone="bg-primary/15 text-primary" />
        <StatCard icon={TrendingUp} label="Delivered in the last 7 days" value={money(deliveredSince(orders, new Date()))} tone="bg-accent/15 text-accent" />
        <StatCard icon={Star} label={shop.reviews === 1 ? "From 1 review" : shop.reviews ? `From ${shop.reviews} reviews` : "Buyers have not rated you yet"} value={shop.reviews ? shop.rating.toFixed(1) : "No rating"} tone="bg-success/15 text-success" />
      </section>

      <section className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <ListingsTable listings={listings} searchQuery={searchQuery} onEdit={(listing) => { setEditing(listing); setItemOpen(true); }} onDelete={setRemoving} />
        <div className="space-y-6"><IncomingOrders orders={orders} onChanged={changed} /><WalletGrowthCard wallet={wallet} onAsked={() => void load()} /></div>
      </section>

      <ShopReviews shopId={shop.id} count={shop.reviews} />

      <ListingDialog open={itemOpen} listing={editing} categories={categories} onOpenChange={setItemOpen} onSaved={changed} />
      {settings}
      <Dialog open={Boolean(removing)} onOpenChange={(open) => !open && setRemoving(undefined)}>
        <DialogContent className="rounded-2xl border-border bg-card p-5 sm:max-w-sm">
          <DialogHeader className="text-left"><DialogTitle className="font-heading text-lg font-bold">Remove this item?</DialogTitle><DialogDescription className="font-body text-sm text-muted-foreground">Buyers will no longer find {removing?.title}. Orders already placed stay as they are.</DialogDescription></DialogHeader>
          <div className="mt-2 flex flex-wrap gap-2"><Button type="button" variant="destructive" className="h-11 rounded-lg font-heading text-xs" onClick={() => void remove()}>Remove it</Button><Button type="button" variant="outline" className="h-11 rounded-lg font-heading text-xs" onClick={() => setRemoving(undefined)}>Keep it</Button></div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
