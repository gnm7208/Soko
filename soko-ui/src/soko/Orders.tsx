import { ArrowLeft, PackageSearch } from "lucide-react";
import { useMemo, useState } from "react";

import { Button } from "@/components/ui/button";

import type { ApiProfile } from "@/services/api";
import type { Order } from "./data";
import { OrderCard } from "./OrderCard";
import { isClosed } from "./orders";
import { OrderStatusTabs, type OrderFilter } from "./OrderStatusTabs";

interface OrdersProps {
  searchQuery: string;
  orders: Order[];
  profile: ApiProfile | null;
  onBrowse: () => void;
  onRequireAuth: () => void;
  onMessage: (order: Order) => void;
  onChanged: () => void;
}

function Empty({ title, text, action, onAction }: { title: string; text: string; action: string; onAction: () => void }) {
  return (
    <div className="rounded-2xl border border-dashed border-border px-6 py-14 text-center">
      <PackageSearch className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden="true" />
      <h2 className="mt-4 font-heading text-lg font-semibold">{title}</h2>
      <p className="mt-1 font-body text-sm text-muted-foreground">{text}</p>
      <Button type="button" className="mt-5 h-11 rounded-lg font-heading text-xs" onClick={onAction}>{action}</Button>
    </div>
  );
}

export function Orders({ searchQuery, orders, profile, onBrowse, onRequireAuth, onMessage, onChanged }: OrdersProps) {
  const [filter, setFilter] = useState<OrderFilter>("all");
  const [openId, setOpenId] = useState<string>();

  const counts = useMemo(() => ({ all: orders.length, progress: orders.filter((order) => !isClosed(order)).length, delivered: orders.filter((order) => order.status === "Delivered").length }), [orders]);
  const query = searchQuery.trim().toLowerCase();
  const visible = orders.filter((order) => {
    const kept = filter === "all" || (filter === "delivered" ? order.status === "Delivered" : !isClosed(order));
    return kept && (!query || `${order.id} ${order.listingTitle} ${order.shopName} ${order.status}`.toLowerCase().includes(query));
  });

  return (
    <div className="mx-auto max-w-3xl px-4 pb-16 pt-8 sm:px-6 sm:pt-10">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4"><h1 className="font-heading text-[32px] font-bold leading-tight tracking-[-.035em]">My orders</h1><Button type="button" variant="outline" className="h-11 gap-2 rounded-lg bg-card font-heading text-xs" onClick={onBrowse}><ArrowLeft className="h-4 w-4 text-primary" aria-hidden="true" /> Back to browse</Button></div>
      {!profile ? (
        <Empty title="Sign in to see your orders" text="Every order you place is kept here, with what happens to it." action="Sign in" onAction={onRequireAuth} />
      ) : orders.length === 0 ? (
        <Empty title="No orders yet" text="What you buy will be listed here." action="Find something" onAction={onBrowse} />
      ) : (
        <>
          <div className="mb-7"><OrderStatusTabs value={filter} counts={counts} onChange={setFilter} /></div>
          {visible.length === 0 ? <p className="font-body text-sm text-muted-foreground">{query ? `No order matches “${searchQuery.trim()}”.` : "None here."}</p> : <section className="space-y-4">{visible.map((order, index) => <OrderCard key={order.id} order={order} expanded={openId === undefined ? index === 0 : openId === order.id} onToggle={(id, open) => setOpenId(open ? id : "")} onMessage={onMessage} onChanged={onChanged} />)}</section>}
        </>
      )}
    </div>
  );
}
