import { NextResponse } from "next/server";
import { z } from "zod";
import { createRestaurant } from "@/lib/db/repositories/admin";
import { handleApiError } from "@/lib/api-handler";

const createRestaurantSchema = z.object({
  masterPin: z.string().min(1),
  name: z.string().min(2).max(80),
  slug: z
    .string()
    .min(2)
    .max(60)
    .regex(/^[a-z0-9-]+$/, "Slug deve conter apenas letras minúsculas, números e hífens."),
  tagline: z.string().max(120).default(""),
  primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#E05C2A"),
  accentColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#1A4D3A"),
  logoIcon: z.enum(["flame", "leaf", "coffee", "fish", "wheat"]).nullable().default(null),
  serviceFeePct: z.number().min(0).max(30).default(10),
  kitchenPin: z.string().min(4).max(20).default("1234"),
  financialPin: z.string().min(4).max(20).default("1234"),
  adminPin: z.string().min(4).max(20).default("1234"),
});

export async function POST(request: Request) {
  try {
    const body = createRestaurantSchema.parse(await request.json());

    // Master PIN — define no painel do Railway/env. Padrão de dev: "comanda2025"
    const masterPin = process.env.HUB_MASTER_PIN ?? "comanda2025";
    if (body.masterPin !== masterPin) {
      return NextResponse.json({ error: "PIN master incorreto." }, { status: 401 });
    }

    const restaurantId = createRestaurant({
      name: body.name,
      slug: body.slug,
      tagline: body.tagline,
      primaryColor: body.primaryColor,
      accentColor: body.accentColor,
      logoIcon: body.logoIcon,
      serviceFeePct: body.serviceFeePct,
      kitchenPin: body.kitchenPin,
      financialPin: body.financialPin,
      adminPin: body.adminPin,
    });

    return NextResponse.json({ restaurantId, slug: body.slug }, { status: 201 });
  } catch (error) {
    return handleApiError(error);
  }
}
