import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getRestaurantBySlug } from "@/lib/db/repositories/restaurants";
import { getFinancialSummary, listOrdersForFinancial } from "@/lib/db/repositories/financial";
import { validateSession } from "@/lib/db/repositories/auth";

async function checkAuth(restaurantId: string): Promise<boolean> {
  const cookieStore = await cookies();
  const session = cookieStore.get(`comanda-financial-${restaurantId}`);
  if (!session?.value) return false;
  return validateSession(session.value, restaurantId, "financial");
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const slug = searchParams.get("slug") ?? "";
  const mode = searchParams.get("mode") ?? "summary";
  const dateFrom = searchParams.get("from") ?? new Date().toISOString().slice(0, 10);
  const dateTo = searchParams.get("to") ?? dateFrom;

  const restaurant = getRestaurantBySlug(slug);
  if (!restaurant) return NextResponse.json({ error: "Não encontrado." }, { status: 404 });

  if (!(await checkAuth(restaurant.id))) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  if (mode === "orders") {
    const orders = listOrdersForFinancial(restaurant.id, dateFrom, dateTo);
    return NextResponse.json({ orders });
  }

  const summary = getFinancialSummary(restaurant.id, dateFrom, dateTo);
  return NextResponse.json({ summary });
}
