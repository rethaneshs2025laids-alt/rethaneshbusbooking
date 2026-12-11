import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { MAX_SEATS_PER_BOOKING, SEAT_LOCK_MINUTES } from "@/lib/constants";
import {
  isDatabaseConfigured,
  lockFallbackSeats,
  readFallbackLocks,
  writeFallbackLocksCookie,
} from "@/lib/fallback-store";

const lockSchema = z.object({
  tripId: z.string().min(1),
  seatIds: z.array(z.string().min(1)).min(1).max(MAX_SEATS_PER_BOOKING),
  sessionId: z.string().min(4),
});

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = lockSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Select between 1 and 6 seats to continue." },
        { status: 400 }
      );
    }

    const { tripId, seatIds, sessionId } = parsed.data;

    if (!isDatabaseConfigured()) {
      const fb = lockFallbackSeats(req, tripId, seatIds, sessionId);
      if (!fb.ok) {
        return NextResponse.json({ error: fb.error }, { status: fb.status });
      }
      const res = NextResponse.json({
        ok: true,
        expiresAt: fb.expiresAt,
        lockedSeatIds: fb.lockedSeatIds,
      });
      writeFallbackLocksCookie(res, fb.nextLocks);
      return res;
    }

    const now = new Date();
    const expiresAt = new Date(now.getTime() + SEAT_LOCK_MINUTES * 60 * 1000);

    const result = await prisma.$transaction(async (tx) => {
      // 1. Purge expired locks for this trip
      await tx.seatLock.deleteMany({
        where: { tripId, expiresAt: { lte: now } },
      });

      // 2. Release previous locks held by this same session on this trip
      await tx.seatLock.deleteMany({
        where: { tripId, sessionId },
      });

      // 3. Check if any requested seat is already booked
      const conflictingBookings = await tx.passenger.findMany({
        where: {
          seatId: { in: seatIds },
          booking: {
            tripId,
            status: { in: ["CONFIRMED", "PENDING", "RESCHEDULE_REQUESTED"] },
          },
        },
        select: { seatNumber: true },
      });
      if (conflictingBookings.length > 0) {
        throw new Error(
          `Seat(s) ${conflictingBookings.map((c) => c.seatNumber).join(", ")} were just booked by another passenger.`
        );
      }

      // 4. Check active locks by other sessions
      const conflictingLocks = await tx.seatLock.findMany({
        where: {
          tripId,
          seatId: { in: seatIds },
          expiresAt: { gt: now },
        },
        include: { seat: { select: { seatNumber: true } } },
      });
      if (conflictingLocks.length > 0) {
        throw new Error(
          `Seat(s) ${conflictingLocks.map((c) => c.seat.seatNumber).join(", ")} are currently locked by another user.`
        );
      }

      // 5. Insert SeatLocks (unique [tripId, seatId] guards simultaneous race conditions)
      for (const seatId of seatIds) {
        await tx.seatLock.create({
          data: { tripId, seatId, sessionId, expiresAt },
        });
      }

      return { expiresAt: expiresAt.toISOString(), lockedSeatIds: seatIds };
    });

    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Could not lock selected seats. Please refresh.";
    const isConflict =
      message.includes("booked") ||
      message.includes("locked") ||
      message.includes("Unique constraint");
    return NextResponse.json(
      { error: isConflict ? message : "Seat lock failed. Please try another seat." },
      { status: isConflict ? 409 : 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const tripId = searchParams.get("tripId");
    const sessionId = searchParams.get("sessionId");
    if (!tripId || !sessionId) {
      return NextResponse.json({ ok: true });
    }
    if (!isDatabaseConfigured()) {
      const remaining = readFallbackLocks(req).filter(
        (l) => !(l.tripId === tripId && l.sessionId === sessionId)
      );
      const res = NextResponse.json({ ok: true });
      writeFallbackLocksCookie(res, remaining);
      return res;
    }
    await prisma.seatLock.deleteMany({
      where: { tripId, sessionId },
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to release seat lock" }, { status: 500 });
  }
}
