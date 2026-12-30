import { useState, type FormEvent } from "react";
import { Banknote, ChevronLeft, Loader2, Store, Truck, type LucideIcon } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Separator } from "@/components/ui/separator";

import { api, ApiError, type ApiProfile } from "@/services/api";
import { money, type DeliveryMethod, type Listing, type Shop } from "./data";
import { Photo } from "./Photo";

interface CheckoutProps {
  listing: Listing;
  shop: Shop;
  profile: ApiProfile | null;
  onBack: () => void;
  onDone: () => void;
  onRequireAuth: () => void;
}

const ADDRESS_KEY = "soko.address";

/**
 * Only cash is offered. The server can record a card or M-Pesa payment, but no payment company is connected
 * to it yet, so nothing would ever be charged and the order would wait for ever.
 */
export function Checkout({ listing, shop, profile, onBack, onDone, onRequireAuth }: CheckoutProps) {
  const [delivery, setDelivery] = useState<DeliveryMethod>("delivery");
  const [address, setAddress] = useState(() => localStorage.getItem(ADDRESS_KEY) ?? "");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!profile) { onRequireAuth(); return; }
    const to = address.trim();
    if (delivery === "delivery" && to.length < 5) { setError("Where should it be brought? Add the estate or road, and the house."); return; }
    setError("");
    setSubmitting(true);
    try {
      await api.createOrder({ shop_id: listing.shopId, items: [{ listing_id: listing.id, qty: 1 }], delivery_method: delivery, delivery_address: delivery === "delivery" ? to : undefined, payment_method: "cash" });
      if (delivery === "delivery") localStorage.setItem(ADDRESS_KEY, to);
      onDone();
    } catch (requestError) {
      toast.error(requestError instanceof ApiError ? requestError.message : "We couldn’t place that order. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const choice = (id: DeliveryMethod, label: string, note: string, Icon: LucideIcon) => (
    <Label htmlFor={`${id}-option`} className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 text-left transition duration-150 focus-within:ring-2 focus-within:ring-ring active:scale-[0.97] ${delivery === id ? "border-primary bg-primary/5" : "hover:border-primary/40"}`}>
      <RadioGroupItem value={id} id={`${id}-option`} className="sr-only" />
      <Icon className={`h-5 w-5 shrink-0 ${delivery === id ? "text-primary" : "text-muted-foreground"}`} aria-hidden="true" />
      <span><span className="block font-heading text-sm font-medium">{label}</span><span className="block font-body text-xs text-muted-foreground">{note}</span></span>
    </Label>
  );

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <Button type="button" variant="ghost" size="sm" onClick={onBack} className="gap-1 text-muted-foreground"><ChevronLeft className="h-4 w-4" aria-hidden="true" /> Back</Button>
      <h1 className="font-heading text-2xl font-bold">Checkout</h1>
      <form onSubmit={submit} noValidate className="grid gap-6 md:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-6">
          <Card className="rounded-2xl border-border p-5 shadow-none">
            <h2 className="mb-3 font-heading font-semibold">How do you want it?</h2>
            <RadioGroup value={delivery} onValueChange={(value) => setDelivery(value as DeliveryMethod)} className="grid gap-3 sm:grid-cols-2">
              {choice("delivery", "Delivery", "Agree the cost with the seller", Truck)}
              {choice("pickup", "Pick it up", shop.address || "Ask the seller where", Store)}
            </RadioGroup>
            {delivery === "delivery" && (
              <div className="mt-4 space-y-1.5">
                <Label htmlFor="address" className="font-heading text-xs">Where to</Label>
                <Input id="address" value={address} onChange={(event) => setAddress(event.target.value)} placeholder="Estate or road, house, landmark" maxLength={300} autoComplete="street-address" aria-invalid={Boolean(error)} aria-describedby={error ? "address-error" : undefined} className="h-11" />
                {error && <p id="address-error" role="alert" className="font-body text-xs text-destructive">{error}</p>}
              </div>
            )}
          </Card>
          <Card className="flex items-start gap-3 rounded-2xl border-border p-5 shadow-none">
            <Banknote className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
            <div><h2 className="font-heading font-semibold">Pay the seller when you get it</h2><p className="mt-1 font-body text-sm text-muted-foreground">Cash, or M-Pesa straight to them. Paying inside Soko is not open yet.</p></div>
          </Card>
        </div>
        <Card className="h-fit rounded-2xl border-border p-5 shadow-none">
          <h2 className="mb-3 font-heading font-semibold">Your order</h2>
          <div className="flex gap-3"><Photo src={listing.image} alt="" className="h-16 w-16 shrink-0 rounded-lg object-cover" /><div className="min-w-0 font-body text-sm"><p className="line-clamp-2">{listing.title}</p><p className="mt-1 text-xs text-muted-foreground">{shop.name}</p></div></div>
          <Separator className="my-4" />
          <div className="flex justify-between font-heading text-lg font-semibold"><span>Total</span><span className="text-primary">{money(listing.price)}</span></div>
          {delivery === "delivery" && <p className="mt-1 font-body text-xs text-muted-foreground">Without the cost of delivery.</p>}
          <Button type="submit" size="lg" className="mt-4 h-11 w-full gap-2 rounded-lg font-heading text-xs" disabled={submitting}>{submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />} {profile ? "Place order" : "Sign in to place order"}</Button>
          <p className="mt-2 font-body text-xs text-muted-foreground">If something goes wrong, you can report it from your orders.</p>
        </Card>
      </form>
    </div>
  );
}
