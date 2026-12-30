import { SearchX, type LucideIcon } from "lucide-react";

import { Button } from "@/components/ui/button";

interface EmptyStateProps { icon?: LucideIcon; title: string; text: string; action: string; onAction: () => void }

export function EmptyState({ icon: Icon = SearchX, title, text, action, onAction }: EmptyStateProps) {
  return (
    <div className="rounded-2xl border border-dashed border-border px-6 py-12 text-center">
      <Icon className="mx-auto h-7 w-7 text-muted-foreground" aria-hidden="true" />
      <h3 className="mt-4 font-heading text-base font-semibold">{title}</h3>
      <p className="mx-auto mt-1 max-w-sm font-body text-sm text-muted-foreground">{text}</p>
      <Button type="button" variant="outline" className="mt-4 h-11 rounded-lg font-heading text-xs" onClick={onAction}>{action}</Button>
    </div>
  );
}
