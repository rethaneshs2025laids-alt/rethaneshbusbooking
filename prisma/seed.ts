import { PrismaClient } from "@prisma/client";
import crypto from "crypto";

const prisma = new PrismaClient();

function hashPassword(password: string): string {
  return crypto.createHash("sha256").update(password).digest("hex");
}

function getDateISO(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function buildSeaterSeats(busId: string) {
  // 2x2 Seater: 10 rows x 4 cols (col 1,2 left, col 3,4 right) = 40 seats
  const seats = [];
  for (let row = 1; row <= 10; row++) {
    const letters = ["A", "B", "C", "D"];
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

function buildSleeperSeats(busId: string) {
  // 2+1 Sleeper: 5 rows x 3 cols on LOWER (15) + 5 rows x 3 cols on UPPER (15) = 30 berths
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

async function main() {
  console.log("Seeding Rethanesh Bus Service database...");

  // 1. Admin User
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

  // 2. Demo Customer User
  const demoUser = await prisma.user.upsert({
    where: { email: "karthik@example.com" },
    update: {},
    create: {
      name: "Karthik Sundaram",
      email: "karthik@example.com",
      phone: "9842211223",
    },
  });

  await prisma.savedPassenger.deleteMany({ where: { userId: demoUser.id } });
  await prisma.savedPassenger.createMany({
    data: [
      { userId: demoUser.id, name: "Karthik Sundaram", age: 31, gender: "MALE" },
      { userId: demoUser.id, name: "Priya Karthik", age: 28, gender: "FEMALE" },
    ],
  });

  // 3. Coupons
  const couponsData = [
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
  for (const c of couponsData) {
    await prisma.coupon.upsert({
      where: { code: c.code },
      update: c,
      create: c,
    });
  }

  // 4. 4 Rethanesh Buses (strictly using /assets/buses.png)
  const busesSeed = [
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

  const buses = [];
  for (const b of busesSeed) {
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
    buses.push(bus);
  }

  // 5. Routes (Coimbatore <-> Chennai, Bangalore, Madurai, Tirupur, Salem + Chennai <-> Madurai)
  const cityPoints: Record<string, { name: string; address: string; mapUrl: string }[]> = {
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

  const routesSeed = [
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

  const routes = [];
  for (const r of routesSeed) {
    const bPts = (cityPoints[r.origin] || []).map((p, idx) => ({
      ...p,
      timeOffsetMins: idx * 20,
    }));
    const dPts = (cityPoints[r.destination] || []).map((p, idx) => ({
      ...p,
      timeOffsetMins: idx * 15,
    }));

    const route = await prisma.route.upsert({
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
    routes.push(route);
  }

  // 6. Create trips for the next 14 days so search works on any upcoming date!
  const existingTrips = await prisma.trip.count();
  if (existingTrips === 0) {
    const tripTemplates = [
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

    const tripsBatch = [];
    for (let dayOffset = 0; dayOffset < 15; dayOffset++) {
      const travelDate = getDateISO(dayOffset);
      for (const tpl of tripTemplates) {
        tripsBatch.push({
          busId: buses[tpl.busIdx].id,
          routeId: routes[tpl.routeIdx].id,
          travelDate,
          departureTime: tpl.dep,
          arrivalTime: tpl.arr,
          arrivalNextDay: tpl.nextDay,
          baseFare: tpl.fare,
          status: "SCHEDULED",
        });
      }
    }
    await prisma.trip.createMany({ data: tripsBatch });
  }

  // 7. Create sample bookings for today/tomorrow so Seat map shows realistic booked seats + Admin/Customer dashboards have rich data
  const existingBookings = await prisma.booking.count();
  if (existingBookings === 0) {
    const today = getDateISO(0);
    const tomorrow = getDateISO(1);
    const sampleTrips = await prisma.trip.findMany({
      where: { travelDate: { in: [today, tomorrow] } },
      include: { bus: { include: { seats: true } }, route: true },
      take: 4,
    });

    for (let i = 0; i < sampleTrips.length; i++) {
      const trip = sampleTrips[i];
      const seatsToBook = trip.bus.seats.slice(0, 2);
      if (seatsToBook.length < 2) continue;

      const bPoints = JSON.parse(trip.route.boardingPoints);
      const dPoints = JSON.parse(trip.route.droppingPoints);
      const baseFare = seatsToBook.reduce((s, seat) => s + trip.baseFare + seat.priceDelta, 0);
      const gstAmount = Math.round(baseFare * 0.05 * 100) / 100;
      const convenienceFee = seatsToBook.length * 25;
      const totalAmount = Math.round((baseFare + gstAmount + convenienceFee) * 100) / 100;

      const ref = `RBS-2026-00010${i + 1}`;
      const pnr = `PNR77410${i + 1}`;

      const booking = await prisma.booking.create({
        data: {
          bookingRef: ref,
          pnr,
          userId: i % 2 === 0 ? demoUser.id : null,
          tripId: trip.id,
          contactName: i % 2 === 0 ? "Karthik Sundaram" : "Anitha Rajagopal",
          contactPhone: i % 2 === 0 ? "9842211223" : "9894055667",
          contactEmail: i % 2 === 0 ? "karthik@example.com" : "anitha@example.com",
          boardingPoint: bPoints[0]?.name || trip.route.origin,
          droppingPoint: dPoints[0]?.name || trip.route.destination,
          baseFare,
          gstAmount,
          convenienceFee,
          totalAmount,
          status: "CONFIRMED",
          passengers: {
            create: seatsToBook.map((seat, idx) => ({
              seatId: seat.id,
              seatNumber: seat.seatNumber,
              name: idx === 0 ? "Karthik Sundaram" : "Priya Karthik",
              age: idx === 0 ? 31 : 28,
              gender: idx === 0 ? "MALE" : "FEMALE",
              fare: trip.baseFare + seat.priceDelta,
            })),
          },
          payment: {
            create: {
              provider: "RAZORPAY",
              razorpayOrderId: `order_seed_${i + 1}`,
              razorpayPaymentId: `pay_seed_${i + 1}`,
              method: i % 2 === 0 ? "UPI" : "CARD",
              amount: totalAmount,
              status: "PAID",
              paidAt: new Date(),
            },
          },
          invoice: {
            create: {
              invoiceNumber: `INV-RBS-2026-00010${i + 1}`,
              taxableAmount: baseFare,
              cgstAmount: Math.round((gstAmount / 2) * 100) / 100,
              sgstAmount: Math.round((gstAmount / 2) * 100) / 100,
              totalAmount,
            },
          },
        },
      });
      console.log(`Seeded booking ${booking.bookingRef}`);
    }
  }

  // 8. Sample Enquiries
  const existingEnquiries = await prisma.enquiry.count();
  if (existingEnquiries === 0) {
    await prisma.enquiry.createMany({
      data: [
        {
          name: "Meenakshi Sundaram",
          phone: "9843011223",
          email: "meenakshi@example.com",
          serviceType: "WEDDING",
          travelDate: getDateISO(10),
          routeInfo: "Coimbatore to Madurai (Round Trip)",
          passengers: 40,
          message: "Need one 40-seater AC coach for a family wedding function.",
          status: "NEW",
        },
        {
          name: "PSG Tech Placement Cell",
          phone: "9942211990",
          email: "transport@psgtech.example.com",
          serviceType: "CORPORATE",
          travelDate: getDateISO(7),
          routeInfo: "Coimbatore to Chennai",
          passengers: 30,
          message: "Corporate / college industrial visit charter quotation requested.",
          status: "IN_PROGRESS",
        },
      ],
    });
  }

  console.log("Database seed completed successfully!");
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
