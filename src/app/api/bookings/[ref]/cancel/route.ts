import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { computeRefundAmount } from "@/lib/pricing";
import { processRazorpayRefund } from "@/lib/razorpay";
import { sanitizeText } from "@/lib/utils";
import {
  findFallbackBooking,
  hydrateFallbackBooking,
  isDatabaseConfigured,
  saveFallbackBooking,
} from "@/lib/fallback-store";

const cancelSchema = z.object({
  reason: z.string().min(3).max(200).default("Cancelled by passenger"),
});

export async function POST(
  req: NextRequest,
  { params }: { params: { ref: string } }
) {
  try {
    const body = await req.json().catch(() => ({}));
    const parsed = cancelSchema.safeParse(body);
    const reason = parsed.success ? sanitizeText(parsed.data.reason) : "Cancelled by passenger";

    if (!isDatabaseConfigured()) {
      const fb = findFallbackBooking(req, params.ref);
      if (!fb) {
        return NextResponse.json({ error: "Booking not found" }, { status: 404 });
      }
      if (fb.status === "CANCELLED") {
        return NextResponse.json({ error: "Booking is already cancelled" }, { status: 400 });
      }
      const hydrated = hydrateFallbackBooking(fb);
      const { refundAmount, policyTier } = computeRefundAmount(
        fb.totalAmount,
        hydrated.trip.travelDate,
        hydrated.trip.departureTime
      );
      let razorpayRefundId: string | null = null;
      if (refundAmount > 0 && fb.payment?.status === "PAID" && fb.payment.razorpayPaymentId) {
        const rfnd = await processRazorpayRefund(fb.payment.razorpayPaymentId, refundAmount);
        razorpayRefundId = rfnd.refundId;
      }
      const nowIso = new Date().toISOString();
      fb.status = "CANCELLED";
      fb.cancelledAt = nowIso;
      fb.cancellationReason = reason;
      if (fb.payment && refundAmount > 0 && fb.payment.status === "PAID") {
        fb.payment.status = "REFUNDED";
      }
      fb.refund = {
        id: `fb-rfnd-${fb.bookingRef}`,
        razorpayRefundId,
        amount: refundAmount,
        reason,
        policyTier,
        status: refundAmount > 0 ? "PROCESSED" : "NO_REFUND_APPLICABLE",
        processedAt: nowIso,
      };
      const res = NextResponse.json({
        ok: true,
        refundAmount,
        policyTier,
        razorpayRefundId,
        booking: hydrateFallbackBooking(fb),
      });
      saveFallbackBooking(req, res, fb);
      return res;
    }

    const booking = await prisma.booking.findUnique({
      where: { bookingRef: params.ref },
      include: { trip: true, payment: true, refund: true },
    });

    if (!booking) {
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }
    if (booking.status === "CANCELLED") {
      return NextResponse.json({ error: "Booking is already cancelled" }, { status: 400 });
    }

    const { refundAmount, policyTier } = computeRefundAmount(
      booking.totalAmount,
      booking.trip.travelDate,
      booking.trip.departureTime
    );

    let razorpayRefundId: string | null = null;
    if (
      refundAmount > 0 &&
      booking.payment?.status === "PAID" &&
      booking.payment.razorpayPaymentId
    ) {
      const rfnd = await processRazorpayRefund(booking.payment.razorpayPaymentId, refundAmount);
      razorpayRefundId = rfnd.refundId;
    }

    const result = await prisma.$transaction(async (tx) => {
      const updatedBooking = await tx.booking.update({
        where: { id: booking.id },
        data: {
          status: "CANCELLED",
          cancelledAt: new Date(),
          cancellationReason: reason,
        },
      });

      if (booking.payment && refundAmount > 0 && booking.payment.status === "PAID") {
        await tx.payment.update({
          where: { id: booking.payment.id },
          data: { status: "REFUNDED" },
        });
      }

      const refund = await tx.refund.create({
        data: {
          bookingId: booking.id,
          razorpayRefundId,
          amount: refundAmount,
          reason,
          policyTier,
          status: refundAmount > 0 ? "PROCESSED" : "NO_REFUND_APPLICABLE",
        },
      });

      return { updatedBooking, refund };
    });

    return NextResponse.json({
      ok: true,
      refundAmount,
      policyTier,
      razorpayRefundId,
      booking: result.updatedBooking,
    });
  } catch (err) {
    console.error("Cancel booking error:", err);
    return NextResponse.json({ error: "Failed to cancel booking" }, { status: 500 });
  }
}
