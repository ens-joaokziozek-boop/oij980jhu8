"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Bell,
  Check,
  LogOut,
  Package,
  Receipt,
  Banknote,
  CreditCard,
  QrCode as PixIcon,
  HelpCircle,
} from "lucide-react";
import { LogoMark } from "@/components/brand/LogoMark";
import { RESTAURANT_ICONS, type RestaurantIconKey } from "@/components/brand/restaurant-icons";
import { Signature } from "@/components/brand/Signature";
import { ElapsedTimer } from "@/components/ui/ElapsedTimer";
import { formatCurrencyCents } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import type { KitchenOrder } from "@/lib/db/repositories/orders";
import type { WaiterCallWithTable } from "@/lib/db/repositories/waiterCalls";
import type { BillRequestWithTable } from "@/lib/db/repositories/billRequests";

type Tab = "deliveries" | "calls" | "bills";

const PAYMENT_META: Record<string, { label: string; icon: typeof Banknote }> = {
  cash: { label: "Dinheiro", icon: Banknote },
  card: { label: "Cartão", icon: CreditCard },
  pix: { label: "Pix", icon: PixIcon },
};

function playChime() {
  try {
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.setValueAtTime(990, ctx.currentTime + 0.09);
    gain.gain.setValueAtTime(0.28, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.35);
  } catch { /* AudioContext indisponível */ }
}

