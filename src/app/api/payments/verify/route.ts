import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import {
  createTestPaymentSignature,
  isLiveRazorpayConfigured,
  verifyPaymentSignature,
} from "@/lib/razorpay";
import { calculateFareBreakdown } from "@/lib/pricing";
import { sendBookingConfirmationNotifications } from "@/lib/notifications";
import {
  findFallbackBooking,
  isDatabaseConfigured,
  saveFallbackBooking,
} from "@/lib/fallback-store";

const verifySchema = z.object({
  bookingRef: z.string().min(4),
  razorpayOrderId: z.string().min(4),
  razorpayPaymentId: z.string().optional(),
  razorpaySignature: z.string().optional(),
  method: z.enum(["UPI", "CARD", "NETBANKING", "WALLET"]).default("UPI"),
  simulateOutcome: z.enum(["SUCCESS", "FAILED"]).default("SUCCESS"),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = verifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid payment verification payload" }, { status: 400 });
    }

    const data = parsed.data;

    if (!isDatabaseConfigured()) {
      const fbBooking = findFallbackBooking(req, data.bookingRef);
      if (!fbBooking || !fbBooking.payment) {
        return NextResponse.json({ error: "Booking or payment record not found" }, { status: 404 });
      }
      if (fbBooking.status === "CONFIRMED" && fbBooking.payment.status === "PAID") {
        return NextResponse.json({
          ok: true,
          alreadyConfirmed: true,
          bookingRef: fbBooking.bookingRef,
          pnr: fbBooking.pnr,
        });
      }
      if (fbBooking.payment.razorpayOrderId !== data.razorpayOrderId) {
        return NextResponse.json({ error: "Order ID mismatch" }, { status: 400 });
      }

      let paymentId = data.razorpayPaymentId || "";
      let signature = data.razorpaySignature || "";

      if (isLiveRazorpayConfigured() && fbBooking.payment.provider === "RAZORPAY") {
        if (!paymentId || !signature) {
          return NextResponse.json(
            { error: "Missing Razorpay payment ID or signature" },
            { status: 400 }
          );
        }
        const valid = verifyPaymentSignature({
          orderId: data.razorpayOrderId,
          paymentId,
          signature,
        });
        if (!valid) {
          fbBooking.payment.status = "FAILED";
          const res = NextResponse.json(
            { error: "Payment signature verification failed" },
            { status: 400 }
          );
          saveFallbackBooking(req, res, fbBooking);
          return res;
        }
      } else {
        if (data.simulateOutcome === "FAILED") {
          fbBooking.payment.status = "FAILED";
          fbBooking.payment.method = data.method;
          const res = NextResponse.json(
            { error: "Simulated payment failure. Please retry payment." },
            { status: 402 }
          );
          saveFallbackBooking(req, res, fbBooking);
          return res;
        }
        paymentId = paymentId || `pay_test_${crypto.randomBytes(6).toString("hex")}`;
        signature = createTestPaymentSignature(data.razorpayOrderId, paymentId);
      }

      const breakdown = calculateFareBreakdown({
        seatFares: fbBooking.passengers.map((p) => p.fare),
        discountAmount: fbBooking.discountAmount,
        includeInsurance: fbBooking.insuranceFee > 0,
      });
      const nowIso = new Date().toISOString();

      fbBooking.payment = {
        ...fbBooking.payment,
        razorpayPaymentId: paymentId,
        razorpaySignature: signature,
        method: data.method,
        status: "PAID",
        paidAt: nowIso,
      };
      fbBooking.status = "CONFIRMED";
      if (!fbBooking.invoice) {
        fbBooking.invoice = {
          id: `fb-inv-${fbBooking.bookingRef}`,
          invoiceNumber: `INV-${fbBooking.bookingRef}`,
          issuedAt: nowIso,
          taxableAmount: Math.max(0, fbBooking.baseFare - fbBooking.discountAmount),
          cgstAmount: breakdown.cgstAmount,
          sgstAmount: breakdown.sgstAmount,
          totalAmount: fbBooking.totalAmount,
          customerGstin: fbBooking.gstNumber,
          companyGstin: "33AABCR4829L1Z5",
        };
      }

      const res = NextResponse.json({
        ok: true,
        bookingRef: fbBooking.bookingRef,
        pnr: fbBooking.pnr,
        paymentId,
      });
      saveFallbackBooking(req, res, fbBooking);
      return res;
    }

    const booking = await prisma.booking.findUnique({
      where: { bookingRef: data.bookingRef },
      include: {
        payment: true,
        invoice: true,
        passengers: true,
        trip: { include: { route: true } },
      },
    });

    if (!booking || !booking.payment) {
      return NextResponse.json({ error: "Booking or payment record not found" }, { status: 404 });
    }

    // Idempotency: if already confirmed & paid, return success without double processing
    if (booking.status === "CONFIRMED" && booking.payment.status === "PAID") {
      return NextResponse.json({
        ok: true,
        alreadyConfirmed: true,
        bookingRef: booking.bookingRef,
        pnr: booking.pnr,
      });
    }

    if (booking.payment.razorpayOrderId !== data.razorpayOrderId) {
      return NextResponse.json({ error: "Order ID mismatch" }, { status: 400 });
    }

    let paymentId = data.razorpayPaymentId || "";
    let signature = data.razorpaySignature || "";

    if (isLiveRazorpayConfigured() && booking.payment.provider === "RAZORPAY") {
      if (!paymentId || !signature) {
        return NextResponse.json(
          { error: "Missing Razorpay payment ID or signature" },
          { status: 400 }
        );
      }
      const valid = verifyPaymentSignature({
        orderId: data.razorpayOrderId,
        paymentId,
        signature,
      });
      if (!valid) {
        await prisma.payment.update({
          where: { id: booking.payment.id },
          data: { status: "FAILED" },
        });
        return NextResponse.json(
          { error: "Payment signature verification failed" },
          { status: 400 }
        );
      }
    } else {
      // Test simulator mode
      if (data.simulateOutcome === "FAILED") {
        await prisma.payment.update({
          where: { id: booking.payment.id },
          data: { status: "FAILED", method: data.method },
        });
        return NextResponse.json(
          { error: "Simulated payment failure. Please retry payment." },
          { status: 402 }
        );
      }
      paymentId = paymentId || `pay_test_${crypto.randomBytes(6).toString("hex")}`;
      signature = createTestPaymentSignature(data.razorpayOrderId, paymentId);
      const valid = verifyPaymentSignature({
        orderId: data.razorpayOrderId,
        paymentId,
        signature,
      });
      if (!valid) {
        return NextResponse.json({ error: "Verification error" }, { status: 400 });
      }
    }

    const breakdown = calculateFareBreakdown({
      seatFares: booking.passengers.map((p) => p.fare),
      discountAmount: booking.discountAmount,
      includeInsurance: booking.insuranceFee > 0,
    });

    await prisma.$transaction(async (tx) => {
      await tx.payment.update({
        where: { id: booking.payment!.id },
        data: {
          razorpayPaymentId: paymentId,
          razorpaySignature: signature,
          method: data.method,
          status: "PAID",
          paidAt: new Date(),
        },
      });

      await tx.booking.update({
        where: { id: booking.id },
        data: { status: "CONFIRMED" },
      });

      if (!booking.invoice) {
        await tx.invoice.create({
          data: {
            invoiceNumber: `INV-${booking.bookingRef}`,
            bookingId: booking.id,
            taxableAmount: Math.max(0, booking.baseFare - booking.discountAmount),
            cgstAmount: breakdown.cgstAmount,
            sgstAmount: breakdown.sgstAmount,
            totalAmount: booking.totalAmount,
            customerGstin: booking.gstNumber,
          },
        });
      }
    });

    await sendBookingConfirmationNotifications({
      bookingRef: booking.bookingRef,
      pnr: booking.pnr,
      contactName: booking.contactName,
      contactEmail: booking.contactEmail,
      contactPhone: booking.contactPhone,
      origin: booking.trip.route.origin,
      destination: booking.trip.route.destination,
      travelDate: booking.trip.travelDate,
      departureTime: booking.trip.departureTime,
      seats: booking.passengers.map((p) => p.seatNumber),
      totalAmount: booking.totalAmount,
      boardingPoint: booking.boardingPoint,
    });

    return NextResponse.json({
      ok: true,
      bookingRef: booking.bookingRef,
      pnr: booking.pnr,
      paymentId,
    });
  } catch (err) {
    console.error("Verify payment error:", err);
    return NextResponse.json({ error: "Payment verification failed" }, { status: 500 });
  }
}
