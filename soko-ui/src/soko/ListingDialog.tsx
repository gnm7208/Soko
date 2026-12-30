import { Camera, Loader2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

import { ApiError, api } from "@/services/api";
import type { Category, Listing } from "./data";

interface ListingDialogProps {
  open: boolean;
  /** Leave out to add a new one. */
  listing?: Listing;
  categories: Category[];
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}

const field = "h-11 bg-background text-sm";

export function ListingDialog({ open, listing, categories, onOpenChange, onSaved }: ListingDialogProps) {
  const [categoryId, setCategoryId] = useState("");
  const [condition, setCondition] = useState("new");
  const [photo, setPhoto] = useState<File>();
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setCategoryId(listing?.categoryId ?? "");
    setCondition(listing?.condition === "Used" ? "used" : "new");
    setPhoto(undefined);
    setError("");
  }, [open, listing]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const read = (name: string) => String(form.get(name) ?? "").trim();
    const price = Number(read("price").replace(/,/g, ""));
    const stock = Number(read("stock"));
    if (read("title").length < 2) return setError("What are you selling?");
    if (!Number.isInteger(price) || price < 1) return setError("Type the price in whole shillings.");
    if (!Number.isInteger(stock) || stock < 0) return setError("Type how many you have.");
    if (!categoryId) return setError("Choose a category.");
    setError("");
    setSaving(true);
    try {
      const values = { title: read("title"), price, stock, description: read("description"), category_id: categoryId, condition: condition as "new" | "used" };
      const saved = listing ? await api.updateListing(listing.id, values) : await api.createListing(values);
      if (photo) {
        // The item itself is safe by now, so a photo that fails must not look like a failed save.
        await api.uploadListingImage(saved.id, photo).catch((reason: unknown) => toast.error(`The item is saved, but not its photo. ${reason instanceof ApiError ? reason.message : ""}`));
      }
      toast.success(listing ? "Changes saved" : "Added to your shop");
      onOpenChange(false);
      onSaved();
    } catch (reason) {
      setError(reason instanceof ApiError ? reason.message : "Couldn’t save that. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto rounded-2xl border-border bg-card p-5 sm:max-w-md">
        <DialogHeader className="text-left"><DialogTitle className="font-heading text-xl font-bold">{listing ? "Change this item" : "New item"}</DialogTitle><DialogDescription className="font-body text-xs text-muted-foreground">Buyers see it as soon as your shop is approved.</DialogDescription></DialogHeader>
        <form key={listing?.id ?? "new"} className="mt-1 space-y-4" onSubmit={submit} noValidate>
          <label className="flex min-h-14 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-border px-3 font-heading text-xs text-muted-foreground focus-within:ring-2 focus-within:ring-ring hover:border-primary/40"><Camera className="h-4 w-4 shrink-0" aria-hidden="true" /> <span className="truncate">{photo ? photo.name : listing?.image ? "Change the photo" : "Add a photo"}</span><input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(event) => setPhoto(event.target.files?.[0])} /></label>
          <div className="space-y-1.5"><Label htmlFor="item-title" className="font-heading text-xs">Name</Label><Input id="item-title" name="title" defaultValue={listing?.title} placeholder="USB-C fast charger" maxLength={255} autoComplete="off" className={field} /></div>
          <div className="grid grid-cols-2 gap-3"><div className="space-y-1.5"><Label htmlFor="item-price" className="font-heading text-xs">Price (KSh)</Label><Input id="item-price" name="price" inputMode="numeric" defaultValue={listing?.price} autoComplete="off" className={field} /></div><div className="space-y-1.5"><Label htmlFor="item-stock" className="font-heading text-xs">How many</Label><Input id="item-stock" name="stock" inputMode="numeric" defaultValue={listing?.stock ?? 1} autoComplete="off" className={field} /></div></div>
          <div className="grid grid-cols-2 gap-3"><div className="space-y-1.5"><Label htmlFor="item-category" className="font-heading text-xs">Category</Label><Select value={categoryId} onValueChange={setCategoryId}><SelectTrigger id="item-category" className={field}><SelectValue placeholder="Choose" /></SelectTrigger><SelectContent>{categories.map(({ id, name }) => <SelectItem key={id} value={id}>{name}</SelectItem>)}</SelectContent></Select></div><div className="space-y-1.5"><Label htmlFor="item-condition" className="font-heading text-xs">Condition</Label><Select value={condition} onValueChange={setCondition}><SelectTrigger id="item-condition" className={field}><SelectValue /></SelectTrigger><SelectContent><SelectItem value="new">New</SelectItem><SelectItem value="used">Used</SelectItem></SelectContent></Select></div></div>
          <div className="space-y-1.5"><Label htmlFor="item-description" className="font-heading text-xs">Description</Label><Textarea id="item-description" name="description" defaultValue={listing?.description} placeholder="Size, colour, what is included" className="min-h-[80px] bg-background text-sm" /></div>
          {error && <p role="alert" className="font-body text-sm text-destructive">{error}</p>}
          <Button type="submit" className="h-11 w-full gap-2 rounded-lg font-heading text-xs" disabled={saving}>{saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}{listing ? "Save changes" : "Add to shop"}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
