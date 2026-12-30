import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

import { ApiError, api } from "@/services/api";
import { money, type Order } from "./data";
import { isClosed, nextStep, shortId } from "./orders";
import { StatusBadge } from "./Shared";

export function IncomingOrders({ orders, onChanged }: { orders: Order[]; onChanged: () => void }) {
  const [showClosed, setShowClosed] = useState(false);
  const [busyId, setBusyId] = useState<string>();
  const open = orders.filter((order) => !isClosed(order));
  const shown = showClosed ? orders : open;

  const change = async (order: Order, work: () => Promise<unknown>, done: string) => {
    setBusyId(order.id);
    try {
      await work();
      toast.success(done);
      onChanged();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Couldn’t update that order. Please try again.");
    } finally {
      setBusyId(undefined);
    }
  };

  return (
    <Card className="overflow-hidden rounded-2xl border-border bg-card shadow-none">
      <div className="flex min-h-16 items-center justify-between gap-3 border-b border-border px-4"><h2 className="font-heading text-base font-semibold">Orders</h2>{orders.length > open.length && <Button type="button" variant="ghost" className="h-11 px-2 font-heading text-xs text-accent" onClick={() => setShowClosed(!showClosed)}>{showClosed ? "Hide finished" : "Show finished"}</Button>}</div>
      {shown.length === 0 ? <p className="px-4 py-8 font-body text-sm text-muted-foreground">{orders.length === 0 ? "No orders yet. They show here as soon as a buyer places one." : "Nothing waiting for you."}</p> : (
        <ul className="divide-y divide-border">
          {shown.map((order) => {
            const next = nextStep(order);
            return (
              <li key={order.id} className="px-4 py-4">
                <div className="flex items-start justify-between gap-3"><p className="min-w-0 break-words font-heading text-sm font-semibold">{order.listingTitle}</p><StatusBadge status={order.status} /></div>
                <p className="mt-1 font-body text-xs text-muted-foreground">{[shortId(order.id), order.date].filter(Boolean).join(" · ")}</p>
                <p className="mt-1 break-words font-body text-sm">{order.address === undefined ? "Buyer will collect it" : `Deliver to ${order.address || "an address to agree"}`}</p>
                <div className="mt-3 flex flex-wrap items-center gap-2"><span className="mr-auto font-heading text-sm font-semibold text-primary">{money(order.total, order.currency)}</span>
                  {order.rawStatus === "pending" && <Button type="button" variant="outline" className="h-10 rounded-lg font-heading text-xs" disabled={busyId === order.id} onClick={() => void change(order, () => api.cancelOrder(order.id), "Order declined")}>Decline</Button>}
                  {next && <Button type="button" className="h-10 rounded-lg font-heading text-xs" disabled={busyId === order.id} onClick={() => void change(order, () => api.updateOrderStatus(order.id, next.status), "Order updated")}>{next.label}</Button>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
