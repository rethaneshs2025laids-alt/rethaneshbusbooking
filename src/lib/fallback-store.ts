import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  BUSES_SEED,
  CITY_POINTS,
  COUPONS_SEED,
  ROUTES_SEED,
  TRIP_TEMPLATES,
  buildSeaterSeats,
  buildSleeperSeats,
} from "./bootstrap";
import { computeCouponDiscount } from "./pricing";
import { MAX_SEATS_PER_BOOKING, SEAT_LOCK_MINUTES } from "./constants";

export function isDatabaseConfigured(): boolean {
  return Boolean(
    process.env.DATABASE_URL ||
      process.env.POSTGRES_PRISMA_URL ||
      process.env.POSTGRES_URL
  );
}

const LOCKS_COOKIE = "rbs_fb_locks";
const BOOKINGS_COOKIE = "rbs_fb_bookings";

function getSigningSecret(): string {
  return process.env.NEXTAUTH_SECRET || "rethanesh-bus-fallback-secret-v1";
}

function signPayload(data: unknown): string {
  const json = JSON.stringify(data);
  const b64 = Buffer.from(json, "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(b64)
    .digest("base64url");
  return `${b64}.${sig}`;
}

function verifyPayload<T>(token: string | undefined): T | null {
  if (!token || !token.includes(".")) return null;
  const [b64, sig] = token.split(".", 2);
  if (!b64 || !sig) return null;
  const expected = crypto
    .createHmac("sha256", getSigningSecret())
    .update(b64)
    .digest("base64url");
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    return null;
  }
  try {
    return JSON.parse(Buffer.from(b64, "base64url").toString("utf8")) as T;
  } catch {
    return null;
  }
}

export interface FallbackSeatLock {
  tripId: string;
  seatId: string;
  sessionId: string;
  expiresAt: string;
}

export interface FallbackPassenger {
  id: string;
  seatId: string;
  seatNumber: string;
  name: string;
  age: number;
  gender: string;
  fare: number;
}

export interface FallbackPayment {
  id: string;
  provider: string;
  razorpayOrderId: string | null;
  razorpayPaymentId: string | null;
  razorpaySignature: string | null;
  method: string;
  amount: number;
  status: string;
  paidAt: string | null;
}

export interface FallbackInvoice {
  id: string;
  invoiceNumber: string;
  issuedAt: string;
  taxableAmount: number;
  cgstAmount: number;
  sgstAmount: number;
  totalAmount: number;
  customerGstin: string | null;
  companyGstin: string;
}

export interface FallbackRefund {
  id: string;
  razorpayRefundId: string | null;
  amount: number;
  reason: string;
  policyTier: string;
  status: string;
  processedAt: string;
}

export interface FallbackStoredBooking {
  id: string;
  bookingRef: string;
  pnr: string;
  tripId: string;
  contactName: string;
  contactPhone: string;
  contactEmail: string;
  boardingPoint: string;
  droppingPoint: string;
  baseFare: number;
  gstAmount: number;
  convenienceFee: number;
  insuranceFee: number;
  discountAmount: number;
  totalAmount: number;
  couponCode: string | null;
  gstNumber: string | null;
  gstCompanyName: string | null;
  bookingChannel: string;
  status: string;
  rescheduleNote: string | null;
  cancelledAt: string | null;
  cancellationReason: string | null;
  createdAt: string;
  passengers: FallbackPassenger[];
  payment: FallbackPayment | null;
  invoice: FallbackInvoice | null;
  refund: FallbackRefund | null;
}

interface FallbackMemState {
  locks: FallbackSeatLock[];
  bookings: Map<string, FallbackStoredBooking>;
}

const g = globalThis as unknown as { __rbsFallbackState?: FallbackMemState };
if (!g.__rbsFallbackState) {
  g.__rbsFallbackState = {
    locks: [],
    bookings: new Map(),
  };
}
const memState = g.__rbsFallbackState;

export function getFallbackBuses() {
  return BUSES_SEED.map((b, idx) => ({
    id: `bus-${idx}`,
    ...b,
    active: true,
  }));
}

