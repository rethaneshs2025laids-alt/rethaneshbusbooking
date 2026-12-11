import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { authOptions } from "@/lib/auth";
import { calculateFareBreakdown, computeCouponDiscount } from "@/lib/pricing";
import { createPaymentOrder } from "@/lib/razorpay";
import { generateBookingRef, generatePNR, sanitizeText } from "@/lib/utils";
import { sendBookingConfirmationNotifications } from "@/lib/notifications";
import { MAX_SEATS_PER_BOOKING } from "@/lib/constants";
import {
  FallbackStoredBooking,
  isDatabaseConfigured,
  parseFallbackTrip,
  readFallbackBookings,
  readFallbackLocks,
  saveFallbackBooking,
  validateFallbackCoupon,
  writeFallbackLocksCookie,
} from "@/lib/fallback-store";

const passengerSchema = z.object({
  seatId: z.string().min(1),
  name: z.string().min(2).max(80),
  age: z.number().int().min(1).max(120),
  gender: z.enum(["MALE", "FEMALE", "OTHER"]),
});

const orderSchema = z.object({
  tripId: z.string().min(1),
  sessionId: z.string().min(4),
  boardingPoint: z.string().min(2),
  droppingPoint: z.string().min(2),
  contactName: z.string().min(2).max(80),
  contactPhone: z.string().regex(/^[6-9]\d{9}$/, "Valid 10-digit mobile required"),
  contactEmail: z.string().email(),
  passengers: z.array(passengerSchema).min(1).max(MAX_SEATS_PER_BOOKING),
  couponCode: z.string().optional(),
  includeInsurance: z.boolean().default(false),
  gstNumber: z.string().optional(),
  gstCompanyName: z.string().optional(),
  payAtCounter: z.boolean().default(false),
  bookingChannel: z.enum(["ONLINE", "COUNTER"]).default("ONLINE"),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = orderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid booking details" },
        { status: 400 }
      );
    }

    const data = parsed.data;

    if (!isDatabaseConfigured()) {
      const fbTrip = parseFallbackTrip(data.tripId);
      if (!fbTrip) {
        return NextResponse.json({ error: "Selected trip not found" }, { status: 404 });
      }
      const seatMap = new Map(fbTrip.seats.map((s) => [s.id, s]));
      const seatFares: number[] = [];
      for (const p of data.passengers) {
        const seat = seatMap.get(p.seatId);
        if (!seat) {
          return NextResponse.json({ error: "Invalid seat selected" }, { status: 400 });
        }
        seatFares.push(fbTrip.baseFare + seat.priceDelta);
      }

      const rawBaseFare = seatFares.reduce((s, f) => s + f, 0);
      let discountAmount = 0;
      let appliedCoupon: string | null = null;
      if (data.couponCode?.trim()) {
        const couponRes = validateFallbackCoupon(data.couponCode, rawBaseFare);
        if (couponRes.ok) {
          discountAmount = couponRes.discountAmount;
          appliedCoupon = couponRes.code;
        }
      }

      const breakdown = calculateFareBreakdown({
        seatFares,
        discountAmount,
        includeInsurance: data.includeInsurance,
      });

      const seatIds = data.passengers.map((p) => p.seatId);
      const existingBookings = readFallbackBookings(req).filter(
        (b) =>
          b.tripId === fbTrip.id &&
          ["CONFIRMED", "PENDING", "RESCHEDULE_REQUESTED"].includes(b.status)
      );
      const bookedNumbers = new Map<string, string>();
      for (const b of existingBookings) {
        for (const p of b.passengers) {
          bookedNumbers.set(p.seatId, p.seatNumber);
        }
      }
      const alreadyBooked = seatIds
        .map((id) => bookedNumbers.get(id))
        .filter((n): n is string => Boolean(n));
      if (alreadyBooked.length > 0) {
        return NextResponse.json(
          { error: `Seat(s) ${alreadyBooked.join(", ")} are no longer available.` },
          { status: 409 }
        );
      }

      const locks = readFallbackLocks(req);
      const otherLocks = locks.filter(
        (l) =>
          l.tripId === fbTrip.id &&
          seatIds.includes(l.seatId) &&
          l.sessionId !== data.sessionId
      );
      if (otherLocks.length > 0) {
        return NextResponse.json(
          {
            error: `Seat(s) ${otherLocks
              .map((l) => seatMap.get(l.seatId)?.seatNumber || l.seatId)
              .join(", ")} are locked by another user.`,
          },
          { status: 409 }
        );
      }

      const bookingRef = generateBookingRef();
      const pnr = generatePNR();
      const isCounterConfirmed = data.payAtCounter || data.bookingChannel === "COUNTER";
      const nowIso = new Date().toISOString();

      const stored: FallbackStoredBooking = {
        id: `fb-${bookingRef}`,
        bookingRef,
        pnr,
        tripId: fbTrip.id,
        contactName: sanitizeText(data.contactName),
        contactPhone: data.contactPhone,
        contactEmail: data.contactEmail.toLowerCase(),
        boardingPoint: sanitizeText(data.boardingPoint),
        droppingPoint: sanitizeText(data.droppingPoint),
        baseFare: breakdown.baseFare,
        gstAmount: breakdown.gstAmount,
        convenienceFee: breakdown.convenienceFee,
        insuranceFee: breakdown.insuranceFee,
        discountAmount: breakdown.discountAmount,
        totalAmount: breakdown.totalAmount,
        couponCode: appliedCoupon,
        gstNumber: data.gstNumber?.trim().toUpperCase() || null,
        gstCompanyName: data.gstCompanyName ? sanitizeText(data.gstCompanyName) : null,
        bookingChannel: data.bookingChannel,
        status: isCounterConfirmed ? "CONFIRMED" : "PENDING",
        rescheduleNote: null,
        cancelledAt: null,
        cancellationReason: null,
        createdAt: nowIso,
        passengers: data.passengers.map((p, idx) => {
          const seat = seatMap.get(p.seatId)!;
          return {
            id: `fb-pax-${bookingRef}-${idx}`,
            seatId: seat.id,
            seatNumber: seat.seatNumber,
            name: sanitizeText(p.name),
            age: p.age,
            gender: p.gender,
            fare: fbTrip.baseFare + seat.priceDelta,
          };
        }),
        payment: null,
        invoice: null,
        refund: null,
      };

      const remainingLocks = locks.filter(
        (l) => !(l.tripId === fbTrip.id && l.sessionId === data.sessionId)
      );

      if (isCounterConfirmed) {
        stored.payment = {
          id: `fb-pay-${bookingRef}`,
          provider: "COUNTER",
          razorpayOrderId: null,
          razorpayPaymentId: null,
          razorpaySignature: null,
          method: data.bookingChannel === "COUNTER" ? "CASH" : "PAY_AT_COUNTER",
          amount: breakdown.totalAmount,
          status: data.bookingChannel === "COUNTER" ? "PAID" : "PENDING",
          paidAt: data.bookingChannel === "COUNTER" ? nowIso : null,
        };
        stored.invoice = {
          id: `fb-inv-${bookingRef}`,
          invoiceNumber: `INV-${bookingRef}`,
          issuedAt: nowIso,
          taxableAmount: Math.max(0, breakdown.baseFare - breakdown.discountAmount),
          cgstAmount: breakdown.cgstAmount,
          sgstAmount: breakdown.sgstAmount,
          totalAmount: breakdown.totalAmount,
          customerGstin: data.gstNumber?.trim().toUpperCase() || null,
          companyGstin: "33AABCR4829L1Z5",
        };
        const res = NextResponse.json({
          ok: true,
          confirmed: true,
          bookingRef,
          pnr,
          breakdown,
        });
        saveFallbackBooking(req, res, stored);
        writeFallbackLocksCookie(res, remainingLocks);
        return res;
      }

      const order = await createPaymentOrder({
        amountInr: breakdown.totalAmount,
        receipt: bookingRef,
        notes: {
          bookingRef,
          route: `${fbTrip.route.origin}-${fbTrip.route.destination}`,
        },
      });
      stored.payment = {
        id: `fb-pay-${bookingRef}`,
        provider: order.mode,
        razorpayOrderId: order.orderId,
        razorpayPaymentId: null,
        razorpaySignature: null,
        method: "UPI",
        amount: breakdown.totalAmount,
        status: "PENDING",
        paidAt: null,
      };
      const res = NextResponse.json({
        ok: true,
        confirmed: false,
        bookingRef,
        pnr,
        order,
        breakdown,
      });
      saveFallbackBooking(req, res, stored);
      writeFallbackLocksCookie(res, remainingLocks);
      return res;
    }

    const session = await getServerSession(authOptions);
    const sessionUser = session?.user as { id?: string; role?: string } | undefined;

    const trip = await prisma.trip.findUnique({
      where: { id: data.tripId },
      include: { bus: { include: { seats: true } }, route: true },
    });
    if (!trip) {
      return NextResponse.json({ error: "Selected trip not found" }, { status: 404 });
    }

    const seatMap = new Map(trip.bus.seats.map((s) => [s.id, s]));
    const seatFares: number[] = [];
    for (const p of data.passengers) {
      const seat = seatMap.get(p.seatId);
      if (!seat) {
        return NextResponse.json({ error: "Invalid seat selected" }, { status: 400 });
      }
      seatFares.push(trip.baseFare + seat.priceDelta);
    }

    const rawBaseFare = seatFares.reduce((s, f) => s + f, 0);
    let discountAmount = 0;
    let appliedCoupon: string | null = null;

    if (data.couponCode?.trim()) {
      const code = data.couponCode.trim().toUpperCase();
      const coupon = await prisma.coupon.findUnique({ where: { code } });
      if (
        coupon &&
        coupon.active &&
        (!coupon.expiresAt || coupon.expiresAt > new Date()) &&
        coupon.usageCount < coupon.usageLimit
      ) {
        const res = computeCouponDiscount(
          rawBaseFare,
          coupon.discountType,
          coupon.discountValue,
          coupon.maxDiscount,
          coupon.minOrderAmount
        );
        if (res.valid) {
          discountAmount = res.discount;
          appliedCoupon = coupon.code;
        }
      }
    }

    const breakdown = calculateFareBreakdown({
      seatFares,
      discountAmount,
      includeInsurance: data.includeInsurance,
    });

    const bookingRef = generateBookingRef();
    const pnr = generatePNR();
    const isCounterConfirmed = data.payAtCounter || data.bookingChannel === "COUNTER";

    // Resolve or attach User account by email/phone if not logged in
    let userId = sessionUser?.role === "CUSTOMER" ? sessionUser.id : undefined;
    if (!userId) {
      const existingUser = await prisma.user.findFirst({
        where: {
          OR: [
            { email: data.contactEmail.toLowerCase() },
            { phone: data.contactPhone },
          ],
        },
      });
      if (existingUser) {
        userId = existingUser.id;
      }
    }

    const createdBooking = await prisma.$transaction(async (tx) => {
      const seatIds = data.passengers.map((p) => p.seatId);
      const now = new Date();

      // Purge expired locks
      await tx.seatLock.deleteMany({
        where: { tripId: trip.id, expiresAt: { lte: now } },
      });

      // Verify seats are not already booked
      const alreadyBooked = await tx.passenger.findMany({
        where: {
          seatId: { in: seatIds },
          booking: {
            tripId: trip.id,
            status: { in: ["CONFIRMED", "PENDING", "RESCHEDULE_REQUESTED"] },
          },
        },
        select: { seatNumber: true },
      });
      if (alreadyBooked.length > 0) {
        throw new Error(
          `Seat(s) ${alreadyBooked.map((s) => s.seatNumber).join(", ")} are no longer available.`
        );
      }

      // Verify no active lock by another session
      const otherLocks = await tx.seatLock.findMany({
        where: {
          tripId: trip.id,
          seatId: { in: seatIds },
          sessionId: { not: data.sessionId },
          expiresAt: { gt: now },
        },
        include: { seat: { select: { seatNumber: true } } },
      });
      if (otherLocks.length > 0) {
        throw new Error(
          `Seat(s) ${otherLocks.map((l) => l.seat.seatNumber).join(", ")} are locked by another user.`
        );
      }

      // Remove this session's locks since we're converting them into a booking
      await tx.seatLock.deleteMany({
        where: { tripId: trip.id, sessionId: data.sessionId },
      });

      const booking = await tx.booking.create({
        data: {
          bookingRef,
          pnr,
          userId: userId || null,
          tripId: trip.id,
          contactName: sanitizeText(data.contactName),
          contactPhone: data.contactPhone,
          contactEmail: data.contactEmail.toLowerCase(),
          boardingPoint: sanitizeText(data.boardingPoint),
          droppingPoint: sanitizeText(data.droppingPoint),
          baseFare: breakdown.baseFare,
          gstAmount: breakdown.gstAmount,
          convenienceFee: breakdown.convenienceFee,
          insuranceFee: breakdown.insuranceFee,
          discountAmount: breakdown.discountAmount,
          totalAmount: breakdown.totalAmount,
          couponCode: appliedCoupon,
          gstNumber: data.gstNumber?.trim().toUpperCase() || null,
          gstCompanyName: data.gstCompanyName ? sanitizeText(data.gstCompanyName) : null,
          bookingChannel: data.bookingChannel,
          status: isCounterConfirmed ? "CONFIRMED" : "PENDING",
          passengers: {
            create: data.passengers.map((p) => {
              const seat = seatMap.get(p.seatId)!;
              return {
                seatId: seat.id,
                seatNumber: seat.seatNumber,
                name: sanitizeText(p.name),
                age: p.age,
                gender: p.gender,
                fare: trip.baseFare + seat.priceDelta,
              };
            }),
          },
        },
        include: { passengers: true },
      });

      if (appliedCoupon) {
        await tx.coupon.update({
          where: { code: appliedCoupon },
          data: { usageCount: { increment: 1 } },
        });
      }

      if (isCounterConfirmed) {
        await tx.payment.create({
          data: {
            bookingId: booking.id,
            provider: "COUNTER",
            method: data.bookingChannel === "COUNTER" ? "CASH" : "PAY_AT_COUNTER",
            amount: breakdown.totalAmount,
            status: data.bookingChannel === "COUNTER" ? "PAID" : "PENDING",
            paidAt: data.bookingChannel === "COUNTER" ? new Date() : null,
          },
        });
        await tx.invoice.create({
          data: {
            invoiceNumber: `INV-${bookingRef}`,
            bookingId: booking.id,
            taxableAmount: Math.max(0, breakdown.baseFare - breakdown.discountAmount),
            cgstAmount: breakdown.cgstAmount,
            sgstAmount: breakdown.sgstAmount,
            totalAmount: breakdown.totalAmount,
            customerGstin: data.gstNumber?.trim().toUpperCase() || null,
          },
        });
      }

      return booking;
    });

    if (isCounterConfirmed) {
      await sendBookingConfirmationNotifications({
        bookingRef: createdBooking.bookingRef,
        pnr: createdBooking.pnr,
        contactName: createdBooking.contactName,
        contactEmail: createdBooking.contactEmail,
        contactPhone: createdBooking.contactPhone,
        origin: trip.route.origin,
        destination: trip.route.destination,
        travelDate: trip.travelDate,
        departureTime: trip.departureTime,
        seats: createdBooking.passengers.map((p) => p.seatNumber),
        totalAmount: createdBooking.totalAmount,
        boardingPoint: createdBooking.boardingPoint,
      });

      return NextResponse.json({
        ok: true,
        confirmed: true,
        bookingRef: createdBooking.bookingRef,
        pnr: createdBooking.pnr,
        breakdown,
      });
    }

    const order = await createPaymentOrder({
      amountInr: breakdown.totalAmount,
      receipt: createdBooking.bookingRef,
      notes: {
        bookingRef: createdBooking.bookingRef,
        route: `${trip.route.origin}-${trip.route.destination}`,
      },
    });

    await prisma.payment.create({
      data: {
        bookingId: createdBooking.id,
        provider: order.mode,
        razorpayOrderId: order.orderId,
        amount: breakdown.totalAmount,
        status: "PENDING",
      },
    });

    return NextResponse.json({
      ok: true,
      confirmed: false,
      bookingRef: createdBooking.bookingRef,
      pnr: createdBooking.pnr,
      order,
      breakdown,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to initiate booking";
    console.error("Create order error:", err);
    return NextResponse.json(
      { error: message },
      { status: message.includes("no longer available") || message.includes("locked") ? 409 : 500 }
    );
  }
}
