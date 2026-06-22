"use client";

import { Minus, Plus } from "lucide-react";
import { cn } from "@/lib/utils";

export function QuantityStepper({
  value,
  onChange,
  min = 1,
  max = 50,
  size = "md",
}: {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  size?: "md" | "sm";
}) {
  const isSm = size === "sm";

  return (
    <div
      className={cn(
        "inline-flex items-center rounded-full border border-line bg-stone",
        isSm ? "h-9" : "h-12"
      )}
    >
      <button
        type="button"
        aria-label="Diminuir quantidade"
        disabled={value <= min}
        onClick={() => onChange(Math.max(min, value - 1))}
        className={cn(
          "flex items-center justify-center rounded-full text-ink transition active:scale-90 disabled:opacity-30 disabled:active:scale-100",
          isSm ? "h-9 w-9" : "h-12 w-12"
        )}
      >
        <Minus className={isSm ? "h-3.5 w-3.5" : "h-4.5 w-4.5"} />
      </button>
      <span
        className={cn(
          "min-w-[1.75rem] text-center font-mono font-semibold tabular-nums text-ink",
          isSm ? "text-sm" : "text-base"
        )}
      >
        {value}
      </span>
      <button
        type="button"
        aria-label="Aumentar quantidade"
        disabled={value >= max}
        onClick={() => onChange(Math.min(max, value + 1))}
        className={cn(
          "flex items-center justify-center rounded-full text-ink transition active:scale-90 disabled:opacity-30 disabled:active:scale-100",
          isSm ? "h-9 w-9" : "h-12 w-12"
        )}
      >
        <Plus className={isSm ? "h-3.5 w-3.5" : "h-4.5 w-4.5"} />
      </button>
    </div>
  );
}
