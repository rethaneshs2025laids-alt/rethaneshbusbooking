import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { computeCouponDiscount } from "@/lib/pricing";
import { ensureCatalogSeeded } from "@/lib/bootstrap";
import { isDatabaseConfigured, validateFallbackCoupon } from "@/lib/fallback-store";

const schema = z.object({
  code: z.string().min(2).max(32),
  baseFare: z.number().positive(),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid coupon request" }, { status: 400 });
    }

    if (!isDatabaseConfigured()) {
      const res = validateFallbackCoupon(parsed.data.code, parsed.data.baseFare);
      if ("error" in res) {
        return NextResponse.json({ error: res.error }, { status: res.status });
      }
      return NextResponse.json(res);
    }

    await ensureCatalogSeeded();

    const code = parsed.data.code.trim().toUpperCase();
    const coupon = await prisma.coupon.findUnique({ where: { code } });

    if (!coupon || !coupon.active) {
      return NextResponse.json({ error: "Invalid or inactive coupon code" }, { status: 404 });
    }
    if (coupon.expiresAt && coupon.expiresAt < new Date()) {
      return NextResponse.json({ error: "This coupon has expired" }, { status: 400 });
    }
    if (coupon.usageCount >= coupon.usageLimit) {
      return NextResponse.json({ error: "Coupon usage limit reached" }, { status: 400 });
    }

    const result = computeCouponDiscount(
      parsed.data.baseFare,
      coupon.discountType,
      coupon.discountValue,
      coupon.maxDiscount,
      coupon.minOrderAmount
    );

    if (!result.valid) {
      return NextResponse.json({ error: result.message }, { status: 400 });
    }

    return NextResponse.json({
      ok: true,
      code: coupon.code,
      description: coupon.description,
      discountAmount: result.discount,
    });
  } catch (err) {
    console.error("Coupon validation error:", err);
    return NextResponse.json({ error: "Failed to validate coupon" }, { status: 500 });
  }
}
