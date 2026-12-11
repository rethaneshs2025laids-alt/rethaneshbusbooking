import crypto from "crypto";
import { prisma } from "./prisma";
import { addDaysISO, getTodayISO } from "./utils";

function hashPassword(password: string): string {
  return crypto.createHash("sha256").update(password).digest("hex");
}

export function buildSeaterSeats(busId: string) {
  const seats = [];
  const letters = ["A", "B", "C", "D"];
  for (let row = 1; row <= 10; row++) {
    for (let col = 1; col <= 4; col++) {
      const seatNumber = `${row}${letters[col - 1]}`;
      const isLadies = row <= 2 && (col === 1 || col === 2);
      const isWindow = col === 1 || col === 4;
      seats.push({
        busId,
        seatNumber,
        deck: "LOWER",
        row,
        col,
        seatType: "SEATER",
        isLadies,
        isWindow,
        priceDelta: isWindow ? 40 : 0,
      });
    }
  }
  return seats;
}

export function buildSleeperSeats(busId: string) {
  const seats = [];
  for (const deck of ["LOWER", "UPPER"] as const) {
    const prefix = deck === "LOWER" ? "L" : "U";
    for (let row = 1; row <= 5; row++) {
      for (let col = 1; col <= 3; col++) {
        const idx = (row - 1) * 3 + col;
        const seatNumber = `${prefix}${idx}`;
        const isLadies = deck === "LOWER" && row === 1 && col === 1;
        const isWindow = col === 1 || col === 3;
        seats.push({
          busId,
          seatNumber,
          deck,
          row,
          col,
          seatType: "SLEEPER",
          isLadies,
          isWindow,
          priceDelta: deck === "LOWER" ? 100 : 0,
        });
      }
    }
  }
  return seats;
}

export const COUPONS_SEED = [
  {
    code: "RETHANESH10",
    description: "10% instant discount up to ₹200 on all routes",
    discountType: "PERCENT",
    discountValue: 10,
    maxDiscount: 200,
    minOrderAmount: 400,
    active: true,
  },
  {
    code: "FIRSTTRIP",
    description: "Flat ₹150 off for first-time travellers (Min fare ₹800)",
    discountType: "FLAT",
    discountValue: 150,
    maxDiscount: 150,
    minOrderAmount: 800,
    active: true,
  },
  {
    code: "FAMILY200",
    description: "Flat ₹200 off on group bookings above ₹1,500",
    discountType: "FLAT",
    discountValue: 200,
    maxDiscount: 200,
    minOrderAmount: 1500,
    active: true,
  },
];

export const BUSES_SEED = [
  {
    name: "Rethanesh Garuda AC Sleeper",
    busNumber: "TN-38-RB-1001",
    busType: "AC_SLEEPER",
    layoutType: "2P1_SLEEPER",
    totalSeats: 30,
    amenities: JSON.stringify(["AC", "WiFi", "Charging", "Water", "Blanket", "CCTV", "GPS", "ReadingLight"]),
    imageUrl: "/assets/fleet-1.png",
    imageFocus: "center",
    rating: 4.9,
    reviewCount: 342,
  },
  {
    name: "Rethanesh Royal AC Seater",
    busNumber: "TN-38-RB-2002",
    busType: "AC_SEATER",
    layoutType: "2X2_SEATER",
    totalSeats: 40,
    amenities: JSON.stringify(["AC", "WiFi", "Charging", "Water", "CCTV", "GPS"]),
    imageUrl: "/assets/fleet-2.png",
    imageFocus: "center",
    rating: 4.8,
    reviewCount: 289,
  },
  {
    name: "Rethanesh Express AC Sleeper",
    busNumber: "TN-38-RB-3003",
    busType: "AC_SLEEPER",
    layoutType: "2P1_SLEEPER",
    totalSeats: 30,
    amenities: JSON.stringify(["AC", "Charging", "Water", "Blanket", "CCTV", "GPS", "ReadingLight"]),
    imageUrl: "/assets/fleet-3.png",
    imageFocus: "center",
    rating: 4.8,
    reviewCount: 215,
  },
  {
    name: "Rethanesh Comfort Non-AC Seater",
    busNumber: "TN-38-RB-4004",
    busType: "NON_AC_SEATER",
    layoutType: "2X2_SEATER",
    totalSeats: 40,
    amenities: JSON.stringify(["Charging", "Water", "CCTV", "GPS"]),
    imageUrl: "/assets/fleet-4-v3.png",
    imageFocus: "center",
    rating: 4.6,
    reviewCount: 178,
  },
];

