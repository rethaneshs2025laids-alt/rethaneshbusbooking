import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { ensureCatalogSeeded } from "@/lib/bootstrap";
import { isDatabaseConfigured, searchFallbackTrips } from "@/lib/fallback-store";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const from = (searchParams.get("from") || "").trim();
    const to = (searchParams.get("to") || "").trim();
    const date = (searchParams.get("date") || "").trim();
    const busType = searchParams.get("busType") || "";
    const departureSlot = searchParams.get("departureSlot") || "";
    const amenity = searchParams.get("amenity") || "";
    const sortBy = searchParams.get("sortBy") || "departure_asc";
    const maxPrice = Number(searchParams.get("maxPrice") || 0);

    if (!date) {
      return NextResponse.json({ error: "Journey date is required" }, { status: 400 });
    }

    if (!isDatabaseConfigured()) {
      const results = searchFallbackTrips(req, {
        from,
        to,
        date,
        busType,
        departureSlot,
        amenity,
        sortBy,
        maxPrice,
      });
      return NextResponse.json({ trips: results });
    }

    await ensureCatalogSeeded(date);

    const now = new Date();
    const trips = await prisma.trip.findMany({
      where: {
        travelDate: date,
        status: "SCHEDULED",
        route: {
          ...(from ? { origin: { equals: from, mode: "insensitive" } } : {}),
          ...(to ? { destination: { equals: to, mode: "insensitive" } } : {}),
        },
        ...(busType ? { bus: { busType } } : {}),
      },
      include: {
        bus: true,
        route: true,
        bookings: {
          where: { status: { in: ["CONFIRMED", "PENDING", "RESCHEDULE_REQUESTED"] } },
          select: { id: true, passengers: { select: { seatId: true } } },
        },
        seatLocks: {
          where: { expiresAt: { gt: now } },
          select: { seatId: true },
        },
      },
    });

    let results = trips.map((trip) => {
      const bookedSeatIds = new Set(
        trip.bookings.flatMap((b) => b.passengers.map((p) => p.seatId))
      );
      const lockedSeatIds = new Set(trip.seatLocks.map((l) => l.seatId));
      const occupiedCount = new Set([...bookedSeatIds, ...lockedSeatIds]).size;
      const availableSeats = Math.max(0, trip.bus.totalSeats - occupiedCount);
      const amenities: string[] = JSON.parse(trip.bus.amenities || "[]");
      const boardingPoints = JSON.parse(trip.route.boardingPoints || "[]");
      const droppingPoints = JSON.parse(trip.route.droppingPoints || "[]");

      return {
        id: trip.id,
        travelDate: trip.travelDate,
        departureTime: trip.departureTime,
        arrivalTime: trip.arrivalTime,
        arrivalNextDay: trip.arrivalNextDay,
        baseFare: trip.baseFare,
        availableSeats,
        totalSeats: trip.bus.totalSeats,
        bus: {
          id: trip.bus.id,
          name: trip.bus.name,
          busNumber: trip.bus.busNumber,
          busType: trip.bus.busType,
          layoutType: trip.bus.layoutType,
          amenities,
          imageUrl: trip.bus.imageUrl,
          imageFocus: trip.bus.imageFocus,
          rating: trip.bus.rating,
          reviewCount: trip.bus.reviewCount,
        },
        route: {
          id: trip.route.id,
          origin: trip.route.origin,
          destination: trip.route.destination,
          distanceKm: trip.route.distanceKm,
          durationMins: trip.route.durationMins,
          boardingPoints,
          droppingPoints,
        },
      };
    });

    if (departureSlot) {
      results = results.filter((t) => {
        const hour = parseInt(t.departureTime.split(":")[0], 10);
        if (departureSlot === "MORNING") return hour >= 5 && hour < 12;
        if (departureSlot === "AFTERNOON") return hour >= 12 && hour < 17;
        if (departureSlot === "EVENING") return hour >= 17 && hour < 21;
        if (departureSlot === "NIGHT") return hour >= 21 || hour < 5;
        return true;
      });
    }

    if (amenity) {
      results = results.filter((t) => t.bus.amenities.includes(amenity));
    }

    if (maxPrice > 0) {
      results = results.filter((t) => t.baseFare <= maxPrice);
    }

    results.sort((a, b) => {
      if (sortBy === "price_asc") return a.baseFare - b.baseFare;
      if (sortBy === "price_desc") return b.baseFare - a.baseFare;
      if (sortBy === "rating_desc") return b.bus.rating - a.bus.rating;
      return a.departureTime.localeCompare(b.departureTime);
    });

    return NextResponse.json({ trips: results });
  } catch (err) {
    console.error("Trip search error:", err);
    return NextResponse.json({ error: "Failed to search buses" }, { status: 500 });
  }
}
