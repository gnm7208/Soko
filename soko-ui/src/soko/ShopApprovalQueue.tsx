import { Check, ShieldOff, Star } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

import { mediaUrl, type ApiShop } from "@/services/api";
import { serverDate } from "./normalizers";
import { ShopLogo } from "./Photo";

const statusStyles: Record<string, string> = {
  pending: "border-accent/30 bg-accent/15 text-accent",
  approved: "border-success/30 bg-success/15 text-success",
  suspended: "border-destructive/30 bg-destructive/15 text-destructive",
};
const FEATURE_FOR = [7, 30];

interface ShopApprovalQueueProps {
  shops: ApiShop[];
  onApprove: (id: string) => void;
  onSuspend: (id: string) => void;
  onFeature: (id: string, days: number) => void;
  onUnfeature: (id: string) => void;
}

export function ShopApprovalQueue({ shops, onApprove, onSuspend, onFeature, onUnfeature }: ShopApprovalQueueProps) {
  // New shops first: they are the ones waiting for an answer.
  const sorted = [...shops].sort((a, b) => Number(b.status === "pending") - Number(a.status === "pending"));
  const button = "h-10 gap-1.5 px-3 text-xs";
  return (
    <Card className="overflow-hidden rounded-2xl border-border bg-card shadow-none">
      {sorted.length === 0 ? <p className="px-4 py-10 text-center font-body text-sm text-muted-foreground">No shops yet.</p> : (
        <ul className="divide-y divide-border">
          {sorted.map((shop) => {
            const until = shop.featured ? serverDate(shop.featured_until ?? undefined)?.toLocaleDateString("en-KE", { day: "numeric", month: "short" }) : undefined;
            return (
              <li key={shop.id} className="flex flex-wrap items-center gap-3 px-4 py-3.5">
                <ShopLogo name={shop.name} src={mediaUrl(shop.logo_url)} className="h-10 w-10 rounded-lg object-cover" />
                <div className="min-w-[10rem] flex-1"><p className="break-words font-heading text-sm font-semibold">{shop.name}</p><p className="mt-0.5 break-words font-body text-xs text-muted-foreground">{[shop.category, shop.address, until && `featured until ${until}`].filter(Boolean).join(" · ")}</p></div>
                <Badge variant="outline" className={`shrink-0 rounded-full text-[11px] ${statusStyles[shop.status ?? "pending"] ?? ""}`}>{shop.status ?? "pending"}</Badge>
                <div className="flex flex-wrap gap-2">
                  {shop.status === "approved" ? (
                    <>
                      {shop.featured ? <Button type="button" variant="outline" className={button} onClick={() => onUnfeature(shop.id)}>Stop featuring</Button> : FEATURE_FOR.map((days) => <Button key={days} type="button" variant="outline" className={button} aria-label={`Feature ${shop.name} for ${days} days`} onClick={() => onFeature(shop.id, days)}><Star className="h-3.5 w-3.5 text-primary" aria-hidden="true" /> {days} days</Button>)}
                      <Button type="button" variant="outline" className={`${button} text-destructive`} onClick={() => onSuspend(shop.id)}><ShieldOff className="h-3.5 w-3.5" aria-hidden="true" /> Suspend</Button>
                    </>
                  ) : <Button type="button" className={button} onClick={() => onApprove(shop.id)}><Check className="h-3.5 w-3.5" aria-hidden="true" /> Approve</Button>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
