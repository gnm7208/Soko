import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";

import { api, type ApiReview } from "@/services/api";
import { serverDate } from "./normalizers";
import { Stars } from "./Shared";

const day = (value?: string) => serverDate(value)?.toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" }) ?? "";

/** What buyers wrote about a shop. Nothing is shown for a shop nobody has reviewed. */
export function ShopReviews({ shopId, count }: { shopId: string; count: number }) {
  const [reviews, setReviews] = useState<ApiReview[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [failed, setFailed] = useState(false);

  useEffect(() => { setReviews([]); setPage(1); }, [shopId, count]);
  useEffect(() => {
    if (!count) return;
    let active = true;
    setFailed(false);
    api.getShopReviews(shopId, { page, per_page: 10 })
      .then((result) => {
        if (!active) return;
        setTotal(result.total);
        setReviews((now) => (page === 1 ? result.items : [...now, ...result.items.filter((item) => !now.some(({ id }) => id === item.id))]));
      })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [shopId, count, page]);

  if (!count) return null;
  return (
    <section aria-labelledby="shop-reviews">
      <h2 id="shop-reviews" className="mb-4 font-heading text-xl font-semibold">{count === 1 ? "1 review" : `${count} reviews`}</h2>
      {failed && <p role="status" className="font-body text-sm text-muted-foreground">The reviews could not be loaded. Open this page again to retry.</p>}
      <ul className="divide-y divide-border">
        {reviews.map((review) => (
          <li key={review.id} className="py-4 first:pt-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1"><span className="font-heading text-sm font-semibold">{review.reviewer_name}</span><Stars value={review.rating} /><span className="font-body text-xs text-muted-foreground">{day(review.created_at)}</span></div>
            {review.comment && <p className="mt-1.5 max-w-2xl whitespace-pre-line break-words font-body text-sm leading-relaxed">{review.comment}</p>}
          </li>
        ))}
      </ul>
      {reviews.length < total && <Button type="button" variant="outline" className="mt-2 h-11 rounded-lg font-heading text-xs" onClick={() => setPage(page + 1)}>More reviews</Button>}
    </section>
  );
}
