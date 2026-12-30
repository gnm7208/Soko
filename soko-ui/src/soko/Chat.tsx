import { useCallback, useEffect, useRef, useState, type FormEvent } from "react";
import { ChevronLeft, MessageCircle, Send } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

import { api, type ApiConversation, type ApiProfile } from "@/services/api";
import type { Message } from "./data";
import { normalizeMessage } from "./normalizers";

/** Who a new message goes to. Set when the chat was opened from an item, a shop or an order. */
export interface ChatTarget { shopId: string; shopName: string; listingId?: string; listingTitle?: string }

interface ChatProps {
  target?: ChatTarget;
  profile: ApiProfile | null;
  onRequireAuth: () => void;
  onLeaveTarget: () => void;
}

const CHECK_EVERY_MS = 10_000;

function Conversation({ id, title, about, target, profile, onStarted, onBack }: { id?: string; title: string; about?: string | null; target?: ChatTarget; profile: ApiProfile; onStarted: (id: string) => void; onBack: () => void }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!id) return;
    let active = true;
    const read = () => api.getConversation(id).then(({ messages: found }) => { if (active && found) setMessages(found.map((message) => normalizeMessage(message, profile.id))); }).catch(() => undefined);
    void read();
    const timer = window.setInterval(() => { if (!document.hidden) void read(); }, CHECK_EVERY_MS);
    return () => { active = false; window.clearInterval(timer); };
  }, [id, profile.id]);

  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [messages.length]);

  const send = async (event: FormEvent) => {
    event.preventDefault();
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    try {
      if (id) {
        const message = await api.sendMessage(id, body);
        setMessages((current) => [...current, normalizeMessage(message, profile.id)]);
      } else if (target) {
        const started = await api.startConversation({ shop_id: target.shopId, listing_id: target.listingId, body });
        onStarted(started.id);
      }
      setText("");
    } catch {
      toast.error("Message could not be sent. Please try again.");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="flex h-[calc(100dvh-15rem)] min-h-[22rem] flex-col overflow-hidden rounded-2xl border border-border bg-card">
      <div className="flex items-center gap-2 border-b border-border px-2 py-2"><Button type="button" variant="ghost" size="icon" onClick={onBack} className="h-11 w-11 shrink-0" aria-label="All messages"><ChevronLeft className="h-5 w-5" aria-hidden="true" /></Button><div className="min-w-0"><h1 className="truncate font-heading text-sm font-semibold">{title}</h1>{about && <p className="truncate font-body text-xs text-muted-foreground">About {about}</p>}</div></div>
      <div className="flex-1 space-y-3 overflow-y-auto bg-secondary/30 p-4" role="log" aria-label={`Messages with ${title}`}>
        {messages.length === 0 && <p className="py-8 text-center font-body text-sm text-muted-foreground">{id ? "Loading…" : "Write the first message."}</p>}
        {messages.map((message) => (
          <div key={message.id} className={`flex ${message.from === "me" ? "justify-end" : "justify-start"}`}>
            <div className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-sm ${message.from === "me" ? "rounded-br-sm bg-primary text-primary-foreground" : "rounded-bl-sm border border-border bg-card"}`}><p className="whitespace-pre-wrap break-words font-body leading-relaxed">{message.text}</p><p className={`mt-1 font-body text-[11px] ${message.from === "me" ? "text-primary-foreground/80" : "text-muted-foreground"}`}>{message.time}</p></div>
          </div>
        ))}
        <div ref={end} />
      </div>
      <form className="flex items-center gap-2 border-t border-border p-3" onSubmit={send}><Input value={text} onChange={(event) => setText(event.target.value)} placeholder="Write a message" className="h-11 rounded-full" aria-label="Message" maxLength={2000} /><Button type="submit" size="icon" className="h-11 w-11 shrink-0 rounded-full" aria-label="Send message" disabled={sending}><Send className="h-4 w-4" aria-hidden="true" /></Button></form>
    </div>
  );
}

export function Chat({ target, profile, onRequireAuth, onLeaveTarget }: ChatProps) {
  const [conversations, setConversations] = useState<ApiConversation[]>();
  const [failed, setFailed] = useState(false);
  const [openId, setOpenId] = useState<string>();

  const load = useCallback(() => {
    setFailed(false);
    return api.getConversations().then(setConversations).catch(() => setFailed(true));
  }, []);
  useEffect(() => { if (profile) void load(); }, [profile, load]);

  // An earlier conversation about the same thing carries on instead of starting a second one.
  const earlier = target && conversations?.find((chat) => chat.shop_id === target.shopId && (chat.listing_id ?? undefined) === target.listingId);
  const open = conversations?.find(({ id }) => id === openId) ?? earlier;
  const back = () => { setOpenId(undefined); onLeaveTarget(); void load(); };

  return (
    <div className="mx-auto max-w-2xl px-4 py-6 sm:px-6 sm:py-8">
      {!profile ? (
        <div className="rounded-2xl border border-dashed border-border px-6 py-14 text-center"><MessageCircle className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden="true" /><h1 className="mt-4 font-heading text-lg font-semibold">{target ? `Sign in to message ${target.shopName}` : "Sign in to see your messages"}</h1><Button type="button" className="mt-5 h-11 rounded-lg font-heading text-xs" onClick={onRequireAuth}>Sign in</Button></div>
      ) : failed ? (
        <div className="py-14 text-center"><p className="font-body text-sm">Your messages could not be loaded.</p><Button type="button" variant="outline" className="mt-4 h-11 rounded-lg font-heading text-xs" onClick={() => void load()}>Try again</Button></div>
      ) : !conversations ? (
        <p role="status" className="py-14 text-center font-body text-sm text-muted-foreground">Loading your messages…</p>
      ) : open || target ? (
        <Conversation key={open?.id ?? "new"} id={open?.id} title={open?.with_name ?? target?.shopName ?? "Messages"} about={open ? open.listing_title : target?.listingTitle} target={target} profile={profile} onStarted={(id) => void load().then(() => setOpenId(id))} onBack={back} />
      ) : (
        <>
          <h1 className="font-heading text-[32px] font-bold leading-tight tracking-[-.035em]">Messages</h1>
          {conversations.length === 0 ? <p className="mt-3 font-body text-sm text-muted-foreground">{profile.role === "retailer" ? "When a buyer writes to your shop, it shows here." : "Open an item and message its seller. The conversation is kept here."}</p> : (
            <ul className="mt-5 divide-y divide-border border-y border-border">
              {conversations.map((chat) => (
                <li key={chat.id}><button type="button" onClick={() => setOpenId(chat.id)} className="flex min-h-16 w-full items-center gap-3 px-1 py-3 text-left hover:bg-secondary/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"><span className="min-w-0 flex-1"><span className="block truncate font-heading text-sm font-semibold">{chat.with_name}{chat.listing_title && <span className="font-normal text-muted-foreground"> · {chat.listing_title}</span>}</span><span className="mt-0.5 block truncate font-body text-sm text-muted-foreground">{chat.last_message}</span></span>{Boolean(chat.unread_count) && <span className="shrink-0 rounded-full bg-primary px-2 py-0.5 font-heading text-xs font-semibold text-primary-foreground">{chat.unread_count} new</span>}</button></li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
