import { Bell, CheckCircle2, Inbox, PackageCheck, Truck } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";

import type { NotificationItem } from "./data";

interface NotificationPopoverProps {
  hasUnread: boolean;
  notifications: NotificationItem[];
  onMarkRead: () => void | Promise<void>;
}

function NotificationIcon({ type }: { type: string }) {
  if (type === "message") return <PackageCheck className="h-3.5 w-3.5" aria-hidden="true" />;
  if (type === "promotion") return <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />;
  return <Truck className="h-3.5 w-3.5" aria-hidden="true" />;
}

export function NotificationPopover({ hasUnread, notifications, onMarkRead }: NotificationPopoverProps) {
  const items = notifications;
  const markRead = async () => {
    try {
      await onMarkRead();
      toast.success("Notifications marked as read");
    } catch {
      toast.error("Couldn’t mark them as read. Please try again.");
    }
  };

  return (
    <Popover>
      <PopoverTrigger asChild><Button variant="ghost" size="icon" className="relative rounded-full" aria-label={hasUnread ? "Notifications, some not read" : "Notifications"}><Bell className="h-[17px] w-[17px]" aria-hidden="true" />{hasUnread && <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-primary ring-2 ring-background" aria-hidden="true" />}</Button></PopoverTrigger>
      <PopoverContent align="end" className="w-[310px] max-w-[calc(100vw-2rem)] overflow-hidden rounded-2xl p-0"><div className="flex items-center justify-between border-b border-border px-4 py-3"><p className="font-heading text-sm font-semibold">Notifications</p>{hasUnread && <span className="rounded-full bg-primary/10 px-2.5 py-1 font-heading text-[10px] font-semibold text-primary">{items.filter((item) => !item.read).length} new</span>}</div><div className="space-y-1 p-2">{items.length === 0 ? <div className="px-3 py-8 text-center"><Inbox className="mx-auto h-5 w-5 text-muted-foreground" aria-hidden="true" /><p className="mt-2 font-heading text-xs font-semibold">You’re all caught up</p><p className="mt-1 font-body text-[11px] text-muted-foreground">New order and chat updates will appear here.</p></div> : items.slice(0, 6).map((item) => <div key={item.id} className={`flex w-full gap-3 rounded-xl p-3 text-left ${!item.read ? "bg-primary/[.07]" : ""}`}><span className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${item.type === "message" ? "bg-accent/15 text-accent" : item.read ? "bg-success/15 text-success" : "bg-primary/15 text-primary"}`}><NotificationIcon type={item.type} /></span><span className="min-w-0"><span className="block font-heading text-[12px] font-semibold">{item.title}</span><span className="mt-0.5 block text-xs leading-snug text-muted-foreground">{item.body}</span></span></div>)}</div>{hasUnread && <Button variant="link" className="m-1 h-11 px-3 font-heading text-xs text-accent" onClick={markRead}>Mark all as read</Button>}</PopoverContent>
    </Popover>
  );
}
