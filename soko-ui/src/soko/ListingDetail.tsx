import { ArrowLeft, Heart, MessageCircle, ShieldCheck, Store } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

import { money, type Listing, type Shop } from "./data";
import { ListingCard } from "./ListingCard";
import { buyLabel, canBuy } from "./orders";
import { Photo, ShopLogo } from "./Photo";
import { Rating } from "./Shared";

interface ListingDetailProps {
  listing: Listing;
  listings: Listing[];
  shops: Shop[];
  onBack: () => void;
  onChat: () => void;
  onShop: () => void;
  onCheckout: () => void;
  onOpenListing: (listing: Listing) => void;
  isFavorite: boolean;
  onFavoriteToggle: () => void;
}

export function ListingDetail({ listing, listings, shops, onBack, onChat, onShop, onCheckout, onOpenListing, isFavorite, onFavoriteToggle }: ListingDetailProps) {
  const shop = shops.find((item) => item.id === listing.shopId);
  const more = listings.filter((item) => item.shopId === listing.shopId && item.id !== listing.id).slice(0, 4);
  if (!shop) return null;

  return (
    <div className="mx-auto max-w-[1180px] space-y-8 px-4 py-6 sm:px-6 sm:py-8">
      <Button type="button" variant="ghost" size="sm" onClick={onBack} className="gap-1 text-muted-foreground"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back to browse</Button>
      <div className="grid gap-8 lg:grid-cols-2">
        <Card className="overflow-hidden rounded-2xl border-border bg-secondary shadow-none"><Photo eager src={listing.image} alt={listing.title} className="aspect-square w-full object-cover" /></Card>
        <div>
          <div className="flex items-center gap-2"><Badge variant="secondary" className="rounded-md">{listing.category}</Badge><Badge variant="outline" className="rounded-md text-muted-foreground">{listing.condition}</Badge></div>
          <h1 className="mt-3 font-heading text-3xl font-bold leading-tight tracking-[-.035em]">{listing.title}</h1>
          {listing.sold > 0 && <p className="mt-3 font-body text-sm text-muted-foreground">{listing.sold} sold</p>}
          <p className="mt-5 font-heading text-4xl font-bold tracking-[-.04em] text-primary">{money(listing.price)}</p>
          <p className="mt-5 whitespace-pre-line font-body text-[15px] leading-relaxed text-foreground/90">{listing.description || "The seller has not written a description. Message them to ask."}</p>
          <Button type="button" variant="ghost" className="mt-6 h-auto w-full justify-start gap-3 rounded-xl border border-border bg-card p-3 text-left hover:border-primary/50 hover:bg-card" onClick={onShop}><ShopLogo name={shop.name} src={shop.logo} className="h-11 w-11 rounded-lg object-cover" /><span className="min-w-0 flex-1"><span className="flex items-center gap-1.5 font-heading text-sm font-medium">{shop.name}{shop.verified && <ShieldCheck className="h-3.5 w-3.5 text-accent" aria-label="Verified retailer" />}</span><span className="mt-1 block font-body text-xs text-muted-foreground"><Rating rating={shop.rating} reviews={shop.reviews} /></span></span><Store className="h-[18px] w-[18px] text-muted-foreground" aria-hidden="true" /></Button>
          <div className="mt-6 flex gap-3"><Button type="button" size="lg" className="h-11 flex-1 rounded-lg font-heading text-xs" disabled={!canBuy(listing)} onClick={onCheckout}>{buyLabel(listing)}</Button><Tooltip><TooltipTrigger asChild><Button type="button" size="lg" variant="outline" className="h-11 rounded-lg" disabled={listing.status === "sample"} onClick={onChat} aria-label="Message seller"><MessageCircle className="h-[18px] w-[18px]" aria-hidden="true" /></Button></TooltipTrigger><TooltipContent>Message seller</TooltipContent></Tooltip><Tooltip><TooltipTrigger asChild><Button type="button" size="lg" variant="outline" className={`h-11 rounded-lg ${isFavorite ? "text-primary" : ""}`} onClick={onFavoriteToggle} aria-label={isFavorite ? "Remove from favorites" : "Add to favorites"}><Heart className={`h-[18px] w-[18px] ${isFavorite ? "fill-primary" : ""}`} aria-hidden="true" /></Button></TooltipTrigger><TooltipContent>{isFavorite ? "Remove from favorites" : "Add to favorites"}</TooltipContent></Tooltip></div>
        </div>
      </div>
      {more.length > 0 && <section><h2 className="mb-4 font-heading text-xl font-semibold">More from {shop.name}</h2><div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">{more.map((item) => <ListingCard key={item.id} listing={item} shop={shop} onOpen={onOpenListing} />)}</div></section>}
    </div>
  );
}
