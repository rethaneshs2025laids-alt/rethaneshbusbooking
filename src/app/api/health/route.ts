import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isDatabaseConfigured } from "@/lib/fallback-store";

export const dynamic = "force-dynamic";

export async function GET() {
  const rawUrl =
    process.env.DATABASE_URL ||
    process.env.POSTGRES_PRISMA_URL ||
    process.env.POSTGRES_URL ||
    "";

  const protocol = rawUrl.includes("://") ? rawUrl.split("://")[0] : rawUrl ? "unknown" : "missing";

  if (!isDatabaseConfigured()) {
    return NextResponse.json({
      ok: true,
      mode: "fallback",
      hasDatabaseUrl: false,
      protocol,
      counts: { buses: 4, routes: 12, trips: 25 },
    });
  }

  try {
    const [buses, routes, trips] = await Promise.all([
      prisma.bus.count(),
      prisma.route.count(),
      prisma.trip.count(),
    ]);
    return NextResponse.json({
      ok: true,
      hasDatabaseUrl: true,
      protocol,
      counts: { buses, routes, trips },
    });
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : "Database error";
    const safeMsg = rawMsg.replace(/postgres(?:ql)?:\/\/[^\s"']+/gi, "<redacted-url>");
    return NextResponse.json(
      {
        ok: false,
        hasDatabaseUrl: true,
        protocol,
        error: safeMsg,
      },
      { status: 500 }
    );
  }
}