export function getFallbackRoutes() {
  return ROUTES_SEED.map((r, idx) => {
    const bPts = (CITY_POINTS[r.origin] || []).map((p, i) => ({
      ...p,
      timeOffsetMins: i * 20,
    }));
    const dPts = (CITY_POINTS[r.destination] || []).map((p, i) => ({
      ...p,
      timeOffsetMins: i * 15,
    }));
    return {
      id: `route-${idx}`,
      origin: r.origin,
      destination: r.destination,
      distanceKm: r.distanceKm,
      durationMins: r.durationMins,
      boardingPoints: JSON.stringify(bPts),
      droppingPoints: JSON.stringify(dPts),
      boardingPointsParsed: bPts,
      droppingPointsParsed: dPts,
      popular: r.popular,
      active: true,
    };
  });
}

export function getFallbackSeatsForBus(busIdx: number) {
  const bus = BUSES_SEED[busIdx];
  if (!bus) return [];
  const busId = `bus-${busIdx}`;
  const raw =
    bus.layoutType === "2P1_SLEEPER" ? buildSleeperSeats(busId) : buildSeaterSeats(busId);
  return raw.map((s) => ({
    id: `seat-${busIdx}-${s.seatNumber}`,
    ...s,
  }));
}

export function parseFallbackTrip(tripId: string) {
  if (!tripId.startsWith("trip--")) return null;
  const parts = tripId.split("--");
  if (parts.length !== 3) return null;
  const travelDate = parts[1];
  const tplIdx = Number(parts[2]);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(travelDate) || !Number.isInteger(tplIdx)) {
    return null;
  }
  const tpl = TRIP_TEMPLATES[tplIdx];
  if (!tpl) return null;
  const buses = getFallbackBuses();
  const routes = getFallbackRoutes();
  const bus = buses[tpl.busIdx];
  const route = routes[tpl.routeIdx];
  if (!bus || !route) return null;

  return {
    id: tripId,
    tplIdx,
    busIdx: tpl.busIdx,
    travelDate,
    departureTime: tpl.dep,
    arrivalTime: tpl.arr,
    arrivalNextDay: tpl.nextDay,
    baseFare: tpl.fare,
    status: "SCHEDULED",
    bus,
    route,
    seats: getFallbackSeatsForBus(tpl.busIdx),
  };
}

export function readFallbackLocks(req: NextRequest): FallbackSeatLock[] {
  const nowIso = new Date().toISOString();
  const fromCookie = verifyPayload<FallbackSeatLock[]>(req.cookies.get(LOCKS_COOKIE)?.value) || [];
  const merged = new Map<string, FallbackSeatLock>();

  for (const l of [...memState.locks, ...fromCookie]) {
    if (l.expiresAt > nowIso) {
      merged.set(`${l.tripId}__${l.seatId}`, l);
    }
  }
  const list = Array.from(merged.values());
  memState.locks = list;
  return list;
}

export function writeFallbackLocksCookie(res: NextResponse, locks: FallbackSeatLock[]) {
  const nowIso = new Date().toISOString();
  const active = locks.filter((l) => l.expiresAt > nowIso).slice(-20);
  memState.locks = active;
  res.cookies.set(LOCKS_COOKIE, signPayload(active), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: SEAT_LOCK_MINUTES * 60,
  });
}

export function readFallbackBookings(req: NextRequest): FallbackStoredBooking[] {
  const fromCookie =
    verifyPayload<FallbackStoredBooking[]>(req.cookies.get(BOOKINGS_COOKIE)?.value) || [];
  for (const b of fromCookie) {
    if (!memState.bookings.has(b.bookingRef)) {
      memState.bookings.set(b.bookingRef, b);
    }
  }
  return Array.from(memState.bookings.values()).sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt)
  );
}

export function findFallbackBooking(
  req: NextRequest,
  bookingRef: string
): FallbackStoredBooking | null {
  const all = readFallbackBookings(req);
  return all.find((b) => b.bookingRef === bookingRef) || null;
}

