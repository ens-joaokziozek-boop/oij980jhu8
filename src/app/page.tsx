// IMPORTANTE: força renderização no servidor a cada request (não em build-time).
// Sem isso, o Next.js pré-renderiza a página durante o build — nesse momento o
// banco ainda não tem dados (seed ainda não rodou) e o HTML fica cacheado com
// "Nenhum restaurante cadastrado" para sempre.
export const dynamic = "force-dynamic";

import { ChefHat, LayoutGrid, QrCode, Store, Wallet } from "lucide-react";
import { listActiveRestaurants, listTablesForRestaurant } from "@/lib/db/repositories/restaurants";
import { Wordmark } from "@/components/brand/Wordmark";
import { RestaurantMark } from "@/components/brand/RestaurantMark";
import { Signature } from "@/components/brand/Signature";

export default function HomePage() {
  const restaurants = listActiveRestaurants();

  return (
    <main className="min-h-screen bg-stone">
      <div className="mx-auto max-w-3xl px-6 py-16 sm:py-20">
        {/* Hero */}
        <div className="space-y-4 text-center">
          <Wordmark className="justify-center" iconClassName="h-9 w-9" textClassName="text-2xl" />
          <h1 className="font-display text-[2.1rem] font-bold leading-[1.15] text-ink sm:text-4xl">
            A plataforma completa para
            <br />
            operar seu restaurante
          </h1>
          <p className="mx-auto max-w-md text-[15px] leading-relaxed text-ink-soft">
            Cardápio digital, cozinha em tempo real, garçons e financeiro —
            tudo conectado. Escolha um restaurante de demonstração abaixo
            para explorar cada módulo.
          </p>
        </div>

        {/* Restaurantes */}
        <div className="mt-14 space-y-5">
          {restaurants.map((restaurant) => {
            const tables = listTablesForRestaurant(restaurant.id);
            const brandStyle = { "--brand": restaurant.primaryColor } as React.CSSProperties;

            return (
              <div
                key={restaurant.id}
                style={brandStyle}
                className="overflow-hidden rounded-[1.75rem] bg-paper shadow-[var(--shadow-card)]"
              >
                {/* Cabeçalho do restaurante */}
                <div className="flex items-center gap-4 border-b border-line/70 p-5">
                  <RestaurantMark name={restaurant.name} logoIcon={restaurant.logoIcon} size="lg" />
                  <div className="min-w-0">
                    <h2 className="font-display text-xl font-bold text-ink">{restaurant.name}</h2>
                    {restaurant.tagline && (
                      <p className="text-sm text-ink-soft">{restaurant.tagline}</p>
                    )}
                  </div>
                </div>

                {/* Acesso do cliente — mesas */}
                <div className="space-y-2.5 p-5">
                  <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-ink-faint">
                    <QrCode className="h-3.5 w-3.5" />
                    Cardápio do cliente — mesas
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {tables.map((table) => (
                      <a
                        key={table.id}
                        href={`/m/${restaurant.slug}/${table.qrToken}`}
                        className="inline-flex items-center gap-1.5 rounded-full border border-line bg-stone px-3.5 py-2 text-[13px] font-semibold text-ink transition hover:border-brand hover:text-brand active:scale-95"
                      >
                        {table.label}
                      </a>
                    ))}
                    {tables.length === 0 && (
                      <p className="text-sm text-ink-faint">Nenhuma mesa cadastrada ainda.</p>
                    )}
                  </div>
                </div>

                {/* Acesso da equipe */}
                <div className="grid grid-cols-4 divide-x divide-line/70 border-t border-line/70">
                  <a
                    href={`/admin/${restaurant.slug}`}
                    className="flex flex-col items-center gap-1.5 py-4 transition hover:bg-stone active:bg-stone"
                  >
                    <Store className="h-4.5 w-4.5 text-ink-soft" />
                    <span className="text-[12px] font-semibold text-ink-soft">Produtos</span>
                  </a>
                  <a
                    href={`/cozinha/${restaurant.slug}`}
                    className="flex flex-col items-center gap-1.5 py-4 transition hover:bg-stone active:bg-stone"
                  >
                    <ChefHat className="h-4.5 w-4.5 text-ink-soft" />
                    <span className="text-[12px] font-semibold text-ink-soft">Cozinha</span>
                  </a>
                  <a
                    href={`/garcom/${restaurant.slug}`}
                    className="flex flex-col items-center gap-1.5 py-4 transition hover:bg-stone active:bg-stone"
                  >
                    <LayoutGrid className="h-4.5 w-4.5 text-ink-soft" />
                    <span className="text-[12px] font-semibold text-ink-soft">Garçom</span>
                  </a>
                  <a
                    href={`/financeiro/${restaurant.slug}`}
                    className="flex flex-col items-center gap-1.5 py-4 transition hover:bg-stone active:bg-stone"
                  >
                    <Wallet className="h-4.5 w-4.5 text-ink-soft" />
                    <span className="text-[12px] font-semibold text-ink-soft">Financeiro</span>
                  </a>
                </div>
              </div>
            );
          })}

          {restaurants.length === 0 && (
            <div className="flex flex-col items-center gap-3 rounded-[1.75rem] bg-paper p-12 text-center shadow-[var(--shadow-card)]">
              <p className="text-sm text-ink-soft">
                Nenhum restaurante cadastrado. Rode <code className="font-mono">npm run db:seed</code> para
                carregar os dados de demonstração.
              </p>
            </div>
          )}
        </div>

        <p className="mt-12 text-center text-xs text-ink-faint">
          Painéis de Produtos, Cozinha, Garçom e Financeiro pedem PIN de acesso — padrão{" "}
          <code className="font-mono">1234</code> nos dados de demonstração.
        </p>

        <div className="mt-6 flex flex-col items-center gap-2">
          <a
            href="/hub"
            className="text-[12px] font-medium text-ink-faint transition hover:text-ink-soft"
          >
            + Adicionar restaurante
          </a>
          <Signature />
        </div>
      </div>
    </main>
  );
}
