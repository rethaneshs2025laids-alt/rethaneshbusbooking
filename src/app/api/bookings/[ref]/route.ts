import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { sanitizeText } from "@/lib/utils";
import {
  findFallbackBooking,
  hydrateFallbackBooking,
  isDatabaseConfigured,
  saveFallbackBooking,
} from "@/lib/fallback-store";

export async function GET(
  req: NextRequest,
  { params }: { params: { ref: string } }
) {
  try {
    if (!isDatabaseConfigured()) {
      const fb = findFallbackBooking(req, params.ref);
      if (!fb) {
        return NextResponse.json({ error: "Booking not found" }, { status: 404 });
      }
      return NextResponse.json({ booking: hydrateFallbackBooking(fb) });
    }
    const booking = await prisma.booking.findUnique({
      where: { bookingRef: params.ref },
      include: {
        trip: { include: { bus: true, route: true } },
        passengers: true,
        payment: true,
        invoice: true,
        refund: true,
      },
    });

    if (!booking) {
      return NextResponse.json({ error: "Booking not found" }, { status: 404 });
    }

    return NextResponse.json({ booking });
  } catch (err) {
    console.error("Get booking error:", err);
    return NextResponse.json({ error: "Failed to load booking" }, { status: 500 });
  }
}

const rescheduleSchema = z.object({
  preferredDate: z.string().min(8),
  note: z.string().max(300).optional(),
});

export async function PATCH(
  req: NextRequest,
  { params }: { params: { ref: string } }
) {
  try {
    const body = await req.json();
    const parsed = rescheduleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid reschedule details" }, { status: 400 });
    }

    if (!isDatabaseConfigured()) {
      const fb = findFallbackBooking(req, params.ref);
      if (!fb || fb.status === "CANCELLED") {
        return NextResponse.json(
          { error: "Cannot reschedule a cancelled or missing booking" },
          { status: 400 }
        );
      }
      fb.status = "RESCHEDULE_REQUESTED";
      fb.rescheduleNote = `Requested new date: ${parsed.data.preferredDate}. ${sanitizeText(
        parsed.data.note || ""
      )}`;
      const res = NextResponse.json({ ok: true, booking: hydrateFallbackBooking(fb) });
      saveFallbackBooking(req, res, fb);
      return res;
    }

    const booking = await prisma.booking.findUnique({
      where: { bookingRef: params.ref },
    });
    if (!booking || booking.status === "CANCELLED") {
      return NextResponse.json(
        { error: "Cannot reschedule a cancelled or missing booking" },
        { status: 400 }
      );
    }

    const updated = await prisma.booking.update({
      where: { id: booking.id },
      data: {
        status: "RESCHEDULE_REQUESTED",
        rescheduleNote: `Requested new date: ${parsed.data.preferredDate}. ${sanitizeText(
          parsed.data.note || ""
        )}`,
      },
    });

    return NextResponse.json({ ok: true, booking: updated });
  } catch (err) {
    console.error("Reschedule request error:", err);
    return NextResponse.json({ error: "Failed to submit reschedule request" }, { status: 500 });
  }
}
