import { Pencil, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

import { money, type Listing } from "./data";
import { Photo } from "./Photo";

interface ListingsTableProps {
  listings: Listing[];
  searchQuery: string;
  onEdit: (listing: Listing) => void;
  onDelete: (listing: Listing) => void;
}

function state(listing: Listing) {
  if (listing.status === "hidden") return "Hidden by an admin";
  if (listing.status !== "active") return "Not on sale";
  return listing.stock > 0 ? `${listing.stock} left` : "Out of stock";
}

export function ListingsTable({ listings, searchQuery, onEdit, onDelete }: ListingsTableProps) {
  const query = searchQuery.trim().toLowerCase();
  const visible = listings.filter((listing) => !query || `${listing.title} ${listing.category}`.toLowerCase().includes(query));

  return (
    <Card className="overflow-hidden rounded-2xl border-border bg-card shadow-none">
      <div className="flex min-h-16 items-center border-b border-border px-4"><h2 className="font-heading text-base font-semibold">What you sell</h2></div>
      {visible.length === 0 ? <p className="px-4 py-8 font-body text-sm text-muted-foreground">{listings.length === 0 ? "Nothing yet. Add your first item." : `No item matches “${searchQuery.trim()}”.`}</p> : (
        <ul className="divide-y divide-border">
          {visible.map((listing) => (
            <li key={listing.id} className="flex items-center gap-3 px-4 py-3">
              <Photo src={listing.image} alt="" className="h-12 w-12 shrink-0 rounded-lg object-cover" />
              <div className="min-w-0 flex-1">
                <p className="break-words font-body text-sm font-medium leading-snug">{listing.title}</p>
                <p className="mt-1 font-body text-xs text-muted-foreground"><span className="font-heading font-semibold text-primary">{money(listing.price, listing.currency)}</span> · <span className={listing.status === "active" && listing.stock > 0 ? "" : "text-destructive"}>{state(listing)}</span>{listing.sold > 0 && ` · ${listing.sold} sold`}</p>
              </div>
              <Button type="button" variant="ghost" size="icon" className="h-11 w-11 shrink-0" aria-label={`Change ${listing.title}`} onClick={() => onEdit(listing)}><Pencil className="h-4 w-4" aria-hidden="true" /></Button>
              <Button type="button" variant="ghost" size="icon" className="h-11 w-11 shrink-0 text-muted-foreground" aria-label={`Remove ${listing.title}`} onClick={() => onDelete(listing)}><Trash2 className="h-4 w-4" aria-hidden="true" /></Button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
