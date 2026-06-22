import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getRestaurantBySlug } from "@/lib/db/repositories/restaurants";
import { listKitchenOrders } from "@/lib/db/repositories/orders";
import { listPendingWaiterCalls } from "@/lib/db/repositories/waiterCalls";
import { listPendingBillRequests } from "@/lib/db/repositories/billRequests";
import { validateSession } from "@/lib/db/repositories/auth";

async function checkAuth(restaurantId: string): Promise<boolean> {
  const cookieStore = await cookies();
  const session = cookieStore.get(`comanda-waiter-${restaurantId}`);
  if (!session?.value) return false;
  return validateSession(session.value, restaurantId, "waiter");
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const slug = searchParams.get("slug") ?? "";
  const restaurant = getRestaurantBySlug(slug);
  if (!restaurant) return NextResponse.json({ error: "Não encontrado." }, { status: 404 });

  if (!(await checkAuth(restaurant.id))) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const allOrders = listKitchenOrders(restaurant.id);
  const readyOrders = allOrders.filter((o) => o.status === "ready");
  const waiterCalls = listPendingWaiterCalls(restaurant.id);
  const billRequests = listPendingBillRequests(restaurant.id);

  return NextResponse.json({ readyOrders, waiterCalls, billRequests });
}