export const CITY_POINTS: Record<string, { name: string; address: string; mapUrl: string }[]> = {
  Coimbatore: [
    {
      name: "Gandhipuram Omni Bus Stand",
      address: "Cross Cut Rd, Gandhipuram, Coimbatore",
      mapUrl: "https://maps.google.com/?q=Gandhipuram+Omni+Bus+Stand+Coimbatore",
    },
    {
      name: "Lakshmi Mills Junction",
      address: "Avinashi Road, Coimbatore",
      mapUrl: "https://maps.google.com/?q=Lakshmi+Mills+Coimbatore",
    },
    {
      name: "Neelambur Bypass",
      address: "NH544, Neelambur, Coimbatore",
      mapUrl: "https://maps.google.com/?q=Neelambur+Coimbatore",
    },
  ],
  Chennai: [
    {
      name: "Koyambedu CMBT",
      address: "Koyambedu Bus Terminus, Chennai",
      mapUrl: "https://maps.google.com/?q=Koyambedu+CMBT+Chennai",
    },
    {
      name: "Guindy Kathipara",
      address: "Kathipara Flyover, Guindy, Chennai",
      mapUrl: "https://maps.google.com/?q=Guindy+Chennai",
    },
    {
      name: "Perungalathur Toll",
      address: "GST Road, Perungalathur, Chennai",
      mapUrl: "https://maps.google.com/?q=Perungalathur+Chennai",
    },
  ],
  Bangalore: [
    {
      name: "Madiwala Checkpost",
      address: "Hosur Main Rd, Madiwala, Bengaluru",
      mapUrl: "https://maps.google.com/?q=Madiwala+Bangalore",
    },
    {
      name: "Electronic City Phase 1",
      address: "Hosur Rd, Electronic City, Bengaluru",
      mapUrl: "https://maps.google.com/?q=Electronic+City+Bangalore",
    },
    {
      name: "Silk Board Junction",
      address: "Outer Ring Rd, Bengaluru",
      mapUrl: "https://maps.google.com/?q=Silk+Board+Bangalore",
    },
  ],
  Madurai: [
    {
      name: "Mattuthavani Integrated Bus Stand",
      address: "MGR Bus Stand, Mattuthavani, Madurai",
      mapUrl: "https://maps.google.com/?q=Mattuthavani+Madurai",
    },
    {
      name: "Arapalayam Bus Terminus",
      address: "Arapalayam, Madurai",
      mapUrl: "https://maps.google.com/?q=Arapalayam+Madurai",
    },
  ],
  Tirupur: [
    {
      name: "Tirupur New Bus Stand",
      address: "PN Road, Tiruppur",
      mapUrl: "https://maps.google.com/?q=Tirupur+New+Bus+Stand",
    },
    {
      name: "Avinashi Bypass",
      address: "NH544, Avinashi, Tiruppur",
      mapUrl: "https://maps.google.com/?q=Avinashi+Tiruppur",
    },
  ],
  Salem: [
    {
      name: "Salem New Bus Stand",
      address: "Meyyanur, Salem",
      mapUrl: "https://maps.google.com/?q=Salem+New+Bus+Stand",
    },
    {
      name: "Kondalampatti Bypass",
      address: "NH44, Kondalampatti, Salem",
      mapUrl: "https://maps.google.com/?q=Kondalampatti+Salem",
    },
  ],
};

export const ROUTES_SEED = [
  { origin: "Coimbatore", destination: "Chennai", distanceKm: 505, durationMins: 510, popular: true },
  { origin: "Chennai", destination: "Coimbatore", distanceKm: 505, durationMins: 510, popular: true },
  { origin: "Coimbatore", destination: "Bangalore", distanceKm: 365, durationMins: 405, popular: true },
  { origin: "Bangalore", destination: "Coimbatore", distanceKm: 365, durationMins: 405, popular: true },
  { origin: "Coimbatore", destination: "Madurai", distanceKm: 215, durationMins: 270, popular: true },
  { origin: "Madurai", destination: "Coimbatore", distanceKm: 215, durationMins: 270, popular: false },
  { origin: "Coimbatore", destination: "Salem", distanceKm: 165, durationMins: 210, popular: true },
  { origin: "Salem", destination: "Coimbatore", distanceKm: 165, durationMins: 210, popular: false },
  { origin: "Coimbatore", destination: "Tirupur", distanceKm: 55, durationMins: 75, popular: true },
  { origin: "Tirupur", destination: "Coimbatore", distanceKm: 55, durationMins: 75, popular: false },
  { origin: "Chennai", destination: "Madurai", distanceKm: 460, durationMins: 480, popular: true },
  { origin: "Madurai", destination: "Chennai", distanceKm: 460, durationMins: 480, popular: false },
];

