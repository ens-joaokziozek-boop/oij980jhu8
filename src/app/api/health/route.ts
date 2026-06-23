import { NextResponse } from "next/server";
import { existsSync } from "node:fs";

export async function GET() {
  try {
    // Import dinâmico para não bloquear se o banco tiver problema
    const { getDb, DB_PATH } = await import("@/lib/db/client");
    const db = getDb();
    const row = db.prepare("SELECT COUNT(*) AS n FROM restaurants").get() as { n: number };

    return NextResponse.json({
      status: "ok",
      db: {
        path: DB_PATH,
        exists: existsSync(DB_PATH),
        restaurants: row.n,
      },
      env: {
        NODE_ENV: process.env.NODE_ENV,
        DATABASE_FILE: process.env.DATABASE_FILE ?? null,
        cwd: process.cwd(),
      },
    });
  } catch (error) {
    return NextResponse.json(
      {
        status: "error",
        message: error instanceof Error ? error.message : String(error),
        env: {
          NODE_ENV: process.env.NODE_ENV,
          DATABASE_FILE: process.env.DATABASE_FILE ?? null,
          cwd: process.cwd(),
        },
      },
      { status: 500 }
    );
  }
}
