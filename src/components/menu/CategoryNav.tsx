"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { useTranslation } from "@/lib/i18n/useTranslation";
import type { Category } from "@/types";

export function CategoryNav({
  categories,
  activeId,
  onSelect,
}: {
  categories: Category[];
  activeId: string | null;
  onSelect: (id: string) => void;
}) {
  const { text } = useTranslation();
  const activeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    activeRef.current?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
  }, [activeId]);

  return (
    <div className="scroll-no-bar flex gap-2 overflow-x-auto px-5 py-3 sm:px-6">
      {categories.map((category) => {
        const isActive = category.id === activeId;
        return (
          <button
            key={category.id}
            ref={isActive ? activeRef : undefined}
            type="button"
            onClick={() => onSelect(category.id)}
            className={cn(
              "shrink-0 rounded-full px-4 py-2 text-[13px] font-semibold transition-all duration-200 active:scale-95",
              isActive
                ? "bg-ink text-paper"
                : "border border-line text-ink-soft hover:border-ink-faint hover:text-ink"
            )}
          >
            {text(category.name)}
          </button>
        );
      })}
    </div>
  );
}
