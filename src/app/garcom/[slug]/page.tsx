import type { Metadata } from "next";
import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { getRestaurantBySlug } from "@/lib/db/repositories/restaurants";
import { validateSession } from "@/lib/db/repositories/auth";
import { PinLogin } from "@/components/kitchen/PinLogin";
import { WaiterApp } from "@/components/waiter/WaiterApp";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const restaurant = getRestaurantBySlug(slug);
  return { title: restaurant ? `Garçom — ${restaurant.name}` : "Garçom — Comanda" };
}

export default async function WaiterPage({ params }: PageProps) {
  const { slug } = await params;
  const restaurant = getRestaurantBySlug(slug);
  if (!restaurant) notFound();

  const cookieStore = await cookies();
  const session = cookieStore.get(`comanda-waiter-${restaurant.id}`);
  const authenticated = session?.value ? validateSession(session.value, restaurant.id, "waiter") : false;

  if (!authenticated) {
    return <PinLogin slug={slug} type="waiter" restaurantName={restaurant.name} />;
  }

  return <WaiterApp slug={slug} restaurantName={restaurant.name} logoIcon={restaurant.logoIcon} />;
}
