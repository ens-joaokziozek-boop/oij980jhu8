import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getRestaurantBySlug } from "@/lib/db/repositories/restaurants";
import { updateOrderStatus } from "@/lib/db/repositories/orders";
import { validateSession } from "@/lib/db/repositories/auth";

export async function PATCH(request: Request) {
  const { searchParams } = new URL(request.url);
  const slug = searchParams.get("slug") ?? "";
  const restaurant = getRestaurantBySlug(slug);
  if (!restaurant) return NextResponse.json({ error: "Não encontrado." }, { status: 404 });

  const cookieStore = await cookies();
  const session = cookieStore.get(`comanda-waiter-${restaurant.id}`);
  const authed = session?.value ? validateSession(session.value, restaurant.id, "waiter") : false;
  if (!authed) return NextResponse.json({ error: "Não autorizado." }, { status: 401 });

  const { orderId } = await request.json() as { orderId: string };
  updateOrderStatus(orderId, "delivered");
  return NextResponse.json({ ok: true });
}