export const TRIP_TEMPLATES = [
  { routeIdx: 0, busIdx: 0, dep: "21:30", arr: "06:00", nextDay: true, fare: 1150 },
  { routeIdx: 0, busIdx: 1, dep: "22:15", arr: "06:45", nextDay: true, fare: 890 },
  { routeIdx: 0, busIdx: 2, dep: "20:45", arr: "05:15", nextDay: true, fare: 1090 },
  { routeIdx: 0, busIdx: 3, dep: "08:30", arr: "17:00", nextDay: false, fare: 620 },

  { routeIdx: 1, busIdx: 0, dep: "21:00", arr: "05:30", nextDay: true, fare: 1150 },
  { routeIdx: 1, busIdx: 1, dep: "22:30", arr: "07:00", nextDay: true, fare: 890 },

  { routeIdx: 2, busIdx: 0, dep: "22:00", arr: "04:45", nextDay: true, fare: 950 },
  { routeIdx: 2, busIdx: 1, dep: "07:30", arr: "14:15", nextDay: false, fare: 750 },
  { routeIdx: 2, busIdx: 2, dep: "23:15", arr: "06:00", nextDay: true, fare: 920 },
  { routeIdx: 2, busIdx: 3, dep: "14:00", arr: "20:45", nextDay: false, fare: 540 },

  { routeIdx: 3, busIdx: 2, dep: "22:30", arr: "05:15", nextDay: true, fare: 950 },
  { routeIdx: 3, busIdx: 1, dep: "08:00", arr: "14:45", nextDay: false, fare: 750 },

  { routeIdx: 4, busIdx: 1, dep: "06:30", arr: "11:00", nextDay: false, fare: 520 },
  { routeIdx: 4, busIdx: 0, dep: "23:00", arr: "03:30", nextDay: true, fare: 690 },
  { routeIdx: 4, busIdx: 3, dep: "15:30", arr: "20:00", nextDay: false, fare: 390 },

  { routeIdx: 5, busIdx: 1, dep: "07:00", arr: "11:30", nextDay: false, fare: 520 },

  { routeIdx: 6, busIdx: 1, dep: "07:15", arr: "10:45", nextDay: false, fare: 420 },
  { routeIdx: 6, busIdx: 3, dep: "16:30", arr: "20:00", nextDay: false, fare: 290 },
  { routeIdx: 7, busIdx: 1, dep: "18:00", arr: "21:30", nextDay: false, fare: 420 },

  { routeIdx: 8, busIdx: 3, dep: "09:00", arr: "10:15", nextDay: false, fare: 140 },
  { routeIdx: 8, busIdx: 1, dep: "17:30", arr: "18:45", nextDay: false, fare: 190 },
  { routeIdx: 9, busIdx: 3, dep: "11:30", arr: "12:45", nextDay: false, fare: 140 },

  { routeIdx: 10, busIdx: 0, dep: "21:15", arr: "05:15", nextDay: true, fare: 1050 },
  { routeIdx: 10, busIdx: 2, dep: "22:00", arr: "06:00", nextDay: true, fare: 990 },
  { routeIdx: 11, busIdx: 0, dep: "21:30", arr: "05:30", nextDay: true, fare: 1050 },
];

let coreSeedPromise: Promise<void> | null = null;
const dateSeedPromises = new Map<string, Promise<void>>();

