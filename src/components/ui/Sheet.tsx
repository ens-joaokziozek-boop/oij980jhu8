"use client";

import { useEffect, useRef } from "react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

interface SheetProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: "auto" | "tall";
  closeLabel?: string;
}

export function Sheet({ isOpen, onClose, title, children, footer, size = "auto", closeLabel = "Fechar" }: SheetProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen, onClose]);

  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-end justify-center sm:p-4">
          <motion.div
            className="absolute inset-0 bg-ink/40 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            aria-hidden="true"
          />
          <motion.div
            ref={containerRef}
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
            className={cn(
              "relative z-10 flex w-full flex-col bg-paper shadow-floating",
              "rounded-t-[var(--radius-sheet)] sm:rounded-[var(--radius-sheet)] sm:max-w-lg sm:mb-4",
              size === "tall" ? "max-h-[88vh]" : "max-h-[85vh]"
            )}
          >
            <div className="flex items-center justify-center pt-3 shrink-0">
              <div className="h-1.5 w-10 rounded-full bg-line" />
            </div>

            {title && (
              <div className="flex items-center justify-between px-6 pt-3 pb-2 shrink-0">
                <h2 className="font-display text-xl font-semibold text-ink">{title}</h2>
                <button
                  onClick={onClose}
                  aria-label={closeLabel}
                  className="rounded-full p-2 text-ink-soft hover:bg-stone active:scale-90 transition"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            )}

            <div className="overflow-y-auto px-6 pb-4 grow">{children}</div>

            {footer && (
              <div className="shrink-0 border-t border-line bg-paper px-6 py-4 safe-bottom rounded-b-[var(--radius-sheet)]">
                {footer}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
