"use client";

import { forwardRef } from "react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: ReactNode;
  label: string;
  variant?: "ghost" | "solid";
  badge?: boolean;
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(
  ({ icon, label, variant = "ghost", badge, className, ...props }, ref) => {
    return (
      <button
        ref={ref}
        aria-label={label}
        title={label}
        className={cn(
          "relative inline-flex h-12 w-12 items-center justify-center rounded-full transition-all duration-150 active:scale-90 shrink-0",
          variant === "ghost" && "bg-paper/80 text-ink hover:bg-paper border border-line",
          variant === "solid" && "bg-brand text-brand-foreground hover:brightness-105",
          className
        )}
        {...props}
      >
        {icon}
        {badge && (
          <span className="absolute top-1.5 right-1.5 h-2 w-2 rounded-full bg-danger ring-2 ring-paper" />
        )}
      </button>
    );
  }
);
IconButton.displayName = "IconButton";
