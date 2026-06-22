import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getRestaurantBySlug } from "@/lib/db/repositories/restaurants";
import { listKitchenOrders, updateOrderStatus } from "@/lib/db/repositories/orders";
import { validateSession } from "@/lib/db/repositories/auth";
import type { OrderStatus } from "@/types";

async function checkAuth(restaurantId: string): Promise<boolean> {
  const cookieStore = await cookies();
  const session = cookieStore.get(`comanda-kitchen-${restaurantId}`);
  if (!session?.value) return false;
  return validateSession(session.value, restaurantId, "kitchen");
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const slug = searchParams.get("slug") ?? "";
  const restaurant = getRestaurantBySlug(slug);
  if (!restaurant) return NextResponse.json({ error: "Não encontrado." }, { status: 404 });

  if (!(await checkAuth(restaurant.id))) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const orders = listKitchenOrders(restaurant.id);
  return NextResponse.json({ orders });
}

export async function PATCH(request: Request) {
  const { searchParams } = new URL(request.url);
  const slug = searchParams.get("slug") ?? "";
  const restaurant = getRestaurantBySlug(slug);
  if (!restaurant) return NextResponse.json({ error: "Não encontrado." }, { status: 404 });

  if (!(await checkAuth(restaurant.id))) {
    return NextResponse.json({ error: "Não autorizado." }, { status: 401 });
  }

  const { orderId, status } = await request.json() as { orderId: string; status: OrderStatus };
  const validStatuses: OrderStatus[] = ["received", "preparing", "ready", "delivered", "cancelled"];
  if (!validStatuses.includes(status)) {
    return NextResponse.json({ error: "Status inválido." }, { status: 422 });
  }

  updateOrderStatus(orderId, status);
  return NextResponse.json({ ok: true });
}