async function seedCoreCatalog() {
  const [busCount, routeCount] = await Promise.all([
    prisma.bus.count(),
    prisma.route.count(),
  ]);
  if (busCount >= BUSES_SEED.length && routeCount >= ROUTES_SEED.length) {
    return;
  }

  const adminEmail = process.env.ADMIN_DEMO_EMAIL || "admin@rethaneshbus.com";
  const adminPassword = process.env.ADMIN_DEMO_PASSWORD || "RethaneshAdmin@2026";
  await prisma.adminUser.upsert({
    where: { email: adminEmail },
    update: { passwordHash: hashPassword(adminPassword), active: true },
    create: {
      name: "Rethanesh Operations Admin",
      email: adminEmail,
      passwordHash: hashPassword(adminPassword),
      role: "SUPER_ADMIN",
    },
  });

  for (const c of COUPONS_SEED) {
    await prisma.coupon.upsert({
      where: { code: c.code },
      update: c,
      create: c,
    });
  }

  for (const b of BUSES_SEED) {
    const bus = await prisma.bus.upsert({
      where: { busNumber: b.busNumber },
      update: b,
      create: b,
    });
    const existingSeats = await prisma.seat.count({ where: { busId: bus.id } });
    if (existingSeats === 0) {
      const seatRows =
        b.layoutType === "2P1_SLEEPER" ? buildSleeperSeats(bus.id) : buildSeaterSeats(bus.id);
      await prisma.seat.createMany({ data: seatRows });
    }
  }

  for (const r of ROUTES_SEED) {
    const bPts = (CITY_POINTS[r.origin] || []).map((p, idx) => ({
      ...p,
      timeOffsetMins: idx * 20,
    }));
    const dPts = (CITY_POINTS[r.destination] || []).map((p, idx) => ({
      ...p,
      timeOffsetMins: idx * 15,
    }));
    await prisma.route.upsert({
      where: { origin_destination: { origin: r.origin, destination: r.destination } },
      update: {
        distanceKm: r.distanceKm,
        durationMins: r.durationMins,
        boardingPoints: JSON.stringify(bPts),
        droppingPoints: JSON.stringify(dPts),
        popular: r.popular,
      },
      create: {
        origin: r.origin,
        destination: r.destination,
        distanceKm: r.distanceKm,
        durationMins: r.durationMins,
        boardingPoints: JSON.stringify(bPts),
        droppingPoints: JSON.stringify(dPts),
        popular: r.popular,
      },
    });
  }
}

async function seedTripsForDate(travelDate: string) {
  const existing = await prisma.trip.count({ where: { travelDate } });
  if (existing > 0) return;

  const [buses, routes] = await Promise.all([
    prisma.bus.findMany({ where: { busNumber: { in: BUSES_SEED.map((b) => b.busNumber) } } }),
    prisma.route.findMany(),
  ]);

  const busByNum = new Map(buses.map((b) => [b.busNumber, b]));
  const routeByKey = new Map(routes.map((r) => [`${r.origin}__${r.destination}`, r]));

  const tripsBatch = [];
  for (const tpl of TRIP_TEMPLATES) {
    const busSeed = BUSES_SEED[tpl.busIdx];
    const routeSeed = ROUTES_SEED[tpl.routeIdx];
    const bus = busByNum.get(busSeed.busNumber);
    const route = routeByKey.get(`${routeSeed.origin}__${routeSeed.destination}`);
    if (!bus || !route) continue;
    tripsBatch.push({
      busId: bus.id,
      routeId: route.id,
      travelDate,
      departureTime: tpl.dep,
      arrivalTime: tpl.arr,
      arrivalNextDay: tpl.nextDay,
      baseFare: tpl.fare,
      status: "SCHEDULED",
    });
  }

  if (tripsBatch.length > 0) {
    await prisma.trip.createMany({ data: tripsBatch });
  }
}

/**
 * Ensures the core catalog (buses, seats, routes, coupons, admin) exists and
 * automatically populates scheduled trips for any upcoming travel date on demand.
 */
export async function ensureCatalogSeeded(targetDate?: string): Promise<void> {
  if (!coreSeedPromise) {
    coreSeedPromise = seedCoreCatalog().finally(() => {
      coreSeedPromise = null;
    });
  }
  await coreSeedPromise;

  if (!targetDate || !/^\d{4}-\d{2}-\d{2}$/.test(targetDate)) return;

  const minDate = addDaysISO(getTodayISO(), -1);
  const maxDate = addDaysISO(getTodayISO(), 180);
  if (targetDate < minDate || targetDate > maxDate) return;

  let p = dateSeedPromises.get(targetDate);
  if (!p) {
    p = seedTripsForDate(targetDate).finally(() => {
      dateSeedPromises.delete(targetDate);
    });
    dateSeedPromises.set(targetDate, p);
  }
  await p;
}
