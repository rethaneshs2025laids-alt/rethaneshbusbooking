import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  isDatabaseConfigured,
  parseFallbackTrip,
  readFallbackBookings,
  readFallbackLocks,
} from "@/lib/fallback-store";

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const sessionId = req.nextUrl.searchParams.get("sessionId") || "";

    if (!isDatabaseConfigured()) {
      const fbTrip = parseFallbackTrip(params.id);
      if (!fbTrip) {
        return NextResponse.json({ error: "Trip not found" }, { status: 404 });
      }
      const bookings = readFallbackBookings(req).filter(
        (b) =>
          b.tripId === params.id &&
          ["CONFIRMED", "PENDING", "RESCHEDULE_REQUESTED"].includes(b.status)
      );
      const bookedSet = new Set(bookings.flatMap((b) => b.passengers.map((p) => p.seatId)));
      const locks = readFallbackLocks(req).filter((l) => l.tripId === params.id);
      const lockMap = new Map(locks.map((l) => [l.seatId, l]));

      const seats = fbTrip.seats.map((seat) => {
        const lock = lockMap.get(seat.id);
        let status: "AVAILABLE" | "BOOKED" | "LOCKED_OTHER" | "LOCKED_SELF" = "AVAILABLE";
        if (bookedSet.has(seat.id)) {
          status = "BOOKED";
        } else if (lock) {
          status = lock.sessionId === sessionId ? "LOCKED_SELF" : "LOCKED_OTHER";
        }
        return {
          id: seat.id,
          seatNumber: seat.seatNumber,
          deck: seat.deck,
          row: seat.row,
          col: seat.col,
          seatType: seat.seatType,
          isLadies: seat.isLadies,
          isWindow: seat.isWindow,
          fare: fbTrip.baseFare + seat.priceDelta,
          status,
          lockExpiresAt: lock?.sessionId === sessionId ? lock.expiresAt : null,
        };
      });

      return NextResponse.json({
        trip: {
          id: fbTrip.id,
          travelDate: fbTrip.travelDate,
          departureTime: fbTrip.departureTime,
          arrivalTime: fbTrip.arrivalTime,
          arrivalNextDay: fbTrip.arrivalNextDay,
          baseFare: fbTrip.baseFare,
          bus: {
            id: fbTrip.bus.id,
            name: fbTrip.bus.name,
            busNumber: fbTrip.bus.busNumber,
            busType: fbTrip.bus.busType,
            layoutType: fbTrip.bus.layoutType,
            imageUrl: fbTrip.bus.imageUrl,
            imageFocus: fbTrip.bus.imageFocus,
            amenities: JSON.parse(fbTrip.bus.amenities || "[]"),
          },
          route: {
            origin: fbTrip.route.origin,
            destination: fbTrip.route.destination,
            durationMins: fbTrip.route.durationMins,
            boardingPoints: fbTrip.route.boardingPointsParsed,
            droppingPoints: fbTrip.route.droppingPointsParsed,
          },
        },
        seats,
      });
    }

    const now = new Date();

    // Clean expired locks opportunistically
    await prisma.seatLock.deleteMany({
      where: { tripId: params.id, expiresAt: { lte: now } },
    });

    const trip = await prisma.trip.findUnique({
      where: { id: params.id },
      include: {
        bus: {
          include: {
            seats: { orderBy: [{ deck: "asc" }, { row: "asc" }, { col: "asc" }] },
          },
        },
        route: true,
        bookings: {
          where: { status: { in: ["CONFIRMED", "PENDING", "RESCHEDULE_REQUESTED"] } },
          select: {
            passengers: { select: { seatId: true, gender: true } },
          },
        },
        seatLocks: {
          where: { expiresAt: { gt: now } },
        },
      },
    });

    if (!trip) {
      return NextResponse.json({ error: "Trip not found" }, { status: 404 });
    }

    const bookedMap = new Map<string, string>();
    for (const b of trip.bookings) {
      for (const p of b.passengers) {
        bookedMap.set(p.seatId, p.gender);
      }
    }

    const lockMap = new Map<string, { sessionId: string; expiresAt: Date }>();
    for (const l of trip.seatLocks) {
      lockMap.set(l.seatId, { sessionId: l.sessionId, expiresAt: l.expiresAt });
    }

    const seats = trip.bus.seats.map((seat) => {
      const isBooked = bookedMap.has(seat.id);
      const lock = lockMap.get(seat.id);
      let status: "AVAILABLE" | "BOOKED" | "LOCKED_OTHER" | "LOCKED_SELF" = "AVAILABLE";
      if (isBooked) {
        status = "BOOKED";
      } else if (lock) {
        status = lock.sessionId === sessionId ? "LOCKED_SELF" : "LOCKED_OTHER";
      }

      return {
        id: seat.id,
        seatNumber: seat.seatNumber,
        deck: seat.deck,
        row: seat.row,
        col: seat.col,
        seatType: seat.seatType,
        isLadies: seat.isLadies,
        isWindow: seat.isWindow,
        fare: trip.baseFare + seat.priceDelta,
        status,
        lockExpiresAt: lock?.sessionId === sessionId ? lock.expiresAt : null,
      };
    });

    return NextResponse.json({
      trip: {
        id: trip.id,
        travelDate: trip.travelDate,
        departureTime: trip.departureTime,
        arrivalTime: trip.arrivalTime,
        arrivalNextDay: trip.arrivalNextDay,
        baseFare: trip.baseFare,
        bus: {
          id: trip.bus.id,
          name: trip.bus.name,
          busNumber: trip.bus.busNumber,
          busType: trip.bus.busType,
          layoutType: trip.bus.layoutType,
          imageUrl: trip.bus.imageUrl,
          imageFocus: trip.bus.imageFocus,
          amenities: JSON.parse(trip.bus.amenities || "[]"),
        },
        route: {
          origin: trip.route.origin,
          destination: trip.route.destination,
          durationMins: trip.route.durationMins,
          boardingPoints: JSON.parse(trip.route.boardingPoints || "[]"),
          droppingPoints: JSON.parse(trip.route.droppingPoints || "[]"),
        },
      },
      seats,
    });
  } catch (err) {
    console.error("Get seats error:", err);
    return NextResponse.json({ error: "Failed to load seat layout" }, { status: 500 });
  }
}
