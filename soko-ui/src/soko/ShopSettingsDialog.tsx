import { useEffect, useState, type FormEvent } from "react";
import { Camera, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";

import { ApiError, api } from "@/services/api";
import type { Category, Shop } from "./data";

interface ShopSettingsDialogProps {
  open: boolean;
  /** Omit to render in "create your shop" mode instead of editing an existing one. */
  shop?: Shop;
  categories: Category[];
  /** A buyer opening a shop has their account turned into a seller's first. */
  isBuyer: boolean;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}

export function ShopSettingsDialog({ open, shop, categories, isBuyer, onOpenChange, onSaved }: ShopSettingsDialogProps) {
  const isCreate = !shop;
  const [name, setName] = useState(shop?.name ?? "");
  const [category, setCategory] = useState(shop?.category ?? "");
  const [address, setAddress] = useState(shop?.address ?? "");
  const [description, setDescription] = useState(shop?.description ?? "");
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (open) { setName(shop?.name ?? ""); setCategory(shop?.category ?? ""); setAddress(shop?.address ?? ""); setDescription(shop?.description ?? ""); setLogoFile(null); setCoverFile(null); setError(""); }
  }, [open, shop]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (name.trim().length < 2) { setError("Give the shop a name."); return; }
    if (!category) { setError("Choose what you mostly sell."); return; }
    setError("");
    setSubmitting(true);
    try {
      const values = { name: name.trim(), category, address: address.trim(), description: description.trim() };
      let id = shop?.id;
      if (id) await api.updateShop(id, values);
      else if (isBuyer) {
        id = (await api.becomeSeller({ shop_name: values.name, category, address: values.address || null })).id;
        if (values.description) await api.updateShop(id, values);
      } else id = (await api.createShop(values)).id;
      if (logoFile) await api.uploadShopImage(id, logoFile, "logo");
      if (coverFile) await api.uploadShopImage(id, coverFile, "cover");
      toast.success(shop ? "Shop details saved" : "Your shop is open. An admin will approve it before buyers see it.");
      onSaved();
      onOpenChange(false);
    } catch (requestError) {
      setError(requestError instanceof ApiError ? requestError.message : "Couldn’t save your shop settings.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto rounded-2xl border-border bg-card p-5 sm:max-w-md">
        <DialogHeader className="text-left"><DialogTitle className="font-heading text-xl font-bold">{isCreate ? "Open your shop" : "Shop details"}</DialogTitle><DialogDescription className="font-body text-xs text-muted-foreground">{isCreate ? "Set up your storefront — you can add photos now or later." : `Update how buyers see ${shop.name}.`}</DialogDescription></DialogHeader>
        <form className="mt-2 space-y-4" onSubmit={submit} noValidate>
          <div className="flex gap-3">
            <label className="flex flex-1 cursor-pointer flex-col items-center gap-1.5 rounded-xl border border-dashed border-border px-3 py-4 text-center font-heading text-[11px] text-muted-foreground hover:border-primary/40">
              <Camera className="h-4 w-4" aria-hidden="true" /> {logoFile ? logoFile.name : "Logo"}
              <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(event) => setLogoFile(event.target.files?.[0] ?? null)} />
            </label>
            <label className="flex flex-1 cursor-pointer flex-col items-center gap-1.5 rounded-xl border border-dashed border-border px-3 py-4 text-center font-heading text-[11px] text-muted-foreground hover:border-primary/40">
              <Camera className="h-4 w-4" aria-hidden="true" /> {coverFile ? coverFile.name : "Cover photo"}
              <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(event) => setCoverFile(event.target.files?.[0] ?? null)} />
            </label>
          </div>
          <div className="space-y-1.5"><Label htmlFor="shop-name" className="font-heading text-xs">Shop name</Label><Input id="shop-name" value={name} onChange={(event) => setName(event.target.value)} className="h-11" /></div>
          <div className="space-y-1.5"><Label htmlFor="shop-category" className="font-heading text-xs">Category</Label><Select value={category} onValueChange={setCategory}><SelectTrigger id="shop-category" className="h-11 text-sm"><SelectValue placeholder="What you mostly sell" /></SelectTrigger><SelectContent>{categories.map(({ id, name: option }) => <SelectItem key={id} value={option}>{option}</SelectItem>)}{category && !categories.some((option) => option.name === category) && <SelectItem value={category}>{category}</SelectItem>}</SelectContent></Select></div>
          <div className="space-y-1.5"><Label htmlFor="shop-address" className="font-heading text-xs">Address</Label><Input id="shop-address" value={address} onChange={(event) => setAddress(event.target.value)} placeholder="Building, road, area" className="h-11" /></div>
          <div className="space-y-1.5"><Label htmlFor="shop-description" className="font-heading text-xs">Description</Label><Textarea id="shop-description" value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Tell buyers what you sell…" className="min-h-[72px] text-sm" /></div>
          {error && <p role="alert" className="text-xs text-destructive">{error}</p>}
          <Button type="submit" className="h-11 w-full gap-2 rounded-lg font-heading text-xs" disabled={submitting}>{submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}{isCreate ? "Open shop" : "Save changes"}</Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
