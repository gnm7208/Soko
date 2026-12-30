import { LocateFixed, Store } from "lucide-react";
import { motion } from "motion/react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

import type { Category, Listing, Shop } from "./data";
import { CategoryChips } from "./CategoryChips";
import { EmptyState } from "./EmptyState";
import { FilterPanel, type QuickFilter } from "./FilterPanel";
import { ListingCard } from "./ListingCard";
import { ShopLogo } from "./Photo";
import { distanceKm, findMe, type Place } from "./place";
import { ProductDrawer } from "./ProductDrawer";
import { Rating, SectionTitle } from "./Shared";
import type { Source } from "./useMarketplaceData";

interface BrowseProps {
  source: Source;
  listings: Listing[];
  shops: Shop[];
  categories: Category[];
  searchQuery: string;
  favoriteIds: string[];
  onSearchChange: (query: string) => void;
  onOpenListing: (listing: Listing) => void;
  onOpenShop: (shop: Shop) => void;
  onCheckout: (listing: Listing) => void;
  onChat: (listing: Listing) => void;
  onSell: () => void;
  onFavoriteToggle: (listingId: string) => void;
}

type SortValue = "relevance" | "price-low" | "price-high";
const NEAR_KM = 5;

const gridContainerVariants = { hidden: {}, show: { transition: { staggerChildren: 0.045 } } };
const grid = "grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4";