export function WaiterApp({ slug, restaurantName, logoIcon }: { slug: string; restaurantName: string; logoIcon: string | null }) {
  const RestaurantIcon = logoIcon ? RESTAURANT_ICONS[logoIcon as RestaurantIconKey] : undefined;
  const [tab, setTab] = useState<Tab>("deliveries");
  const [readyOrders, setReadyOrders] = useState<KitchenOrder[]>([]);
  const [calls, setCalls] = useState<WaiterCallWithTable[]>([]);
  const [bills, setBills] = useState<BillRequestWithTable[]>([]);
  const [loading, setLoading] = useState(true);
  const prevPendingRef = useRef(0);

  const load = useCallback(async () => {
    try {
      const res = await fetch(`/api/waiter/dashboard?slug=${slug}`, { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json() as {
        readyOrders: KitchenOrder[];
        waiterCalls: WaiterCallWithTable[];
        billRequests: BillRequestWithTable[];
      };
      const pendingTotal = data.readyOrders.length + data.waiterCalls.length + data.billRequests.length;
      if (pendingTotal > prevPendingRef.current) playChime();
      prevPendingRef.current = pendingTotal;

      setReadyOrders(data.readyOrders);
      setCalls(data.waiterCalls);
      setBills(data.billRequests);
    } finally {
      setLoading(false);
    }
  }, [slug]);

  useEffect(() => {
    load();
    const id = setInterval(load, 5000);
    return () => clearInterval(id);
  }, [load]);

  async function deliverOrder(orderId: string) {
    setReadyOrders((prev) => prev.filter((o) => o.id !== orderId));
    await fetch(`/api/waiter/orders?slug=${slug}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderId }),
    });
  }

  async function resolveCall(callId: string) {
    setCalls((prev) => prev.filter((c) => c.id !== callId));
    await fetch(`/api/waiter/calls?slug=${slug}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ callId }),
    });
  }

  async function closeBill(requestId: string, tableId: string) {
    setBills((prev) => prev.filter((b) => b.id !== requestId));
    // Fecha a conta via API de bills
    await fetch(`/api/waiter/bills?slug=${slug}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ requestId }),
    });
    // Sinaliza liberação da mesa (o cliente precisará se identificar novamente)
    await fetch(`/api/waiter/table-reset?slug=${slug}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ tableId }),
    });
  }

  async function handleLogout() {
    await fetch(`/api/auth?slug=${slug}&type=waiter`, { method: "DELETE" });
    window.location.reload();
  }

  const TABS: { id: Tab; label: string; icon: typeof Package; count: number }[] = [
    { id: "deliveries", label: "Entregas", icon: Package, count: readyOrders.length },
    { id: "calls", label: "Chamados", icon: Bell, count: calls.length },
    { id: "bills", label: "Contas", icon: Receipt, count: bills.length },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-[#0D0B0A] text-[#F2ECE5]">
      {/* Header */}
      <header className="safe-top sticky top-0 z-20 flex items-center justify-between border-b border-[#2D2520] bg-[#0D0B0A]/90 px-5 py-3.5 backdrop-blur-xl">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1D1714]">
            {RestaurantIcon ? (
              <RestaurantIcon className="h-4.5 w-4.5 text-[#3B82F6]" />
            ) : (
              <LogoMark className="h-4.5 w-4.5" color="#3B82F6" />
            )}
          </span>
          <div>
            <h1 className="text-[15px] font-bold leading-tight text-[#F2ECE5]">{restaurantName}</h1>
            <p className="text-[11px] font-semibold text-[#6B5548]">Painel do Garçom</p>
          </div>
        </div>
        <button
          onClick={handleLogout}
          className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#1D1714] text-[#6B5548] active:scale-90"
        >
          <LogOut className="h-4 w-4" />
        </button>
      </header>

      {/* Conteúdo */}
      <main className="flex-1 space-y-3 overflow-y-auto px-4 pb-28 pt-4">
        {tab === "deliveries" && (
          <>
            {!loading && readyOrders.length === 0 && (
              <EmptyTab emoji="📦" text="Nenhum pedido pronto para entrega" />
            )}
            <AnimatePresence mode="popLayout">
              {readyOrders.map((order) => (
                <motion.div
                  key={order.id}
                  layout
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: 80 }}
                  transition={{ duration: 0.25 }}
                  className="rounded-2xl border border-[#2D2520] bg-[#1D1714] p-4"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-lg font-black">#{order.ticketNumber}</span>
                      <span className="rounded-full bg-[#2D2520] px-2.5 py-0.5 text-xs font-semibold text-[#A8917F]">
                        {order.tableLabel}
                      </span>
                    </div>
                    <ElapsedTimer since={order.createdAt} defaultColor="#6B5548" />
                  </div>
                  <ul className="mt-2.5 space-y-1 border-t border-[#2D2520] pt-2.5">
                    {order.items.map((item, i) => (
                      <li key={i} className="text-sm text-[#A8917F]">
                        <span className="font-mono font-bold text-[#3B82F6]">{item.quantity}×</span>{" "}
                        {item.name}
                      </li>
                    ))}
                  </ul>
                  <button
                    onClick={() => deliverOrder(order.id)}
                    className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-green-600 py-3 text-sm font-bold text-white active:scale-[0.97]"
                  >
                    <Check className="h-4 w-4" />
                    Confirmar entrega
                  </button>
                </motion.div>
              ))}
            </AnimatePresence>
          </>
        )}

        {tab === "calls" && (
          <>
            {!loading && calls.length === 0 && (
              <EmptyTab emoji="🔔" text="Nenhum chamado pendente" />
            )}
            <AnimatePresence mode="popLayout">
              {calls.map((call) => (
                <motion.div
                  key={call.id}
                  layout
                  initial={{ opacity: 0, y: -8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: 80 }}
                  transition={{ duration: 0.25 }}
                  className="flex items-center gap-3 rounded-2xl border border-amber-500/25 bg-[#1D1714] p-4"
                >
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-amber-500/15">
                    <Bell className="h-5 w-5 text-amber-400" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-[#F2ECE5]">{call.tableLabel}</p>
                    <ElapsedTimer since={call.createdAt} defaultColor="#6B5548" />
                  </div>
                  <button
                    onClick={() => resolveCall(call.id)}
                    className="shrink-0 rounded-xl bg-[#2D2520] px-4 py-2.5 text-sm font-bold text-[#F2ECE5] active:scale-95"
                  >
                    Atendido
                  </button>
                </motion.div>
              ))}
            </AnimatePresence>
          </>
        )}

        {tab === "bills" && (
          <>
            {!loading && bills.length === 0 && (
              <EmptyTab emoji="🧾" text="Nenhuma conta solicitada" />
            )}
            <AnimatePresence mode="popLayout">
              {bills.map((bill) => {
                const payMeta = bill.paymentPreference ? PAYMENT_META[bill.paymentPreference] : null;
                const PayIcon = payMeta?.icon ?? HelpCircle;
                return (
                  <motion.div
                    key={bill.id}
                    layout
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, x: 80 }}
                    transition={{ duration: 0.25 }}
                    className="rounded-2xl border border-[#2D2520] bg-[#1D1714] p-4"
                  >
                    <div className="flex items-center justify-between">
                      <p className="font-bold text-[#F2ECE5]">{bill.tableLabel}</p>
                      <ElapsedTimer since={bill.createdAt} defaultColor="#6B5548" />
                    </div>
                    <div className="mt-2 flex items-center justify-between rounded-xl bg-[#2D2520] px-3.5 py-2.5">
                      <span className="flex items-center gap-1.5 text-xs font-semibold text-[#A8917F]">
                        <PayIcon className="h-3.5 w-3.5" />
                        {payMeta?.label ?? "Forma não informada"}
                      </span>
                      <span className="font-mono text-sm font-bold text-[#F2ECE5]">
                        {formatCurrencyCents(bill.totalCents)}
                      </span>
                    </div>
                    <button
                      onClick={() => closeBill(bill.id, bill.tableId)}
                      className="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-accent py-3 text-sm font-bold text-accent-foreground active:scale-[0.97]"
                    >
                      <Check className="h-4 w-4" />
                      Fechar conta
                    </button>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </>
        )}
      </main>

      <div className="pointer-events-none fixed inset-x-0 bottom-[64px] z-10 pb-2 text-center">
        <Signature tone="dark" />
      </div>

      {/* Tab bar inferior */}
      <nav className="safe-bottom fixed inset-x-0 bottom-0 z-20 border-t border-[#2D2520] bg-[#0D0B0A]/95 backdrop-blur-xl">
        <div className="flex">
          {TABS.map((t) => {
            const Icon = t.icon;
            const isActive = tab === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setTab(t.id)}
                className={cn(
                  "relative flex flex-1 flex-col items-center gap-1 py-3 transition-colors",
                  isActive ? "text-[#F2ECE5]" : "text-[#6B5548]"
                )}
              >
                <span className="relative">
                  <Icon className="h-5 w-5" />
                  {t.count > 0 && (
                    <span className="absolute -right-2 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
                      {t.count}
                    </span>
                  )}
                </span>
                <span className="text-[11px] font-semibold">{t.label}</span>
                {isActive && (
                  <motion.span
                    layoutId="waiter-tab-indicator"
                    className="absolute top-0 h-0.5 w-10 rounded-full bg-blue-500"
                  />
                )}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

function EmptyTab({ emoji, text }: { emoji: string; text: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-20 text-center">
      <p className="text-4xl">{emoji}</p>
      <p className="text-sm font-medium text-[#33291F]">{text}</p>
    </div>
  );
}
