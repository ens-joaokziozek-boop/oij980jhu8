import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function MetricCard({
  icon: Icon,
  label,
  value,
  hint,
  tone = "neutral",
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  hint?: string;
  tone?: "neutral" | "brand";
}) {
  return (
    <div className="rounded-2xl bg-paper p-5 shadow-[var(--shadow-card)]">
      <div
        className={cn(
          "mb-3 flex h-9 w-9 items-center justify-center rounded-xl",
          tone === "brand" ? "bg-accent/12 text-accent" : "bg-stone text-ink-soft"
        )}
      >
        <Icon className="h-4.5 w-4.5" />
      </div>
      <p className="text-[12px] font-semibold uppercase tracking-wider text-ink-faint">{label}</p>
      <p className="mt-1 font-mono text-2xl font-bold tabular-nums text-ink">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-ink-soft">{hint}</p>}
    </div>
  );
}