export function Browse({ source, listings, shops, categories, searchQuery, favoriteIds, onSearchChange, onOpenListing, onOpenShop, onCheckout, onChat, onSell, onFavoriteToggle }: BrowseProps) {
  const [activeCategory, setActiveCategory] = useState("All");
  const [quickFilter, setQuickFilter] = useState<QuickFilter>(null);
  const [me, setMe] = useState<Place>();
  const [sort, setSort] = useState<SortValue>("relevance");
  const [selected, setSelected] = useState<Listing>();

  const shopsById = useMemo(() => new Map(shops.map((shop) => [shop.id, shop])), [shops]);
  const query = searchQuery.trim().toLowerCase();

  const visible = useMemo(() => {
    const kept = listings.filter((listing) => {
      if (activeCategory !== "All" && listing.category !== activeCategory) return false;
      if (quickFilter === "saved" && !favoriteIds.includes(listing.id)) return false;
      if (quickFilter === "near") {
        const distance = me && distanceKm(me, listing);
        if (distance === undefined || distance > NEAR_KM) return false;
      }
      // The server has already searched. Samples never reach it, so they are searched here.
      return !query || listing.status !== "sample" || `${listing.title} ${listing.category} ${shopsById.get(listing.shopId)?.name}`.toLowerCase().includes(query);
    });
    if (sort === "price-low") kept.sort((a, b) => a.price - b.price);
    if (sort === "price-high") kept.sort((a, b) => b.price - a.price);
    return kept;
  }, [activeCategory, quickFilter, query, sort, listings, me, favoriteIds, shopsById]);

  const featuredShops = shops.filter((shop) => shop.featuredUntil);
  const plain = activeCategory === "All" && !query && !quickFilter;

  const changeFilter = async (filter: QuickFilter) => {
    if (filter === "near" && !me) {
      try {
        setMe(await findMe());
      } catch {
        toast.error("Your phone did not share where you are, so nearby items can’t be found.");
        return;
      }
    }
    setQuickFilter(filter);
  };
  const reset = () => { setActiveCategory("All"); setQuickFilter(null); onSearchChange(""); };
  const cards = (items: Listing[]) => items.map((listing) => <ListingCard key={listing.id} listing={listing} shop={shopsById.get(listing.shopId)} distance={me && distanceKm(me, listing)} onOpen={setSelected} />);

  return (
    <div className="mx-auto max-w-[1180px] space-y-9 px-4 py-6 sm:px-6 sm:py-8">
      {plain && (
        <section className="flex flex-col items-start gap-5 rounded-3xl bg-foreground px-6 py-9 text-background sm:flex-row sm:items-end sm:justify-between sm:px-10">
          <div className="max-w-xl"><h1 className="font-heading text-3xl font-bold leading-[1.1] tracking-[-.04em] sm:text-[38px]">Buy from shops around you.</h1><p className="mt-3 font-body text-base leading-relaxed text-background/80">Message the seller, get directions to the shop, and pay when you have it in your hands.</p></div>
          <Button type="button" variant="outline" className="h-11 shrink-0 gap-2 rounded-lg border-background/30 bg-transparent font-heading text-sm text-background hover:bg-background/10 hover:text-background" onClick={onSell}><Store className="h-4 w-4" aria-hidden="true" /> Sell on Soko</Button>
        </section>
      )}

      {plain && featuredShops.length > 0 && (
        <section aria-labelledby="featured-title">
          <SectionTitle><span id="featured-title">Featured shops</span></SectionTitle>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {featuredShops.map((shop) => (
              <li key={shop.id}><button type="button" onClick={() => onOpenShop(shop)} className="flex w-full items-center gap-3 rounded-2xl border border-border bg-card p-3 text-left transition-colors hover:border-primary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><ShopLogo name={shop.name} src={shop.logo} className="h-14 w-14 rounded-xl object-cover text-xl" /><span className="min-w-0"><span className="block truncate font-heading text-sm font-semibold">{shop.name}</span><span className="mt-0.5 block truncate font-body text-xs text-muted-foreground">{[shop.category, shop.address].filter(Boolean).join(" · ")}</span><span className="mt-0.5 block"><Rating rating={shop.rating} reviews={shop.reviews} size={12} /></span></span></button></li>
            ))}
          </ul>
        </section>
      )}

      <section aria-label="Categories and filters" className="space-y-3">
        <CategoryChips categories={categories} activeCategory={activeCategory} onChange={setActiveCategory} />
        <FilterPanel quickFilter={quickFilter} onChange={(filter) => void changeFilter(filter)} />
      </section>

      <section aria-labelledby="all-listings-title">
        <SectionTitle action={<Select value={sort} onValueChange={(value) => setSort(value as SortValue)}><SelectTrigger aria-label="Sort by" className="h-10 w-[140px] text-xs"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="relevance">Best match</SelectItem><SelectItem value="price-low">Cheapest first</SelectItem><SelectItem value="price-high">Dearest first</SelectItem></SelectContent></Select>}><span id="all-listings-title">{query ? `“${searchQuery.trim()}”` : activeCategory === "All" ? "Everything on sale" : activeCategory}</span></SectionTitle>
        {source === "loading" ? (
          <div className={grid} role="status" aria-label="Loading items">{Array.from({ length: 8 }, (_, index) => <div key={index} className="aspect-[4/5] animate-pulse rounded-2xl bg-secondary motion-reduce:animate-none" />)}</div>
        ) : visible.length > 0 ? (
          <motion.div key={`${activeCategory}-${quickFilter}-${sort}`} variants={gridContainerVariants} initial="hidden" animate="show" className={grid}>{cards(visible)}</motion.div>
        ) : quickFilter === "near" ? (
          <EmptyState icon={LocateFixed} title={`Nothing within ${NEAR_KM} km of you`} text="Only shops that have set their place on the map can be found this way." action="Show everything" onAction={reset} />
        ) : quickFilter === "saved" ? (
          <EmptyState title="Nothing saved here" text="Open an item and tap the heart to keep it." action="Show everything" onAction={reset} />
        ) : plain ? (
          <EmptyState icon={Store} title="Nothing on sale yet" text="Be the first to open a shop." action="Sell on Soko" onAction={onSell} />
        ) : (
          <EmptyState title="Nothing matches" text="Try another word or category." action="Show everything" onAction={reset} />
        )}
      </section>

      <ProductDrawer listing={selected} shop={selected && shopsById.get(selected.shopId)} open={Boolean(selected)} isFavorite={Boolean(selected && favoriteIds.includes(selected.id))} onOpenChange={(open) => !open && setSelected(undefined)} onBuy={(listing) => { setSelected(undefined); onCheckout(listing); }} onMessage={() => { if (selected) onChat(selected); setSelected(undefined); }} onViewDetails={(listing) => { setSelected(undefined); onOpenListing(listing); }} onFavorite={onFavoriteToggle} />
    </div>
  );
}
