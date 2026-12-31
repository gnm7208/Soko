import { useState } from "react";
import { ChevronDown, Flag, MessageCircle, Star, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";

import { ApiError, api } from "@/services/api";
import type { Order } from "./data";
import { money } from "./data";
import { canCancel, shortId } from "./orders";
import { OrderTracker } from "./OrderTracker";
import { Photo } from "./Photo";
import { ReviewDialog } from "./ReviewDialog";
import { Stars, StatusBadge } from "./Shared";

interface OrderCardProps {
  order: Order;
  expanded: boolean;
  onToggle: (id: string, open: boolean) => void;
  onMessage: (order: Order) => void;
  onChanged: () => void;
}

const uiEase = [0.22, 1, 0.36, 1] as const;

export function OrderCard({ order, expanded, onToggle, onMessage, onChanged }: OrderCardProps) {
  const shouldReduceMotion = useReducedMotion();
  const [reportOpen, setReportOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const cancel = async () => {
    setSubmitting(true);
    try {
      await api.cancelOrder(order.id);
      toast.success("Order cancelled");
      setCancelOpen(false);
      onChanged();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Couldn’t cancel that order. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const submitReport = async () => {
    if (reason.trim().length < 5) { toast.error("Tell us a bit more about the issue."); return; }
    setSubmitting(true);
    try {
      await api.createDispute({ order_id: order.id, reason: reason.trim() });
      toast.success("Report sent — our team will follow up.");
      setReportOpen(false);
      setReason("");
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Couldn’t send that report. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card className="overflow-hidden rounded-2xl border-border bg-card shadow-none">
      <Button type="button" variant="ghost" className="h-auto w-full items-start justify-start gap-4 whitespace-normal rounded-none p-4 text-left hover:bg-background/70 sm:p-5" onClick={() => onToggle(order.id, !expanded)} aria-expanded={expanded} aria-controls={`order-details-${order.id}`}>
        <Photo src={order.image} alt="" className="h-16 w-16 shrink-0 rounded-xl object-cover" />
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2"><span className="font-heading text-sm font-semibold leading-tight">{order.listingTitle}</span><StatusBadge status={order.status} /></span>
          <span className="mt-1.5 block font-body text-xs text-muted-foreground">{[order.shopName, order.date].filter(Boolean).join(" · ")}</span>
          <span className="mt-1.5 block font-heading text-sm font-semibold text-primary">{money(order.total, order.currency)}</span>
        </span>
        <ChevronDown className={`mt-1 h-4 w-4 shrink-0 text-muted-foreground transition-transform ${expanded ? "rotate-180" : ""}`} aria-hidden="true" />
      </Button>
      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            key="details"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={shouldReduceMotion ? { duration: 0 } : { duration: 0.25, ease: uiEase }}
            className="overflow-hidden"
          >
            <div id={`order-details-${order.id}`} className="border-t border-border p-4 sm:p-5">
              <OrderTracker order={order} />
              <dl className="mt-4 grid gap-x-4 gap-y-1 font-body text-sm sm:grid-cols-[auto_1fr]">
                <dt className="text-muted-foreground">Order</dt><dd>{shortId(order.id)}</dd>
                <dt className="text-muted-foreground">Payment</dt><dd>{order.payment}</dd>
                <dt className="text-muted-foreground">{order.address === undefined ? "Collect" : "Deliver to"}</dt><dd className="break-words">{order.address === undefined ? "From the shop" : order.address || "Agree with the seller"}</dd>
                {order.rating && <><dt className="text-muted-foreground">You gave</dt><dd><Stars value={order.rating} /></dd></>}
              </dl>
              <div className="mt-5 flex flex-wrap gap-2">
                {order.status === "Delivered" && !order.rating && <Button type="button" className="h-10 gap-1.5 font-heading text-xs" onClick={() => setReviewOpen(true)}><Star className="h-4 w-4" aria-hidden="true" /> Rate this order</Button>}
                <Button type="button" variant="outline" className="h-10 gap-1.5 font-heading text-xs" onClick={() => onMessage(order)}><MessageCircle className="h-4 w-4 text-accent" aria-hidden="true" /> Message seller</Button>
                {canCancel(order) && <Button type="button" variant="outline" className="h-10 gap-1.5 font-heading text-xs" onClick={() => setCancelOpen(true)}><X className="h-4 w-4" aria-hidden="true" /> Cancel order</Button>}
                <Button type="button" variant="outline" className="h-10 gap-1.5 font-heading text-xs" onClick={() => setReportOpen(true)}><Flag className="h-4 w-4 text-destructive" aria-hidden="true" /> Report a problem</Button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <ReviewDialog order={order} open={reviewOpen} onOpenChange={setReviewOpen} onSent={onChanged} />

      <Dialog open={reportOpen} onOpenChange={(open) => { setReportOpen(open); if (!open) setReason(""); }}>
        <DialogContent className="rounded-2xl border-border bg-card p-5 sm:max-w-sm">
          <DialogHeader className="text-left"><DialogTitle className="font-heading text-lg font-bold">Report a problem</DialogTitle><DialogDescription className="font-body text-xs text-muted-foreground">Tell us what went wrong with {order.listingTitle}. Our team will review it.</DialogDescription></DialogHeader>
          <div className="mt-2 space-y-4">
            <Textarea value={reason} onChange={(event) => setReason(event.target.value)} aria-label="What went wrong" placeholder="Item arrived damaged, wrong item, missing parts…" className="min-h-[88px] text-sm" />
            <Button type="button" className="w-full rounded-lg font-heading text-xs" onClick={submitReport} disabled={submitting}>Send report</Button>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={cancelOpen} onOpenChange={setCancelOpen}>
        <DialogContent className="rounded-2xl border-border bg-card p-5 sm:max-w-sm">
          <DialogHeader className="text-left"><DialogTitle className="font-heading text-lg font-bold">Cancel this order?</DialogTitle><DialogDescription className="font-body text-sm text-muted-foreground">{order.listingTitle} will not be sent. You can order it again later.</DialogDescription></DialogHeader>
          <div className="mt-2 flex flex-wrap gap-2"><Button type="button" variant="destructive" className="h-11 rounded-lg font-heading text-xs" onClick={cancel} disabled={submitting}>Cancel the order</Button><Button type="button" variant="outline" className="h-11 rounded-lg font-heading text-xs" onClick={() => setCancelOpen(false)}>Keep it</Button></div>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
