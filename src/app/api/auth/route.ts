import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { z } from "zod";
import { getRestaurantBySlug } from "@/lib/db/repositories/restaurants";
import { verifyPin, createSession, deleteSession } from "@/lib/db/repositories/auth";
import type { SessionType } from "@/lib/db/repositories/auth";

const loginSchema = z.object({
  slug: z.string().min(1),
  pin: z.string().min(1).max(20),
  type: z.enum(["kitchen", "financial", "waiter", "admin"]),
});

function cookieName(restaurantId: string, type: SessionType) {
  return `comanda-${type}-${restaurantId}`;
}

export async function POST(request: Request) {
  try {
    const body = loginSchema.parse(await request.json());
    const restaurant = getRestaurantBySlug(body.slug);
    if (!restaurant) {
      return NextResponse.json({ error: "Restaurante não encontrado." }, { status: 404 });
    }

    const ok = verifyPin(restaurant.id, body.pin, body.type);
    if (!ok) {
      return NextResponse.json({ error: "PIN incorreto." }, { status: 401 });
    }

    const sessionId = createSession(restaurant.id, body.type);
    const cookieStore = await cookies();
    cookieStore.set(cookieName(restaurant.id, body.type), sessionId, {
      httpOnly: true,
      sameSite: "lax",
      maxAge: 60 * 60 * 8, // 8 horas
      path: "/",
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Erro ao autenticar." }, { status: 400 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const slug = searchParams.get("slug") ?? "";
    const type = (searchParams.get("type") ?? "kitchen") as SessionType;
    const restaurant = getRestaurantBySlug(slug);
    if (!restaurant) return NextResponse.json({ ok: true });

    const cookieStore = await cookies();
    const session = cookieStore.get(cookieName(restaurant.id, type));
    if (session?.value) deleteSession(session.value);

    cookieStore.delete(cookieName(restaurant.id, type));
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: true });
  }
}