export function saveFallbackBooking(
  req: NextRequest,
  res: NextResponse,
  booking: FallbackStoredBooking
) {
  readFallbackBookings(req);
  memState.bookings.set(booking.bookingRef, booking);
  const recent = Array.from(memState.bookings.values())
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 6);
  res.cookies.set(BOOKINGS_COOKIE, signPayload(recent), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export function hydrateFallbackBooking(stored: FallbackStoredBooking) {
  const parsedTrip = parseFallbackTrip(stored.tripId);
  const buses = getFallbackBuses();
  const routes = getFallbackRoutes();
  const bus = parsedTrip?.bus || buses[0];
  const route = parsedTrip?.route || routes[0];

  return {
    ...stored,
    trip: {
      id: stored.tripId,
      travelDate: parsedTrip?.travelDate || stored.createdAt.split("T")[0],
      departureTime: parsedTrip?.departureTime || "21:30",
      arrivalTime: parsedTrip?.arrivalTime || "06:00",
      arrivalNextDay: parsedTrip?.arrivalNextDay ?? true,
      baseFare: parsedTrip?.baseFare ?? stored.baseFare,
      bus: {
        id: bus.id,
        name: bus.name,
        busNumber: bus.busNumber,
        busType: bus.busType,
        layoutType: bus.layoutType,
        imageUrl: bus.imageUrl,
        imageFocus: bus.imageFocus,
      },
      route: {
        id: route.id,
        origin: route.origin,
        destination: route.destination,
        distanceKm: route.distanceKm,
        durationMins: route.durationMins,
        boardingPoints: route.boardingPoints,
        droppingPoints: route.droppingPoints,
      },
    },
  };
}

export function searchFallbackTrips(
  req: NextRequest,
  params: {
    from: string;
    to: string;
    date: string;
    busType: string;
    departureSlot: string;
    amenity: string;
    sortBy: string;
    maxPrice: number;
  }
) {
  const buses = getFallbackBuses();
  const routes = getFallbackRoutes();
  const locks = readFallbackLocks(req);
  const bookings = readFallbackBookings(req);

  const fromLc = params.from.toLowerCase();
  const toLc = params.to.toLowerCase();

  let results = TRIP_TEMPLATES.map((tpl, tplIdx) => {
    const bus = buses[tpl.busIdx];
    const route = routes[tpl.routeIdx];
    const tripId = `trip--${params.date}--${tplIdx}`;

    if (fromLc && route.origin.toLowerCase() !== fromLc) return null;
    if (toLc && route.destination.toLowerCase() !== toLc) return null;
    if (params.busType && bus.busType !== params.busType) return null;

    const tripBookings = bookings.filter(
      (b) =>
        b.tripId === tripId &&
        ["CONFIRMED", "PENDING", "RESCHEDULE_REQUESTED"].includes(b.status)
    );
    const bookedIds = new Set(
      tripBookings.flatMap((b) => b.passengers.map((p) => p.seatId))
    );
    const lockedIds = new Set(
      locks.filter((l) => l.tripId === tripId).map((l) => l.seatId)
    );
    const occupiedCount = new Set([...bookedIds, ...lockedIds]).size;
    const availableSeats = Math.max(0, bus.totalSeats - occupiedCount);
    const amenities: string[] = JSON.parse(bus.amenities || "[]");

    return {
      id: tripId,
      travelDate: params.date,
      departureTime: tpl.dep,
      arrivalTime: tpl.arr,
      arrivalNextDay: tpl.nextDay,
      baseFare: tpl.fare,
      availableSeats,
      totalSeats: bus.totalSeats,
      bus: {
        id: bus.id,
        name: bus.name,
        busNumber: bus.busNumber,
        busType: bus.busType,
        layoutType: bus.layoutType,
        amenities,
        imageUrl: bus.imageUrl,
        imageFocus: bus.imageFocus,
        rating: bus.rating,
        reviewCount: bus.reviewCount,
      },
      route: {
        id: route.id,
        origin: route.origin,
        destination: route.destination,
        distanceKm: route.distanceKm,
        durationMins: route.durationMins,
        boardingPoints: route.boardingPointsParsed,
        droppingPoints: route.droppingPointsParsed,
      },
    };
  }).filter((item): item is NonNullable<typeof item> => item !== null);

  if (params.departureSlot) {
    results = results.filter((t) => {
      const hour = parseInt(t.departureTime.split(":")[0], 10);
      if (params.departureSlot === "MORNING") return hour >= 5 && hour < 12;
      if (params.departureSlot === "AFTERNOON") return hour >= 12 && hour < 17;
      if (params.departureSlot === "EVENING") return hour >= 17 && hour < 21;
      if (params.departureSlot === "NIGHT") return hour >= 21 || hour < 5;
      return true;
    });
  }

  if (params.amenity) {
    results = results.filter((t) => t.bus.amenities.includes(params.amenity));
  }

  if (params.maxPrice > 0) {
    results = results.filter((t) => t.baseFare <= params.maxPrice);
  }

  results.sort((a, b) => {
    if (params.sortBy === "price_asc") return a.baseFare - b.baseFare;
    if (params.sortBy === "price_desc") return b.baseFare - a.baseFare;
    if (params.sortBy === "rating_desc") return b.bus.rating - a.bus.rating;
    return a.departureTime.localeCompare(b.departureTime);
  });

  return results;
}

export function validateFallbackCoupon(code: string, baseFare: number) {
  const coupon = COUPONS_SEED.find((c) => c.code === code.trim().toUpperCase());
  if (!coupon || !coupon.active) {
    return { ok: false as const, error: "Invalid or inactive coupon code", status: 404 as const };
  }
  const res = computeCouponDiscount(
    baseFare,
    coupon.discountType,
    coupon.discountValue,
    coupon.maxDiscount,
    coupon.minOrderAmount
  );
  if (!res.valid) {
    return { ok: false as const, error: res.message, status: 400 as const };
  }
  return {
    ok: true as const,
    code: coupon.code,
    description: coupon.description,
    discountAmount: res.discount,
  };
}

export function lockFallbackSeats(
  req: NextRequest,
  tripId: string,
  seatIds: string[],
  sessionId: string
) {
  if (seatIds.length < 1 || seatIds.length > MAX_SEATS_PER_BOOKING) {
    return { ok: false as const, error: "Select between 1 and 6 seats to continue.", status: 400 as const };
  }
  const trip = parseFallbackTrip(tripId);
  if (!trip) {
    return { ok: false as const, error: "Selected trip not found", status: 404 as const };
  }

  const bookings = readFallbackBookings(req).filter(
    (b) =>
      b.tripId === tripId &&
      ["CONFIRMED", "PENDING", "RESCHEDULE_REQUESTED"].includes(b.status)
  );
  const bookedSeatNumbers = new Map<string, string>();
  for (const b of bookings) {
    for (const p of b.passengers) {
      bookedSeatNumbers.set(p.seatId, p.seatNumber);
    }
  }
  const conflicting = seatIds
    .map((id) => bookedSeatNumbers.get(id))
    .filter((n): n is string => Boolean(n));
  if (conflicting.length > 0) {
    return {
      ok: false as const,
      error: `Seat(s) ${conflicting.join(", ")} were just booked by another passenger.`,
      status: 409 as const,
    };
  }

  const existingLocks = readFallbackLocks(req).filter(
    (l) => !(l.tripId === tripId && l.sessionId === sessionId)
  );
  const otherConflicts = existingLocks.filter(
    (l) => l.tripId === tripId && seatIds.includes(l.seatId)
  );
  if (otherConflicts.length > 0) {
    const seatNumMap = new Map(trip.seats.map((s) => [s.id, s.seatNumber]));
    return {
      ok: false as const,
      error: `Seat(s) ${otherConflicts
        .map((c) => seatNumMap.get(c.seatId) || c.seatId)
        .join(", ")} are currently locked by another user.`,
      status: 409 as const,
    };
  }

  const expiresAt = new Date(Date.now() + SEAT_LOCK_MINUTES * 60 * 1000).toISOString();
  const nextLocks = [
    ...existingLocks,
    ...seatIds.map((seatId) => ({ tripId, seatId, sessionId, expiresAt })),
  ];

  return {
    ok: true as const,
    expiresAt,
    lockedSeatIds: seatIds,
    nextLocks,
  };
}
