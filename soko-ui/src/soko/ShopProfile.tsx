import { ArrowLeft, MapPin, MessageCircle, Navigation, ShieldCheck } from "lucide-react";

import { Button } from "@/components/ui/button";

import type { Listing, Shop } from "./data";
import { ListingCard } from "./ListingCard";
import { Photo, ShopLogo } from "./Photo";
import { directionsUrl } from "./place";
import { Rating } from "./Shared";
import { ShopReviews } from "./ShopReviews";

interface ShopProfileProps {
  shop: Shop;
  listings: Listing[];
  canMessage: boolean;
  onBack: () => void;
  onOpenListing: (listing: Listing) => void;
  onChat: () => void;
}

export function ShopProfile({ shop, listings, canMessage, onBack, onOpenListing, onChat }: ShopProfileProps) {
  const shopListings = listings.filter((listing) => listing.shopId === shop.id);
  const directions = directionsUrl(shop);

  return (
    <div className="mx-auto max-w-[1180px] space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <Button type="button" variant="ghost" size="sm" onClick={onBack} className="gap-1 text-muted-foreground"><ArrowLeft className="h-4 w-4" aria-hidden="true" /> Back</Button>
      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        {shop.cover && <Photo src={shop.cover} alt="" className="h-40 w-full object-cover sm:h-52" />}
        <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
          <ShopLogo name={shop.name} src={shop.logo} className={`h-20 w-20 rounded-2xl border-4 border-card object-cover text-3xl ${shop.cover ? "-mt-12" : ""}`} />
          <div className="min-w-0 flex-1">
            <h1 className="flex items-center gap-2 font-heading text-2xl font-bold tracking-[-.03em]"><span className="min-w-0 break-words">{shop.name}</span>{shop.verified && <ShieldCheck className="h-[18px] w-[18px] shrink-0 text-accent" aria-label="Approved by Soko" />}</h1>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 font-body text-sm text-muted-foreground"><Rating rating={shop.rating} reviews={shop.reviews} />{shop.address && <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" /> {shop.address}</span>}</div>
          </div>
          <div className="flex flex-wrap gap-2">
            {directions && <Button asChild variant="outline" className="h-11 gap-2 rounded-lg font-heading text-xs"><a href={directions} target="_blank" rel="noreferrer"><Navigation className="h-4 w-4" aria-hidden="true" /> Directions</a></Button>}
            <Button type="button" className="h-11 gap-2 rounded-lg font-heading text-xs" onClick={onChat} disabled={!canMessage}><MessageCircle className="h-4 w-4" aria-hidden="true" /> Message</Button>
          </div>
        </div>
        {shop.description && <p className="max-w-2xl whitespace-pre-line px-5 pb-5 font-body text-sm leading-relaxed">{shop.description}</p>}
      </div>
      <section><h2 className="mb-4 font-heading text-xl font-semibold">{shopListings.length === 0 ? "Nothing on sale right now" : shopListings.length === 1 ? "1 item on sale" : `${shopListings.length} items on sale`}</h2><div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-4">{shopListings.map((listing) => <ListingCard key={listing.id} listing={listing} shop={shop} onOpen={onOpenListing} />)}</div></section>
      <ShopReviews shopId={shop.id} count={shop.reviews} />
    </div>
  );
}
