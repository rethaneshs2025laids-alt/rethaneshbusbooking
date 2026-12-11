import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { authOptions } from "@/lib/auth";
import { sanitizeText } from "@/lib/utils";
import { checkRateLimit } from "@/lib/rate-limit";
import { isDatabaseConfigured } from "@/lib/fallback-store";

const enquirySchema = z.object({
  name: z.string().min(2).max(80),
  phone: z.string().min(8).max(20),
  email: z.string().email().optional().or(z.literal("")),
  serviceType: z.enum(["GENERAL", "CHARTER", "WEDDING", "CORPORATE", "SUPPORT"]).default("GENERAL"),
  travelDate: z.string().optional(),
  routeInfo: z.string().max(150).optional(),
  passengers: z.number().int().positive().optional(),
  message: z.string().min(5).max(1000),
});

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for") || "local";
    const rl = checkRateLimit(`enquiry:${ip}`, 10, 60_000);
    if (!rl.allowed) {
      return NextResponse.json({ error: "Too many submissions. Please wait." }, { status: 429 });
    }

    const body = await req.json();
    const parsed = enquirySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid enquiry form data" },
        { status: 400 }
      );
    }

    if (!isDatabaseConfigured()) {
      return NextResponse.json({
        ok: true,
        enquiry: {
          id: `enq-${Date.now()}`,
          name: sanitizeText(parsed.data.name),
          phone: sanitizeText(parsed.data.phone),
          email: parsed.data.email ? parsed.data.email.toLowerCase() : null,
          serviceType: parsed.data.serviceType,
          travelDate: parsed.data.travelDate || null,
          routeInfo: parsed.data.routeInfo ? sanitizeText(parsed.data.routeInfo) : null,
          passengers: parsed.data.passengers ?? null,
          message: sanitizeText(parsed.data.message),
          status: "NEW",
          createdAt: new Date().toISOString(),
        },
      });
    }

    const session = await getServerSession(authOptions);
    const user = session?.user as { id?: string; role?: string } | undefined;

    const enquiry = await prisma.enquiry.create({
      data: {
        userId: user?.role === "CUSTOMER" ? user.id : null,
        name: sanitizeText(parsed.data.name),
        phone: sanitizeText(parsed.data.phone),
        email: parsed.data.email ? parsed.data.email.toLowerCase() : null,
        serviceType: parsed.data.serviceType,
        travelDate: parsed.data.travelDate || null,
        routeInfo: parsed.data.routeInfo ? sanitizeText(parsed.data.routeInfo) : null,
        passengers: parsed.data.passengers ?? null,
        message: sanitizeText(parsed.data.message),
      },
    });

    return NextResponse.json({ ok: true, enquiry });
  } catch (err) {
    console.error("Create enquiry error:", err);
    return NextResponse.json({ error: "Failed to submit enquiry" }, { status: 500 });
  }
}
