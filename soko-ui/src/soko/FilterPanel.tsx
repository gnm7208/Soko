import { Check } from "lucide-react";

import { Button } from "@/components/ui/button";

export type QuickFilter = "near" | "saved" | null;

const filters = [{ id: "near", label: "Within 5 km of me" }, { id: "saved", label: "Saved" }] as const;

export function FilterPanel({ quickFilter, onChange }: { quickFilter: QuickFilter; onChange: (filter: QuickFilter) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {filters.map(({ id, label }) => {
        const active = quickFilter === id;
        return <Button key={id} type="button" variant="outline" className={`h-10 gap-1.5 rounded-full px-3.5 text-xs ${active ? "border-primary bg-primary/10 text-foreground hover:bg-primary/15" : "bg-card"}`} onClick={() => onChange(active ? null : id)} aria-pressed={active}>{active && <Check className="h-3.5 w-3.5" aria-hidden="true" />}{label}</Button>;
      })}
    </div>
  );
}
