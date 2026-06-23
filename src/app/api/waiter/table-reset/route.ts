import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getRestaurantBySlug } from "@/lib/db/repositories/restaurants";
import { closeBillRequest, listPendingBillRequests } from "@/lib/db/repositories/billRequests";
import { validateSession } from "@/lib/db/repositories/auth";

/**
 * Fecha a conta de uma mesa e registra a hora de liberação.
 * Chamado pelo app do Garçom ao confirmar pagamento.
 *
 * A sessão de cliente no browser (nome+CPF) é gerenciada pelo frontend
 * via clearTableSession() — este endpoint cuida do lado do servidor
 * (fecha o bill_request e permite que o waiter dashboard pare de exibir a mesa).
 */
export async function PATCH(request: Request) {
  const { searchParams } = new URL(request.url);
  const slug = searchParams.get("slug") ?? "";
  const restaurant = getRestaurantBySlug(slug);
  if (!restaurant) return NextResponse.json({ error: "Não encontrado." }, { status: 404 });

  const cookieStore = await cookies();
  const session = cookieStore.get(`comanda-waiter-${restaurant.id}`);
  const authed = session?.value ? validateSession(session.value, restaurant.id, "waiter") : false;
  if (!authed) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });

  const { tableId } = await request.json() as { tableId: string };
  if (!tableId) return NextResponse.json({ error: "tableId é obrigatório." }, { status: 422 });

  // Fecha todas as contas pendentes desta mesa
  const pending = listPendingBillRequests(restaurant.id);
  for (const bill of pending.filter(b => b.tableId === tableId)) {
    closeBillRequest(bill.id);
  }

  return NextResponse.json({ ok: true, message: "Mesa liberada." });
}
