import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

import { ApiError, api, type ApiWallet } from "@/services/api";
import { money } from "./data";

export function WalletGrowthCard({ wallet, onAsked }: { wallet?: ApiWallet; onAsked: () => void }) {
  const [sending, setSending] = useState(false);
  const balance = wallet?.balance ?? 0;
  const left = wallet?.available ?? 0;
  const waiting = balance - left;

  const requestPayout = async () => {
    setSending(true);
    try {
      await api.requestPayout(left, "Seller payout request");
      toast.success("Request sent. An admin will look at it.");
      onAsked();
    } catch (error) {
      toast.error(error instanceof ApiError ? error.message : "Couldn’t send that request. Please try again.");
    } finally {
      setSending(false);
    }
  };

  return (
    <Card className="rounded-2xl border-border bg-card p-4 shadow-none">
      <h2 className="font-heading text-base font-semibold">Wallet</h2>
      <p className="mt-2 font-heading text-2xl font-bold">{wallet ? money(balance) : "Not opened yet"}</p>
      <p className="mt-1 font-body text-xs text-muted-foreground">Money Soko holds for you. Cash from buyers comes straight to you and is not counted here.</p>
      {waiting > 0 && <p className="mt-3 font-body text-sm">You have asked for {money(waiting)}. An admin has not answered yet.</p>}
      {left > 0 && <Button type="button" variant="outline" className="mt-4 h-11 rounded-lg font-heading text-xs" onClick={requestPayout} disabled={sending}>Ask for {money(left)}</Button>}
    </Card>
  );
}
