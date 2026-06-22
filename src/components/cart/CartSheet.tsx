"use client";

import { useState } from "react";
import { Sheet } from "@/components/ui/Sheet";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { CartLineRow } from "@/components/cart/CartLineRow";
import { Receipt } from "lucide-react";
import { computeCartSubtotalCents } from "@/lib/cart";
import { formatCurrencyCents } from "@/lib/i18n";
import { useTranslation } from "@/lib/i18n/useTranslation";
import type { CartLine } from "@/types";

export function CartSheet({
  isOpen,
  onClose,
  lines,
  serviceFeePct,
  onUpdateQuantity,
  onRemove,
  onSubmit,
}: {
  isOpen: boolean;
  onClose: () => void;
  lines: CartLine[];
  serviceFeePct: number;
  onUpdateQuantity: (cartLineId: string, quantity: number) => void;
  onRemove: (cartLineId: string) => void;
  onSubmit: (notes: string) => Promise<void>;
}) {
  const { t } = useTranslation();
  const [orderNotes, setOrderNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const subtotal = computeCartSubtotalCents(lines);
  const serviceFee = Math.round(subtotal * (serviceFeePct / 100));
  const total = subtotal + serviceFee;

  async function handleSubmit() {
    setSubmitting(true);
    try {
      await onSubmit(orderNotes.trim());
      setOrderNotes("");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Sheet
      isOpen={isOpen}
      onClose={onClose}
      title={t("cart.title")}
      closeLabel={t("common.close")}
      size="tall"
      footer={
        lines.length > 0 ? (
          <div className="space-y-3">
            <div className="space-y-1 text-sm">
              <div className="flex justify-between text-ink-soft">
                <span>{t("cart.subtotal")}</span>
                <span className="font-mono">{formatCurrencyCents(subtotal)}</span>
              </div>
              {serviceFeePct > 0 && (
                <div className="flex justify-between text-ink-soft">
                  <span>{t("cart.serviceFee", { pct: serviceFeePct })}</span>
                  <span className="font-mono">{formatCurrencyCents(serviceFee)}</span>
                </div>
              )}
              <div className="flex justify-between pt-1 text-base font-semibold text-ink">
                <span>{t("cart.total")}</span>
                <span className="font-mono">{formatCurrencyCents(total)}</span>
              </div>
            </div>
            <Button variant="primary" size="lg" fullWidth loading={submitting} onClick={handleSubmit}>
              {submitting ? t("cart.sending") : t("cart.sendOrder")}
            </Button>
          </div>
        ) : undefined
      }
    >
      {lines.length === 0 ? (
        <EmptyState
          icon={<Receipt className="h-10 w-10" strokeWidth={1.5} />}
          title={t("cart.empty")}
          description={t("cart.emptyHint")}
        />
      ) : (
        <div className="space-y-1">
          <div>
            {lines.map((line) => (
              <CartLineRow
                key={line.cartLineId}
                line={line}
                onUpdateQuantity={(q) => onUpdateQuantity(line.cartLineId, q)}
                onRemove={() => onRemove(line.cartLineId)}
              />
            ))}
          </div>

          <div className="space-y-2 pt-3">
            <label htmlFor="order-notes" className="text-sm font-semibold text-ink">
              {t("cart.orderNotesLabel")}
            </label>
            <textarea
              id="order-notes"
              value={orderNotes}
              onChange={(e) => setOrderNotes(e.target.value)}
              rows={2}
              maxLength={500}
              className="w-full resize-none rounded-2xl border border-line bg-paper px-4 py-3 text-sm text-ink focus:border-ink"
            />
          </div>
        </div>
      )}
    </Sheet>
  );
}
