import type { LucideIcon } from "lucide-react";

import { Card } from "@/components/ui/card";

interface StatCardProps { icon: LucideIcon; label: string; value: string; tone: string }

export function StatCard({ icon: Icon, label, value, tone }: StatCardProps) {
  return (
    <Card className="flex items-center gap-3 rounded-2xl border-border bg-card p-4 shadow-none">
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${tone}`}><Icon className="h-[17px] w-[17px]" aria-hidden="true" /></span>
      <div className="min-w-0"><p className="font-heading text-lg font-bold leading-tight tracking-[-.02em]">{value}</p><p className="mt-0.5 font-body text-xs text-muted-foreground">{label}</p></div>
    </Card>
  );
}
