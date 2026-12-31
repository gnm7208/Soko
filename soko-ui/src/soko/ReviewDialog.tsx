import { useState } from "react";
import { Star } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";

import { ApiError, api } from "@/services/api";
import type { Order } from "./data";

const WORDS = ["", "Bad", "Poor", "Okay", "Good", "Very good"];

interface ReviewDialogProps {
  order: Order;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSent: () => void;
}

export function ReviewDialog({ order, open, onOpenChange, onSent }: ReviewDialogProps) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [sending, setSending] = useState(false);

  const send = async () => {
    setSending(true);
    try {
      await api.createReview({ order_id: order.id, rating, comment: comment.trim() || undefined });
      toast.success("Thank you. Your review is on the shop’s page.");
      onOpenChange(false);
      onSent();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Couldn’t send your review. Please try again.");
    } finally {
      setSending(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-2xl border-border bg-card p-5 sm:max-w-sm">
        <DialogHeader className="text-left">
          <DialogTitle className="font-heading text-lg font-bold">Rate this order</DialogTitle>
          <DialogDescription className="font-body text-sm text-muted-foreground">{order.listingTitle}{order.shopName && ` from ${order.shopName}`}. Buyers see your first name, and a review cannot be changed later.</DialogDescription>
        </DialogHeader>
        <fieldset className="mt-2">
          <legend className="sr-only">Stars</legend>
          <div className="flex items-center">
            {[1, 2, 3, 4, 5].map((stars) => (
              <label key={stars} className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring">
                <input type="radio" name="stars" value={stars} checked={rating === stars} onChange={() => setRating(stars)} className="sr-only" aria-label={`${stars} ${stars === 1 ? "star" : "stars"}, ${WORDS[stars].toLowerCase()}`} />
                <Star className={`h-7 w-7 ${stars <= rating ? "fill-primary text-primary" : "text-muted-foreground"}`} aria-hidden="true" />
              </label>
            ))}
            <span className="ml-2 font-heading text-sm font-semibold" aria-hidden="true">{WORDS[rating]}</span>
          </div>
        </fieldset>
        <Textarea value={comment} onChange={(event) => setComment(event.target.value)} maxLength={2000} aria-label="What was it like (optional)" placeholder="What was it like? (optional)" className="min-h-[88px] text-base sm:text-sm" />
        <Button type="button" className="h-11 w-full rounded-lg font-heading text-xs" onClick={send} disabled={!rating || sending}>{rating ? "Send review" : "Pick your stars first"}</Button>
      </DialogContent>
    </Dialog>
  );
}
